# Workflow design

[System design index](README.md) · [Data model](data-model.md)

This document describes the current state transitions and the persistence points that make each step restart-safe. Mock-provider sends are shown as notification queue deliveries; the app does not contact Razorpay, SMTP, SMS, or WhatsApp providers.

## On this page

1. [Payment or Admin trial to parent onboarding](#1-payment-or-admin-trial-to-parent-onboarding)
2. [Secure parent onboarding](#2-secure-parent-onboarding)
3. [App install, first login, and adaptive onboarding](#3-app-install-first-login-and-adaptive-onboarding)
4. [Notification lifecycle](#4-notification-lifecycle)
5. [Parent/app reminders and escalation](#5-parentapp-reminders-and-escalation)
6. [Study logs and mentor sessions](#6-study-logs-and-mentor-sessions)
7. [Staff assignment and notifications](#7-staff-assignment-and-notifications)
8. [Pipeline stage source of truth](#8-pipeline-stage-source-of-truth)

## 1. Payment or Admin trial to parent onboarding

Both entry paths use `createPaymentPipeline`. The payment mock accepts captured, pending, or failed state; only `captured` creates the onboarding pipeline. Admin trial creates a `trial` payment with zero amount and follows the same pipeline. A unique idempotency key and a Mongo transaction couple the payment, student, onboarding token, and initial queued messages.

```mermaid
sequenceDiagram
  participant B as Browser / Razorpay payment page
  participant API as Express API
  participant DB as MongoDB
  participant Q as Backend worker
  B->>API: POST /api/payments/mock (idempotencyKey, parent, student, status)
  API->>API: Validate email, Indian mobile, name, city
  API->>DB: Transaction: payment + student + secure link + 3 channel queue items
  DB-->>API: Commit or return existing idempotent payment
  API->>DB: Persist Admin and assigned CRO staff event
  Q->>DB: Claim eligible queued delivery
  Q->>DB: Create mock account and message, then mark notification delivered
  API-->>B: Payment state, student ID, delivery records
```

Payment idempotency is enforced in service logic and a unique `payments.idempotencyKey` index. A duplicate request returns the existing payment/student instead of creating a second onboarding flow. The transaction relies on Mongo replica-set transaction support.

For mock checkout, the simulated success action is what submits a captured payment. A real gateway integration would need a signed webhook, provider payment reference, duplicate-event protection, and server-side capture verification before reusing this pipeline.

## 2. Secure parent onboarding

The backend creates a cryptographically random opaque token, stores its SHA-256 hash in the token record, binds it to the student and parent flow, and sets an expiry seven days after creation. The recipient link contains the raw token and is saved in notification and mock message bodies. Initial email, SMS, and WhatsApp messages are queued with quiet-hours exemption and a fallback channel.

The parent link page loads the token context, requests a six-digit OTP to the mobile attached to the payment/trial, and verifies that code before accepting the parent and student forms. OTPs expire after five minutes and are hashed in the OTP challenge record. OTP requests are rate-limited; an expired link can create a unique pending link request for Admin review.

MongoDB's TTL index eventually removes expired onboarding token records. Once removed, the old token cannot identify the pending family for a link request. An Admin can still resend from the pending student record.

```mermaid
stateDiagram-v2
  [*] --> ParentOnboarding: captured payment or trial
  ParentOnboarding --> Verified: valid 6-digit OTP for linked mobile
  ParentOnboarding --> LinkRequestPending: expired token and parent requests refresh
  LinkRequestPending --> ParentOnboarding: Admin sends a new seven-day link
  Verified --> StudentDetails: parent information submitted
  StudentDetails --> AppInstall: student profile and guardian consent submitted
  AppInstall --> Active: first successful student OTP login
  Active --> QuestionsComplete: published question flow completed
```

The parent data step advances the pipeline to `Student details`. The student details step requires name, grade, consent, and a valid Indian student mobile not linked to another account. In one transaction it advances the student to `App install`, completes the onboarding token, creates parent session/access records, queues parent and student app-access messages, and stores staff notifications. A signed-in parent can later update a linked student's mobile from the student profile. The update revokes that student's sessions, login codes, and app-access links.

After the form, both the parent and student receive an app-access link when a student number is supplied. Those links identify a role and phone number and expire after 90 days. Continue on web from the just-completed parent form can use the freshly issued parent session on that browser. Opening the app-access link on another device requires OTP, while the role and phone are preselected from the access link.

## 3. App install, first login, and adaptive onboarding

The access link helps the user enter the right phone number. It does not bypass sign-in on a different device.

```mermaid
flowchart TD
  L[Open app access link] --> P[Select role and prefill phone]
  P --> O[Request and verify OTP]
  O --> R{Student or parent?}
  R -->|Parent| H[Parent dashboard]
  R -->|Student| S{Setup complete?}
  S -->|Yes| D[Student dashboard]
  S -->|No| Q[Published question flow]
  Q --> D
```

`appInstalledAt` is an operational proxy: the first student OTP request marks the app-install signal. This does not inspect an actual phone OS installation. On the first successful student OTP verification, the backend sets `firstLoginAt`, sets the pipeline stage to `Active`, and clears queued notifications guarded by first-login completion. Student adaptive onboarding then uses the currently published question-flow version and saved answers to determine the next step. The onboarding is complete when no next question remains and `setupCompletedAt` is written.

The question-flow engine follows rules. When a student starts, the API saves a copy of the published flow on the student record. Later edits do not change that student's in-progress flow. The API calculates the current question from the saved flow and answers, checks the submitted answer, and saves it. For example, a `No` answer to exam preparation skips exam questions. Admins edit a draft and explicitly publish a validated flow.

```mermaid
flowchart LR
  A[Preparing for an exam?] -->|Yes| B[Which exam?]
  A -->|No| C[Choose interests]
  B --> C
  C --> D[Complete setup]
```

## 4. Notification lifecycle

```mermaid
stateDiagram-v2
  [*] --> queued
  queued --> processing: due, service enabled, quiet-hours eligible
  queued --> paused: student automation paused
  queued --> skipped: guarded action already complete or template/channel disabled
  processing --> delivered: mock message persisted
  processing --> queued: transient failure with attempts remaining
  processing --> failed: attempt limit reached
  failed --> queued: configured alternate-channel fallback
  processing --> queued: crash recovery after stale lock
  paused --> queued: automation/service resumed
```

Each queue item records channel, normalized recipient, action, optional template, due time, idempotency key, attempt count, fallback, status, and delivery/error metadata. Channel service state is read from Mongo at processing time. A paused channel keeps items queued. If student automation is paused, relevant messages are marked paused; resume re-queues held messages.

Before delivery, the worker checks action guards such as `parent-not-submitted`, `app-not-installed`, `first-login-not-complete`, and `study-log-missing`. If the underlying action has already been completed, the queue item becomes skipped with a reason.

The default policy is three attempts, with retry delay based on `min(60, 2^attempts)` minutes. If attempts are exhausted and a fallback is configured, a new queue record for the alternate channel is created. Terminal delivery failures also create a staff needs-attention event when a student record is associated.

Initial onboarding links, app-access messages, OTPs, and CRO sign-in codes are exempt from quiet hours. Follow-up reminders respect the configured window. Quiet time is computed with `Intl.DateTimeFormat` in `Asia/Kolkata`, independent of the host's local timezone. A due follow-up inside quiet hours is deferred until the next allowed minute, not dropped.

The mock inbox creates one account for each `(channel, normalized address)` pair when a message is delivered. Email is normalized to lowercase; Indian mobiles are normalized to `+91...`.

## 5. Parent/app reminders and escalation

```mermaid
flowchart TD
  A[Scheduler checks pending stage] --> B{Action already complete?}
  B -->|Yes| C[Stop or skip reminder]
  B -->|No| D{Reminder limit reached?}
  D -->|Yes| E[Record CRO escalation]
  D -->|No| F[Queue next reminder]
  F --> G{Inside allowed time?}
  G -->|Yes| H[Deliver when service is on]
  G -->|No| I[Wait for next allowed time]
  I --> H
```

The reminder scheduler scans for eligible students in `Parent onboarding` and `App install` stages. It uses the configured reminder interval and max reminder count. The parent onboarding follow-up sends to validated parent channels and notifies the assigned CRO. App-install follow-ups notify the parent and student (when a student mobile exists), and notify the assigned CRO. After the configured reminder limit, automated reminders stop and a CRO escalation event is recorded.

The exact eligibility checks include stage, completion timestamp, automation-paused state, reminder counters, and escalation marker. Reminder counters and queue records are written in Mongo transactions with conditional updates so multiple worker attempts do not advance the same reminder twice.

## 6. Study logs and mentor sessions

```mermaid
flowchart LR
  T[Scheduled checks] --> L{Study log present?}
  L -->|Yes| S[Reset missed-day count]
  L -->|No| N[Student nudge]
  N --> P[Parent follow-up after delay]
  P --> C[CRO alert at threshold]
  T --> M[Check scheduled sessions]
  M --> R[Reminder or missed-session alert]
```

The daily engagement job uses IST day keys. When a configured daily nudge time arrives and no study log exists for the day, it queues a student nudge. If the student still has not logged work after the configured parent delay, it queues a parent follow-up. Missed days increment a streak; once the configured threshold is reached, the assigned CRO receives a staff escalation with last-activity context. A study log resets the missed-day count and causes any still-queued same-day guarded reminder to be skipped.

An Admin can schedule a future mentor/class session for an active student. The scheduler queues a reminder inside the configured lead-time threshold and sends a missed-session notification once the start time passes without completion/cancellation. The student (if the student number is valid), parent, and assigned CRO are notified. Completing or cancelling a session skips its still-queued session notifications.

## 7. Staff assignment and notifications

```mermaid
sequenceDiagram
  participant API as Backend
  participant DB as MongoDB
  participant UI as Staff workspace
  API->>DB: Save staff notification and audience
  API-->>UI: Send live event when connected
  UI->>API: Fetch notification history
  API->>DB: Read records for this staff member
  DB-->>API: Matching records
  API-->>UI: Notification list
```

Payment-created students are assigned to an active CRO using existing family assignment where available, otherwise a rotating assignment counter over eligible CROs. Parent and student assignment fields are synchronized. Admin trial creation may select a CRO directly. CRO access is checked server-side against the active CRO identity, and queries use the assignment fields to scope students and derived family data.

Staff notifications are durable Mongo records with an admin audience and, where applicable, an assigned CRO audience. SSE is a low-latency update path; the stored notification list is the durable history. If the SSE connection is unavailable, the UI reconnects and refetches persisted notifications.

## 8. Pipeline stage source of truth

Current pipeline stages are assigned from workflow events:

| Stage             | Entry event                                       | Completion / next stage                                           |
| ----------------- | ------------------------------------------------- | ----------------------------------------------------------------- |
| Parent onboarding | Captured mock payment or Admin trial              | Parent OTP and parent form -> Student details                     |
| Student details   | Parent form submitted                             | Student form submitted -> App install                             |
| App install       | Student profile saved and app-access links queued | First successful student OTP login -> Active                      |
| Active            | First successful student OTP login                | Question flow completion tracked separately by `setupCompletedAt` |

The Admin `Needs attention` workspace is a derived list of contact issues, expired-link requests, failed delivery, and overdue stages; it is not normally a stage transition. `Needs attention` is accepted by legacy/sample display code but current workflow transitions do not automatically write that stage.
