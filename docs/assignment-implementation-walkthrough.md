# Assignment implementation walkthrough

This document explains how the Alcovia build addresses the six stages in the [take-home assignment](../assets/Founding%20Engineer%20Alcovia%20Take%20Home%20Assignment.pdf). Each stage is implemented by the shared Node/Express API and MongoDB, with the Client, Admin, and Mocks React apps as separate interfaces.

> [!NOTE]
> Provider integrations are simulated: the Razorpay payment page represents checkout, and email, SMS, and WhatsApp deliveries appear in mock inboxes. The workflow, persistence, scheduling, access checks, and retry behavior run through the real backend and MongoDB.

## On this page

- [At a glance](#at-a-glance)
- [Stage 1 — Trigger](#stage-1--trigger)
- [Stage 2 — Parent onboarding link](#stage-2--parent-onboarding-link)
- [Stage 3 — Parent follow-ups](#stage-3--parent-follow-ups)
- [Stage 4 — Form completed to app install](#stage-4--form-completed-to-app-install)
- [Stage 5 — Adaptive in-app onboarding](#stage-5--adaptive-in-app-onboarding)
- [Stage 6 — Ongoing monitoring and nudges](#stage-6--ongoing-monitoring-and-nudges)
- [Guarantees shared by the stages](#guarantees-shared-by-the-stages)

## At a glance

| Stage                     | Entry                                | Main outcome                                                                                     |
| ------------------------- | ------------------------------------ | ------------------------------------------------------------------------------------------------ |
| 1. Trigger                | Captured mock payment or Admin trial | One idempotent student pipeline and parent onboarding event                                      |
| 2. Parent onboarding link | Pipeline created                     | Parent verifies the phone attached to payment/trial and submits family details                   |
| 3. Parent follow-ups      | Parent form still pending            | Scheduled reminders, quiet-hour deferral, then CRO escalation                                    |
| 4. App install            | Parent form submitted                | Parent and student receive role-bound app-access links; first student login activates the record |
| 5. Adaptive onboarding    | Student's first successful login     | Student follows the current published question graph                                             |
| 6. Engagement             | Student setup completed              | Study nudges, session reminders, and inactivity escalation continue automatically                |

## Stage 1 — Trigger

The assignment requires a student to enter the pipeline after a successful payment or an Admin-granted trial, with retries and duplicate events unable to create duplicate onboarding.

Both entry points call the same `createPaymentPipeline` service. A captured mock payment or a trial writes the payment and creates the student, CRO assignment, secure parent link, and initial notifications inside a MongoDB transaction. A unique idempotency key makes a repeated request return the existing result instead of creating another pipeline. Failed or pending mock payments do not start onboarding.

**Why:** A shared transactional path keeps trial and payment behavior aligned and prevents a committed payment from being separated from its onboarding record. The mock checkout stands in for a future verified gateway webhook; no live Razorpay SDK or webhook is connected.

**Code:** [Payment controller](../apps/backend/src/controllers/payments/payments.controller.js) · [Admin trial controller](../apps/backend/src/controllers/admin/admin-onboarding.controller.js) · [Payment pipeline service](../apps/backend/src/services/payments/payment-pipeline.service.js)

## Stage 2 — Parent onboarding link

After pipeline creation, the backend generates a random parent onboarding token, stores its hash in the token record, binds it to the student and parent flow, and gives it a seven-day expiry. The link itself is stored in the notification and mock message bodies. It queues the link for the parent's email, SMS, and WhatsApp mock inboxes and creates a staff notification for the assigned CRO. The initial message is exempt from quiet hours; a paused channel can still hold delivery. Once MongoDB removes an expired token record, the old link cannot request a replacement. An Admin can resend from the pending student record.

The recipient must request and verify an OTP sent to the parent mobile number recorded on the payment or trial before submitting the parent and student forms. The backend checks the token, expiry, payment/trial eligibility, and phone binding; it does not trust a phone number supplied by the browser.

**Why:** Hashing and recipient binding keep the link private and specific to one family. OTP verification confirms access to the contact used to begin onboarding.

**Code:** [Notification and token workflow](../apps/backend/src/services/notifications/workflow.service.js) · [Parent onboarding API](../apps/backend/src/controllers/onboarding/client-onboarding.controller.js) · [Client onboarding screens](../apps/client/src/features/onboarding/pages/OnboardingPages.jsx)

## Stage 3 — Parent follow-ups

The reminder scheduler finds payment/trial students still in `Parent onboarding`. Defaults are a four-hour interval, quiet hours from 8:00 PM to 8:00 AM in `Asia/Kolkata`, and a maximum of three reminders; Admin can change the interval, window, maximum, and escalation text. When a reminder falls during quiet hours, it is deferred to the next allowed time rather than discarded. Each reminder goes to the parent and creates a CRO notification. After the final reminder, automation stops and the assigned CRO receives an escalation.

Before queuing a send, a Mongo transaction rechecks the student's stage, completion, pause state, reminder count, and escalation marker. The delivery worker checks again before sending, so a parent who completed onboarding while a message was queued does not receive a stale reminder.

**Why:** The defaults provide predictable follow-up without indefinite automated chasing. Conditional updates and transaction checks prevent competing scheduler runs from incrementing or sending the same reminder twice.

**Code:** [Reminder scheduler](../apps/backend/src/jobs/engagement/reminder-scheduler.js) · [Automation settings API](../apps/backend/src/controllers/automation/automation.controller.js) · [Notification queue](../apps/backend/src/services/notifications/workflow.service.js)

## Stage 4 — Form completed to app install

Submitting the parent and student forms triggers app-access messages immediately; no human polling is involved. The parent receives a role-bound link, and the student also receives one when a valid student mobile number was supplied. These are app-access links, not student onboarding links. The link selects the correct role and prefills the associated number; OTP is still required when the recipient continues on another device. The app-download button redirects to the configured `APP_DOWNLOAD_URL`. On the same browser that completed parent onboarding, Continue on web validates the newly created parent session and opens the parent app directly; if that session is unavailable, it falls back to login.

The build cannot detect a native APK installation. It records the first student OTP request as the app-install signal (`appInstalledAt`), then records `firstLoginAt` and moves the pipeline to `Active` after the first successful student OTP verification. App setup reminders continue until first login, and stop when the student logs in.

**Why:** The first OTP request is an observable signal available in this mock-backed web build; the successful login is the stronger activation signal. Keeping these timestamps separate lets Admin distinguish app access from actual first use.

**Code:** [Form completion and app links](../apps/backend/src/controllers/onboarding/client-onboarding.controller.js) · [Client auth and activation](../apps/backend/src/controllers/auth/client-auth.controller.js) · [App-install reminders](../apps/backend/src/jobs/engagement/reminder-scheduler.js)

## Stage 5 — Adaptive in-app onboarding

On first student login, the Client requests the published question flow from MongoDB. The backend pins that published graph and version to the student when the journey is opened, calculates the next node from saved answers, and validates each submission against the current node and its configured answers. It saves both the answer used for routing and a response record containing the displayed question, answer labels, timestamp, and flow version. Admin edits a draft flow, previews it, and publishes only after graph validation. New students receive the newly published version; students already in progress can finish the graph they started.

Admins can review started journeys in the **Onboarding** workspace. The paginated table shows progress and response counts; opening a student shows the saved answers in order alongside family, CRO, login, and completion details. The protected Admin API reads the persisted records, including older answer records that predate response snapshots.

The decision model is deliberately rule-based. It follows explicit answer edges, rejects loops and invalid routes, and can therefore avoid showing contradictory questions—for example, exam-preparation questions after a student answers “No.” An LLM is not used to choose branches; that decision needs to be predictable, testable, and explainable.

**Code:** [Question-flow rules](../apps/backend/src/services/questions/question-flow.service.js) · [Admin draft and publish API](../apps/backend/src/controllers/questions/questions.controller.js) · [Student question API](../apps/backend/src/controllers/students/students.controller.js) · [Admin response directory](../apps/admin/src/pages/OnboardingPage.jsx) · [Question editor](../apps/admin/src/pages/QuestionsPage.jsx)

## Stage 6 — Ongoing monitoring and nudges

After setup is complete, scheduled jobs use IST day boundaries and persisted Mongo records to check for a study log. The default student nudge time is 6:00 PM; if no log is recorded, the student is nudged first and the parent follow-up is scheduled after the configured delay (four hours by default). Repeated missed days escalate to the assigned CRO with the student's last-activity context; the default threshold is three days.

For mentor or class sessions, Admin schedules the session in the future. The scheduler queues a reminder (24 hours before by default), then sends a missed-session notification if the session passes without completion or cancellation. Notifications go to the student when a valid mobile is available, the parent, and the assigned CRO. Completing or cancelling a session suppresses its queued reminders. Timing, quiet hours, escalation threshold, and automation controls are available in Admin.

**Why:** Daily claim records and conditional writes make nudges idempotent across repeated scheduler runs. Staff escalations carry actionable context rather than only an inactivity count.

**Code:** [Engagement and session scheduler](../apps/backend/src/jobs/engagement/reminder-scheduler.js) · [Engagement API](../apps/backend/src/controllers/engagement/engagement.controller.js) · [Engagement workspace](../apps/admin/src/pages/EngagementPage.jsx)

## Guarantees shared by the stages

- **Nothing fails silently:** Notification attempts, delivery state, errors, retries, and configured fallback sends are persisted and visible in Admin. Failed deliveries can appear in Needs attention.
- **Restart safety:** MongoDB stores pipeline and queue state. On startup, stale `processing` notifications are recovered so work can resume.
- **Timezone correctness:** Quiet hours and daily engagement use `Asia/Kolkata`, independent of the host timezone. The Admin Simulator advances workflow time for demonstration.
- **Source-of-truth stages:** Stage changes are written with their timestamps; Admin reads the persisted pipeline state.
- **Operational controls:** Admin can inspect notification history, change templates and automation settings, pause channels or student automation, retry eligible failures, and intervene in needs-attention cases.

For deeper diagrams, data ownership, routes, and test coverage, see [system design](../system-design/README.md), the [user guide](../user-guide/README.md), and the [requirements test matrix](requirements-test-matrix.md).
