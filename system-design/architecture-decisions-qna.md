# Architecture decisions and Q&A

This is a reference for understanding the Alcovia architecture: why we chose each approach, how it works, its trade-offs, and how it could evolve. Use it during development, onboarding, design reviews or operational planning. The current build simulates payments and message delivery. Future changes below are proposals, not deployed features.

**Read alongside:** [Architecture](architecture.md) · [Workflows](workflows.md) · [Data model](data-model.md) · [Operations](operations-security.md) · [Assignment walkthrough](../docs/assignment-implementation-walkthrough.md)

## Contents

1. [Stack and boundaries](#1-stack-and-boundaries)
2. [Reliability and data](#2-reliability-and-data)
3. [Scheduling and notifications](#3-scheduling-and-notifications)
4. [Security and access](#4-security-and-access)
5. [Adaptive onboarding and AI](#5-adaptive-onboarding-and-ai)
6. [Scale and live changes](#6-scale-and-live-changes)
7. [Product and operations](#7-product-and-operations)
8. [Appendix: Assignment coverage and Loom](#8-appendix-assignment-coverage-and-loom)

## 1. Stack and boundaries

### Why React for the Client, Admin and Mocks apps?

**Short answer:** React lets us build reusable interactive components for forms, dashboards and editors with one familiar frontend stack.

The Client shares form controls and navigation across mobile layouts; Admin uses reusable tables, filters and editors. The ecosystem provides routing, accessibility and development tools. Familiar patterns also help developers and AI coding assistants navigate the code, but generated changes still need review.

**Trade-off:** React does not solve routing, state management or accessibility by itself. We maintain those conventions in the apps.

### Why a web app instead of an Android APK?

**Short answer:** A browser link lets a parent or student try the full flow immediately, with no installation, and one deployment serves mobile and desktop.

The mobile first Client is a demo of the journey. A React Native app could reuse API contracts, validation and some state logic; native screens, navigation, styling, storage and release work still need implementation. We do not ship an APK here. The download endpoint redirects to a configured destination.

**Trade-off:** A web app cannot reliably detect installation. We record the first student OTP request as an app-access signal and successful OTP verification as first login. A native release could send an authenticated installation or activation event.

### Why MongoDB?

**Short answer:** Documents fit nested student profiles, question graphs and varying channel payloads, while separate collections support queues and histories.

We embed related profile and answer data where useful and reference payments, notifications and sessions separately. Indexes support lookups and queue claims; replica set transactions protect related writes. Notifications are structured records even when their payloads vary.

**Trade-off:** Parent, student and CRO relationships are real. MongoDB does not enforce foreign keys for us, and reporting across many collections can be harder. PostgreSQL is a strong alternative for relational constraints and reporting. Choose from access patterns and operational needs, not a claim that documents are always faster.

### Why Node.js and Express?

**Short answer:** Most work waits on database or provider I/O. Node's asynchronous model suits that workload, and Express makes middleware and routes straightforward.

The backend centralizes validation, role checks and workflow services. JavaScript across the stack reduces context switching. CPU heavy work can block the event loop; move it to worker threads or separate processes if needed.

### Why one backend instead of microservices?

**Short answer:** One modular backend keeps the payment, onboarding and notification transaction boundaries simple while the team is small.

Routes, controllers, services, models and jobs are separated by responsibility. A single deployment is easier to operate and debug. The worker and scheduler currently run inside the backend process.

**Trade-off:** A process failure affects both HTTP and background work until restart. Extract workers first if queue load or independent deployment warrants it; split domain services only with clear ownership and failure contracts.

### Why separate frontend apps and a shared API?

**Short answer:** Parents, staff and mock operators have different screens and release needs; one API remains responsible for data and permissions.

Each React app calls the backend through its frontend proxy in Compose. Browsers never connect to MongoDB. Sharing backend rules prevents three versions of onboarding logic.

### Why HTTP JSON and Mongoose?

**Short answer:** HTTP endpoints give each app a simple contract; Mongoose organizes collection access and indexes around the domain.

Controllers validate inputs and authorize requests. Mongoose schemas here are permissive, so service validation and database indexes remain important. A stronger schema and explicit API contracts would help as external integrations grow.

### Why Docker Compose?

**Short answer:** Compose starts the apps, a Mongo replica set and a seed step in a repeatable order.

The named volume persists local data. A single member replica set supports transactions but is not highly available. Production needs backups, protected networking, HTTPS and a tested restore procedure.

### Why separate system data from sample data?

**Short answer:** Templates, question flows and automation settings are required for operation; demo families and activity are disposable.

System seeding inserts missing defaults without replacing operator edits. Compose enables sample seeding by default; set the sample flag to false before cleanup if samples should stay removed. Cleanup also removes workflow records associated with sample students. Sample upserts can overwrite edits to seeded fields.

## 2. Reliability and data

### How do we prevent duplicate payments or trials?

**Short answer:** A caller supplies an idempotency key. A unique index and transaction ensure repeated requests do not create a second pipeline.

Captured mock payments and Admin trials use the same pipeline. A duplicate returns the existing result. Pending or failed payments do not start onboarding. A real gateway must verify signatures and capture status and use the provider event/payment identity as part of deduplication.

### What if the server restarts mid onboarding?

**Short answer:** MongoDB stores the stage, token, answers and queued work. The next process resumes from persisted state.

Payment creation and related writes use transactions; form transitions check the expected state. Stale processing claims are recovered. A restart can delay delivery, and external providers need their own idempotency or reconciliation.

### What if delivery succeeds but the worker crashes before recording it?

**Short answer:** Treat delivery as at least once and make the receiver idempotent.

The mock message store has a unique notification identity and the worker can repair the outbox status when it finds an existing message. A real provider may accept a message before our acknowledgement is saved. Use provider idempotency keys where supported, delivery receipts and reconciliation; do not promise exactly once across an external network.

### How do we avoid duplicate reminders?

**Short answer:** Use persisted counters, conditional state changes and deduplication keys for each logical reminder.

Scheduler transactions protect counter changes and queue creation. Workers claim queued records atomically. Multiple processes still need explicit job coordination and load controls before horizontal scaling.

### How does the Admin stage stay correct?

**Short answer:** The backend changes the stage when the corresponding action succeeds; Admin reads the stored stage.

The path is Parent onboarding, Student details, App install, then Active after first student login. Question completion is tracked separately. Needs attention is usually a derived work queue, not a stage change. Stage timestamps show time spent in a stage.

### Why keep history separate from the student profile?

**Short answer:** Notification attempts, study logs and sessions grow over time and need independent queries.

Separate collections avoid an ever growing student document. References connect them to the student. Indexes and retention policies become important as history grows; deleting or changing related records requires deliberate handling.

### What is the source of truth when screens disagree?

**Short answer:** The backend's persisted workflow state is authoritative. The UI reads it and requests transitions.

Stage changes check the previous state and record timestamps. Notifications carry guards so a completed action can suppress a queued reminder. When investigating a mismatch, compare the student stage, completion timestamps, queue history and related records.

## 3. Scheduling and notifications

### What happens to a reminder due at 10 PM?

**Short answer:** With the default window, it waits until 8 AM IST the next day. It is neither sent at night nor discarded.

The worker checks the configured quiet hours in Asia/Kolkata and moves eligible follow-ups to the next allowed time. The server timezone does not decide the window. Initial onboarding links, OTPs and app access are exempt in this build so the user can start immediately; this is an explicit product assumption to confirm against the assignment's broad quiet-hours wording.

### Why four hours and three reminders?

**Short answer:** Four hours matches the assignment; three attempts limits repeated interruption before a CRO takes over.

The default interval, window and maximum are configurable in Admin. Once the limit is reached, automation stops and records a CRO escalation. Review completion rates, opt-outs and complaints before adjusting these defaults.

### What if the parent already submitted or the student logged in?

**Short answer:** Check the action again before sending. Skip a reminder whose purpose is already complete.

Guards check the current stage, login or study log rather than trusting the state when the message was queued. Manual resend is an override for an eligible pending step, not the normal path.

### What happens when email, SMS or WhatsApp is paused?

**Short answer:** The channel holds delivery while disabled; re-enabling lets eligible queued messages proceed.

Student automation pause is separate and can mark workflow messages paused. Before sending, the worker rechecks guards and timing. An OTP may expire while a channel is unavailable, so request a fresh code when service resumes.

### How do retries and fallback work?

**Short answer:** Persist the failure and retry with increasing delay. When attempts are exhausted, queue a configured alternate channel and surface terminal failures.

The default is three attempts with bounded exponential delay. A fallback is a separate notification with its own dedupe key. Not every action has a useful alternate channel; operators can inspect failed records and retry eligible ones.

### How would WhatsApp first with email fallback work?

**Short answer:** Make channel priority a policy for each action, then use email only after the WhatsApp attempt fails or expires.

Validate the recipient's consent and address, keep the same logical event identity, and record each channel attempt separately. Recheck completion before fallback. Define how late delivery receipts affect fallback to avoid two messages. Current initial onboarding queues multiple channels; this would be a policy change.

### How would per-parent quiet hours work?

**Short answer:** Store an explicit timezone and window on the parent, with an organization default when absent.

Calculate the next allowed instant at delivery time, including overnight windows and daylight saving where applicable. Re-evaluate queued work after preference changes. Test boundaries and define which urgent messages may bypass the window.

### How would we verify a live change to channel priority or quiet hours?

**Short answer:** Add policy tests before changing the worker, then demonstrate the new behavior in the Simulator.

For WhatsApp first, test success without email, terminal failure with email, uncertain delivery, missing email and completion before fallback. For parent specific windows, test midnight, timezone differences, changed preferences and a reminder already queued. Keep the previous defaults for records without a policy.

### Why a Simulator?

**Short answer:** Operators can advance workflow time to see quiet hours, reminders and escalation without waiting four hours.

The simulated clock is persisted and scheduler work runs when it advances. It does not change the host clock. Reset it after a demo; use isolated data when exploring time based workflows.

## 4. Security and access

### How are onboarding links protected?

**Short answer:** Use random opaque tokens, store hashes in token records, bind them to the family flow and check expiry and status.

The parent verifies the payment or trial mobile by OTP before submitting. The link itself appears in notification and mock inbox bodies, so those records need protection. Expired token records can be removed by Mongo TTL; an Admin can resend if the old link can no longer be matched.

### Why OTP if the link is private?

**Short answer:** A forwarded link should not be enough to submit a family's information.

OTP proves access to the registered mobile, is short lived and has attempt limits. The same principle applies to role based login. App access links prefill role and phone; a different device still needs OTP. A valid parent session on the original browser can continue directly.

### How are parent, student and CRO data separated?

**Short answer:** The API checks the session role and limits queries to the associated identity or assigned students.

The parent session is tied to a family contact and student record; student sessions use the student identity. CRO access checks active status and assignment. The sidebar reflects permissions but is not the security boundary.

### Does signing out revoke a session?

**Short answer:** The current UI clears its browser token. The stored bearer session remains valid until expiry.

Sessions are hashed in MongoDB and checked on requests. A production version should revoke sessions server side on sign out and support administrative revocation. The current Admin shell also checks an Admin-only endpoint on reload, so CROs may need to sign in again.

### What if someone guesses a phone number or requests many codes?

**Short answer:** A phone number alone cannot complete login. Codes are generated server side, expire and have attempt limits.

The backend checks the selected role and registered number before issuing a challenge. Add edge rate limits, abuse monitoring and stronger account enumeration protection for a public service. The mock inbox must never be open to untrusted callers.

### What must change before a real public launch?

**Short answer:** Protect mock endpoints, replace demo credentials and mock providers, and harden the deployment.

Use HTTPS, secret management, stronger request validation, edge rate limits, backups and monitoring. Consider HttpOnly sessions, server side revocation and individual Admin accounts. The mock inboxes contain OTPs and private links; do not expose them to untrusted users. Review consent, retention and access requirements for teens' data.

## 5. Adaptive onboarding and AI

### How does the question decision model work?

**Short answer:** A published graph routes the student from the current question to the next node based on validated answers.

If the student says they are not preparing for an exam, the graph skips exam questions. The server computes the current node and validates the answer; the browser cannot choose an arbitrary next step. The student stays on one onboarding route.

### Why not let an LLM choose every question?

**Short answer:** Rules make branching predictable, reviewable and testable, and prevent contradictory paths.

An LLM can generate suggestions for an Admin to review, summarize responses or help draft question wording. It should not silently override eligibility, invent answers or decide which private data to reveal. Human approval and a published graph remain the source of truth.

### What if an Admin changes the flow while a student is answering?

**Short answer:** The student receives a snapshot of the published flow when the journey starts.

Admins edit a draft and publish after validation. New journeys use the new version; in progress journeys keep their snapshot. Saved responses include labels and version context for review. A future migration needs an explicit policy for existing answers.

### What prevents broken or looping branches?

**Short answer:** Validate the graph before publishing and validate each answer against the current node at runtime.

Reject missing targets and invalid routing, and check for loops in the flow. Runtime validation protects against stale or repeated submissions. Preview the flow with different answers before publishing.

## 6. Scale and live changes

### What breaks first at 10,000 students?

**Short answer:** Likely pressure points are scheduler scans, notification bursts and provider limits. Student count alone cannot predict the first failure.

Measure queue age, delivery rate, failed attempts, scheduler duration, database query latency and API latency under realistic peaks. Check indexes and batch work first. Separate workers from HTTP and add concurrency limits and provider throttling as needed.

### Do we need RabbitMQ and Redis immediately?

**Short answer:** No. The Mongo outbox is a reasonable starting point; add infrastructure when measurements justify it.

RabbitMQ can distribute work and route messages, but consumers still need deduplication and durable acknowledgement handling. Redis can help with caching and rate limits; it is not required for the broker. Keep a transactional outbox when publishing to a broker so database changes and event publication cannot silently diverge.

### How would we scale to 100,000 students?

**Short answer:** Separate HTTP, scheduling and delivery workloads, then scale the bottleneck measured in load tests.

Partition due work into bounded batches, coordinate scheduler ownership and autoscale workers by backlog age. Profile indexes and aggregation queries, add retention or archival for history, and use shared pub/sub for staff updates. Plan database capacity and recovery before adding replicas.

### How would real Razorpay integration work?

**Short answer:** Receive a signed webhook, verify its signature and payment state, then invoke the same idempotent pipeline.

Store provider identifiers and event history, reject invalid events and reconcile ambiguous payments with the provider. Do not trust a browser success callback as proof of capture. The current payment screen is a simulation.

### How would live messaging providers be added?

**Short answer:** Put provider adapters behind the queue worker and keep workflow rules independent of the transport.

Handle rate limits, timeouts, delivery callbacks, bounces and consent. Record provider message IDs and reconcile uncertain outcomes. Never log OTPs or full private links in telemetry.

### How would live staff notifications scale?

**Short answer:** Keep Mongo records as history and use shared pub/sub to fan out events across API instances.

The current SSE event bus is process local. On reconnect, clients should refetch history. Authorize each stream and filter events by the staff audience; a shared transport must preserve that scope.

### What if a provider times out after accepting a message?

**Short answer:** The outcome is uncertain. A blind retry or immediate fallback can send a duplicate.

Use a stable provider idempotency key when available and store the provider reference. Reconcile status with callbacks or a status API before retrying uncertain sends. If the provider offers no such guarantee, document the duplicate risk and choose a policy per action.

### What would we watch before adding infrastructure?

**Short answer:** Measure the actual workload and its failure modes before choosing a new system.

Track oldest due message age, scheduled versus actual send time, worker throughput, retry and fallback rates, scheduler run time, database query plans and API latency. Load test bursts around quiet-hour opening. A backlog with healthy workers may point to provider limits rather than database capacity.

## 7. Product and operations

### How do operators recover from a failed send?

**Short answer:** Open Notifications, inspect the channel, error and attempts, then retry an eligible failure or correct the contact.

Needs attention collects failures, link requests and stalled work. Pause a channel for an outage or pause a student's automation for manual intervention. Check current state before resending to avoid unwanted messages.

### How do we detect first login or installation?

**Short answer:** First successful student OTP verification is the reliable web activation signal. An OTP request is only an installation proxy.

The build records the signals separately. Native install attribution would require platform integration and consent. Do not report the OTP request as proof an APK was installed.

### What happens after onboarding?

**Short answer:** The scheduler checks daily study logs, nudges the student, follows up with the parent and escalates repeated inactivity to the CRO.

Mentor session reminders and missed-session alerts use the same persisted notification workflow. Logging work or completing a session suppresses stale reminders. The default nudge time is 6 PM IST, parent delay four hours, and inactivity threshold three days.

### Why notify the CRO as well as the parent?

**Short answer:** The CRO needs context to intervene when automation cannot move a family forward.

Staff notifications persist the student and audience context. Limit repeated escalation to the configured threshold and let the CRO inspect the history before taking action. Review unresolved escalations to see whether the policy helps.

### Which metrics tell us it is working?

**Short answer:** Track conversion, time to activation, delivery reliability and sustained engagement together.

Measure captured payment to parent submission, first student login and question completion rates; median and high percentile time in each stage; queue age, failure and fallback rates; daily log completion, missed sessions and escalation resolution. Segment by channel and cohort. Avoid treating sent messages as proof of engagement.

### What did we leave out of version one?

**Short answer:** Live payments and messaging, native apps, high availability and a distributed job platform are outside the demo scope.

Mocks and the Simulator make the end to end behavior reviewable. A real launch needs provider contracts, consent and retention policies, production monitoring, backups, security review and load testing.

## 8. Appendix: Assignment coverage and Loom

The [assignment PDF](../assets/Founding%20Engineer%20Alcovia%20Take%20Home%20Assignment.pdf) asks for a working build and a 10–15 minute Loom. It emphasizes reliability, system design, product judgment, operability and the choice of rules versus AI. This appendix maps the general architecture reference to the original assignment.

| Assignment stage      | What to demonstrate                                                        | Decision to explain                                      |
| --------------------- | -------------------------------------------------------------------------- | -------------------------------------------------------- |
| 1. Trigger            | Captured mock payment or Admin trial; repeat the same event                | Shared pipeline, unique key and transaction              |
| 2. Parent link        | Email, SMS and WhatsApp inboxes; CRO notification; OTP verification        | Recipient binding, expiry and immediate queueing         |
| 3. Follow-ups         | Advance to a reminder due at 10 PM and then to 8 AM IST                    | Deferred delivery, configurable limits and escalation    |
| 4. App access         | Submit parent and student details; open access links and verify OTP        | Optional student number, first login and install proxy   |
| 5. Adaptive questions | Publish a branch, show both answers and review saved responses             | Deterministic graph, version snapshot and limited AI use |
| 6. Engagement         | Submit a study log or advance a missed day; review a session and CRO alert | Guarded nudges, escalation and operational metrics       |

### How should the 10–15 minute Loom flow?

1. **0–4 minutes · Demo:** Start a mock payment, show the CRO event and parent inbox, verify the OTP and submit the forms. Show the app access link and student question branch.
2. **4–7 minutes · Reliability:** Use the Simulator for the 10 PM reminder and 8 AM delivery. Show a failed send, retry or fallback, and the Admin history.
3. **7–11 minutes · Reasoning:** Explain the stack, transaction and dedupe boundaries, the rule based decision model, and what changes at 10,000 students.
4. **11–13 minutes · Product judgment:** Close with version one limits, success metrics and the next production steps. State the quiet hours exception and install proxy explicitly.

See the [requirements and coverage matrix](../docs/requirements-test-matrix.md) for the checks and their limits.

## Where to verify the answers

| Topic                        | Implementation                                                                                                                                                                  |
| ---------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Payment and idempotency      | [Payment pipeline](../apps/backend/src/services/payments/payment-pipeline.service.js)                                                                                           |
| Delivery, guards and retries | [Notification workflow](../apps/backend/src/services/notifications/workflow.service.js)                                                                                         |
| Follow-ups and engagement    | [Reminder scheduler](../apps/backend/src/jobs/engagement/reminder-scheduler.js)                                                                                                 |
| Question routing             | [Question flow service](../apps/backend/src/services/questions/question-flow.service.js)                                                                                        |
| Link and login behavior      | [Parent onboarding](../apps/backend/src/controllers/onboarding/client-onboarding.controller.js) · [Client auth](../apps/backend/src/controllers/auth/client-auth.controller.js) |
| Startup and boundaries       | [Backend entry point](../apps/backend/src/server.js) · [Compose](../compose.yaml)                                                                                               |

### Further reading

- [React Native platform specific code](https://reactnative.dev/docs/platform-specific-code)
- [MongoDB data modeling](https://www.mongodb.com/docs/manual/data-modeling/)
- [Node.js event loop guidance](https://nodejs.org/learn/asynchronous-work/dont-block-the-event-loop)
- [RabbitMQ reliability](https://www.rabbitmq.com/docs/reliability)
