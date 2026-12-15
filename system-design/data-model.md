# Data model

[System design index](README.md) · [Workflows](workflows.md)

MongoDB stores durable business and workflow records. Collection models are registered in `apps/backend/src/models/index.js`; collection definitions and indexes are grouped by domain. The current schemas use `strict: false` with declared common fields, so fields added by workflow code may be stored even before they are added to the model's explicit field map.

## On this page

- [Relationships](#relationships)
- [Collections](#collections)
- [Selected record shapes](#selected-record-shapes)
  - [Student aggregate](#student-aggregate)
  - [Notification record](#notification-record)
- [Consistency rules](#consistency-rules)
- [Transaction and migration notes](#transaction-and-migration-notes)

> [!WARNING]
> `strict: false` keeps workflow documents flexible, so service/controller validation and database indexes are important parts of the data contract.

## Relationships

Read this as a map of references, not database-enforced foreign keys. The student record holds the current pipeline stage and most parent contact details. Other records point back to it using `studentId`.

```mermaid
flowchart LR
  P[Payment or trial] --> S[Student and parent details]
  C[CRO user] -->|assignment| S
  S --> L[Links, OTPs and sessions]
  S --> N[Notifications]
  S --> E[Study logs and mentor sessions]
  S --> R[Link requests and daily engagement]
  N --> M[Mock messages]
  A[Mock account] --> M
```

Settings, templates and the published question flow are separate configuration records. A student’s saved question-flow snapshot keeps their answers tied to the version they started.

References are application-level IDs rather than Mongo foreign keys. The student record is the central pipeline aggregate. Family grouping uses normalized parent phone when present, otherwise email. CRO assignment is represented by student assignment fields (`cro`, `parentCro`, `studentCro`) and CRO identity is stored in `croUsers`.

The `parents` collection exists and is used by CRO rename/reassignment maintenance and some seeded records. The production onboarding path's parent details are primarily held on the student aggregate; do not assume every active family has a separate `parents` document.

## Collections

| Collection           | Purpose and important fields                                                                                                                                           | Index/retention behavior                                                                               |
| -------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------ |
| `students`           | Pipeline stage and timestamps; parent/student contact; grade, answers, interests; source, payment link, CRO assignment; automation flags/counters; engagement activity | Indexes on parent email, student email/mobile, stage/timing, reminder candidates. No TTL.              |
| `parents`            | Parent directory/assignment data when separate records are present                                                                                                     | Mongoose collection model; workflow uses student aggregate for most reads.                             |
| `payments`           | Payment/trial ID, idempotency key, status, amount/currency, customer, source, student link, timestamps                                                                 | Unique `idempotencyKey`; created-at index.                                                             |
| `onboardingTokens`   | Hashed link token, flow, recipient/student binding, status, verified/completed metadata, expiry                                                                        | Unique token hash; TTL on `expiresAt`; requests also check expiry/status explicitly.                   |
| `otpChallenges`      | Hashed OTP, flow, phone/email, linked token/student/role, attempts, consumed and expiry timestamps                                                                     | TTL on `expiresAt`; validity and attempt limits are checked by API.                                    |
| `appAccessTokens`    | Hashed app-access token, student, parent/student role, expected phone, expiry                                                                                          | Unique token hash; TTL on `expiresAt`; role/phone binding checked on use.                              |
| `sessions`           | Hashed bearer token, role, student/CRO identity, expiry                                                                                                                | Unique token hash; TTL on `expiresAt`; expiry checked on every authenticated API request.              |
| `croUsers`           | CRO profile, normalized unique email, status, capacity/auto-assignment fields                                                                                          | Unique email. Inactive CROs cannot use CRO APIs.                                                       |
| `staffNotifications` | Admin/CRO audience, CRO ID, title/message, read state, student context, timestamps                                                                                     | Indexes by audience/CRO/time and audience/read/time. Durable notification history.                     |
| `notifications`      | Outbox record: action/template, channel, recipient, body/link, guard, schedule/status, attempts, fallback, error, delivery IDs                                         | Partial unique dedupe key; indexes for queue claims, processing recovery, per-student history. No TTL. |
| `messageTemplates`   | Per-event/channel content, active status, available channels, variables                                                                                                | Current default templates are inserted idempotently; editable records are preserved.                   |
| `settings`           | Automation configuration, channels, quiet-hours window, simulator time and assignment counter                                                                          | Singleton `_id: automation`; no TTL.                                                                   |
| `questionFlows`      | Editable `draft`, `publishedFlow`, publish time/version metadata                                                                                                       | Singleton `_id: student-onboarding`; published and draft graph are stored together.                    |
| `mockAccounts`       | Mock recipient identity by channel and normalized address                                                                                                              | Unique `(channel, addressKey)`.                                                                        |
| `mockMessages`       | Delivered message body/subject/link, channel, account, notification ID, timestamp                                                                                      | Unique `notificationId` when present; account/time index. No TTL.                                      |
| `linkRequests`       | Parent requests a fresh onboarding link; status, student, requested/sent timestamps                                                                                    | Partial unique index permits one pending request per student.                                          |
| `contactIssues`      | Invalid/missing contact details and review status/source/idempotency key                                                                                               | Unique idempotency key; status/time index.                                                             |
| `studyLogs`          | Student subject/activity/minutes and creation time                                                                                                                     | Student/time index.                                                                                    |
| `engagementDaily`    | Per-student, per-IST-day claim and completion markers for idempotent nudges                                                                                            | Unique `(studentId, dayKey)`.                                                                          |
| `mentorSessions`     | Student, mentor/title, start time, state, reminder/missed/completed timestamps                                                                                         | Start/status and student/start indexes.                                                                |

Mongo TTL deletion is asynchronous. API handlers do not rely on immediate physical deletion: token/challenge queries independently require `expiresAt > now` and valid status/consumption state.

## Selected record shapes

The examples below show the main fields, not complete schemas. Start with the student record when tracing a family, then follow its ID into the other collections.

### Student aggregate

```text
_id
name, grade, email, studentPhone
parentName, parentEmail, parentPhone, relationship, city
stage, stageEnteredAt, source, paymentId
cro, parentCro, studentCro
parentSubmittedAt, appInstallStartedAt, appInstalledAt, firstLoginAt, setupCompletedAt
onboardingAnswers, examPreparation, exam, interests
automationPaused, engagementAutomationPaused
reminderCount, appReminderCount, engagementMissedDays, lastActivityAt
createdAt, updatedAt
```

This is a representative shape, not a closed schema. The Mongo document may contain additional operational fields for reminder claims, escalation, contact review, and importer/seed metadata.

### Notification record

```text
_id, studentId, action, dedupeKey, template
channel, recipient { name, address }
subject, body, actionUrl, variables, guard, fallback
scheduledAt, status, respectQuietHours, holdReason, skipReason
attempts, retryHistory, error, lockedAt, deliveredAt
mockAccountId, mockMessageId, createdAt, updatedAt
```

Typical statuses are `queued`, `processing`, `delivered`, `failed`, `paused`, and `skipped`. Fallbacks create a separate queue record with a derived dedupe key; they do not overwrite the original channel's delivery history.

## Consistency rules

1. Payment/trial and initial pipeline creation use a Mongo transaction and unique payment idempotency key.
2. Notification insertion uses a unique dedupe key; queue workers claim with an atomic status change.
3. A unique mock message notification ID prevents duplicate inbox delivery for one notification.
4. Reminder jobs use conditional counter/state updates and transaction boundaries to avoid duplicate reminder increments under competing scheduler passes.
5. Student setup answer writes require the requested node to equal the currently computed next question and use a conditional absent-answer write.
6. Stage timestamps are updated together with stage transitions. Startup backfills missing timestamps for older records.
7. All time values are stored as BSON dates. Business-day grouping and quiet-hours decisions use `Asia/Kolkata`; simulated time lives in the automation settings singleton.

## Transaction and migration notes

Transactions require MongoDB to run as a replica set. Local Compose initiates a one-member `rs0`. Production Mongo must expose a replica-set URI and provide durable storage. Startup also ensures system records/indexes and performs idempotent field backfills; there is not a separate versioned migration framework yet.

System records (templates, published/default question flow, automation configuration) are seeded separately from optional sample records. Sample records carry `seedType: sample` where supported and are removed by the explicit sample-removal command; do not delete collections to clear demo data.
