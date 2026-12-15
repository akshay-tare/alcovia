# Assignment requirements and test coverage

This matrix maps assignment requirements to the automated checks that exercise them. It records current coverage and remaining limits; run commands from the repository root.

## On this page

- [Run the coverage suites](#run-the-coverage-suites)
- [Coverage overview](#coverage-overview)
- [Requirement details](#requirement-details)
- [Test files](#test-files)

## Run the coverage suites

| Suite                       | Command                        | Runs against                                               |
| --------------------------- | ------------------------------ | ---------------------------------------------------------- |
| Backend unit and controller | `npm test`                     | Isolated test doubles and service/controller contracts     |
| Browser journeys            | `npm run test:e2e`             | The running Docker apps                                    |
| Browser integration         | `npm run test:e2e:integration` | A separate Compose project with a real backend and MongoDB |
| Mongo integration           | See command below              | A uniquely named test database in the local replica set    |

```sh
docker compose exec -T \
  -e MONGODB_TEST_URI='mongodb://mongo:27017/?replicaSet=rs0' \
  backend npm run test:integration
```

> [!NOTE]
> Browser integration builds an isolated Docker project with its own Mongo volume, disables sample data, runs checkout/onboarding and Admin/CRO journeys, restarts the backend to verify persistence, then removes only that project and volume. Mongo integration creates and drops a uniquely named database; it does not use the application database.

Install Chromium once before running browser tests:

```sh
npx playwright install chromium
```

The uptime soak runs for five minutes by default. Set `UPTIME_SOAK_MS` in milliseconds to change the duration; for example, `86400000` runs it for 24 hours. The test timeout scales with the selected duration.

## Coverage overview

| Requirement area                          | Coverage state                                          | Remaining limit                                                                  |
| ----------------------------------------- | ------------------------------------------------------- | -------------------------------------------------------------------------------- |
| Stages 1, 5                               | Covered                                                 | None for listed behavior                                                         |
| Stages 2, 4                               | Covered with mock providers                             | External delivery remains simulated                                              |
| Stages 3, 6                               | Covered with simulated time and five-minute uptime soak | Multi-day wall-clock runtime is not held during the suite                        |
| Admin operations                          | Browser workflows covered                               | No remaining browser gap for current Admin workflows                             |
| Delivery, restart, timezone, and security | Unit, Mongo, and browser integration coverage           | External provider outages are represented by mocks; multi-day uptime is not held |
| CRO access and app interfaces             | Mongo-backed API and browser journeys                   | External email delivery remains mocked                                           |

## Requirement details

### Stage 1 — Payment/trial entry and idempotency

Captured and trial payments share onboarding; failed payments do not start it. Concurrent retries, unique indexes, and transaction rollback are tested against replica-set Mongo.

**Remaining coverage:** None for the listed payment pipeline behavior.

### Stage 2 — Secure parent onboarding notifications

Secure token hashing/expiry, multi-channel queue content, quiet-hour exemption, and OTP-protected parent/student forms are covered. An isolated browser journey uses the real payment API and secure token, reads backend-generated OTPs from the SMS/WhatsApp mock inboxes, and submits the form.

**Remaining coverage:** Live external providers remain mocked by design.

### Stage 3 — Parent follow-ups

Reminder policies, escalation, quiet-hour deferral, and settings validation are tested. Stale notification recovery is verified after Mongo reconnect. The Mongo scheduler runs repeatedly over 30 simulated days to verify daily idempotency and counters. An isolated Docker integration holds the backend up for five real minutes with health and Mongo checks every five seconds, then confirms a due parent reminder is processed.

**Remaining coverage:** Multi-day wall-clock runtime is not held during the automated suite.

### Stage 4 — App install and access

Parent and student receive app-access links, with no student onboarding link. A real browser test verifies both app-access links, the app-download screen, and parent Continue on web. Student first login activates the student.

**Remaining coverage:** Live external providers remain mocked by design.

### Stage 5 — Adaptive questions

Yes/No branching, validation, draft/publish versions, and multi-select constraints are covered. Browser checks verify student branching and Admin edits/previews of the visual flow. Mongo checks answer persistence and setup completion. Controller coverage verifies that first access uses the Admin-published flow, pins that version for an in-progress student, and stores question/answer labels and timestamps for Admin review. The Admin Onboarding directory and response detail use the same persisted records.

**Remaining coverage:** None for the listed branching and submission behavior.

### Stage 6 — Engagement

Student nudges, parent follow-up, inactivity escalation, and upcoming/missed session notifications are tested. The Mongo-backed daily scheduler advances across 30 simulated days with duplicate runs per day. The CRO engagement view is browser-tested, and the five-minute uptime soak confirms the live scheduler continues processing a due reminder.

**Remaining coverage:** Multi-day wall-clock process uptime is not held during the automated suite.

### Admin operations

Real browser journeys cover template creation, automation settings, service pause/resume, question editing, simulator controls, trial creation, student resend and pause/resume, the parent directory, link-request sending, contact review, notification retry, and engagement scheduling/completion. Persistent CRO create/edit/status/auto-assignment/student-reassignment workflows are covered. Overview metrics, stage totals, weekly login/study-log series, and notification health are verified against replica-set Mongo records. CRO profile tabs use real escalation and notification activity data; API checks verify idempotency and state after backend restart.

The pagination browser suite uses intercepted API responses to exercise initial row counts, next/previous navigation, page-size changes, filter resets, and empty results. The onboarding directory also has browser coverage for pagination, opening a row, and reviewing saved responses. Pagination is applied to rows returned by the list APIs; it does not fetch pages from the server. The footer is hidden when the result count fits on one page.

**Scope:** Browser checks cover the workflows listed above. The isolated integration suite uses a real backend and MongoDB; the pagination suite uses fixtures for predictable row counts.

### Delivery, restart, timezone, and security

Coverage includes provider retry/fallback, manual notification retry, paused-service queueing, completed-action skip, IST quiet-hour boundaries, quiet-hour-exempt CRO OTP, secure token hashing/expiry, Mongo transaction rollback, recovery after reconnect, concurrent worker delivery idempotency, and API session/student/payment persistence across a real backend container restart. Admin browser checks verify persisted CRO and notification changes.

**Remaining coverage:** External provider network failures are represented by the mock provider; multi-day wall-clock uptime is not held.

### CRO access and app interfaces

Coverage includes OTP role validation; the real Mongo-backed CRO dashboard, directory, parent grouping, attention, engagement, staff notifications/read state, and per-student notification/resend scope. A browser signs in using an OTP read from the real mock email inbox and verifies assigned-only views and module access.

**Remaining coverage:** External email provider delivery remains mocked by design.

## Test files

<details>
<summary>Backend unit, controller, and Mongo integration tests</summary>

- `apps/backend/test/payments/payment-pipeline.service.test.js`
- `apps/backend/test/notifications/workflow.service.test.js`
- `apps/backend/test/notifications/templates.controller.test.js`
- `apps/backend/test/auth/client-auth.controller.test.js`
- `apps/backend/test/onboarding/client-onboarding.controller.test.js`
- `apps/backend/test/onboarding/admin-onboarding.controller.test.js`
- `apps/backend/test/questions/question-flow.service.test.js`
- `apps/backend/test/questions/questions.controller.test.js`
- `apps/backend/test/automation/automation.controller.test.js`
- `apps/backend/test/engagement/reminder-scheduler.test.js`
- `apps/backend/test/mocks/mock.controller.test.js`
- `apps/backend/test/admin/onboarding-workspace.controller.test.js`
- `apps/backend/test/integration/mongo.integration.test.js`

</details>

<details>
<summary>Browser and service integration tests</summary>

- `apps/e2e/tests/client-journeys.spec.js`
- `apps/e2e/tests/admin-mocks.spec.js`
- `apps/e2e/tests/admin-workflows.spec.js`
- `apps/e2e/tests/admin-pagination.spec.js`
- `apps/e2e/integration/real-onboarding.spec.js`
- `apps/e2e/integration/admin-persistence.integration.spec.js`
- `apps/e2e/integration/cro-browser.integration.spec.js`
- `apps/e2e/integration/cro-fixture.js`
- `apps/e2e/integration/admin-fixture.js`
- `apps/e2e/integration/uptime-fixture.js`
- `apps/e2e/integration/uptime.integration.spec.js`

</details>
