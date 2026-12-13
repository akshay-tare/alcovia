# Assignment requirements test matrix

Run backend unit/controller cases with `npm test`, browser journeys against the running Docker apps with `npm run test:e2e`, browser-to-real-backend coverage with `npm run test:e2e:integration`, and real-Mongo integration checks inside Docker with:

```sh
docker compose exec -T -e MONGODB_TEST_URI='mongodb://mongo:27017/?replicaSet=rs0' backend npm run test:integration
```

The browser integration command builds a separate Docker Compose project with its own Mongo volume, disables sample data, runs the real checkout/onboarding flow, then removes only that test project and volume. The Mongo integration tests create and drop a uniquely named database; they do not use the application database. Install the Playwright browser once with `npx playwright install chromium` before running browser tests.

| Assignment requirement                          | Automated coverage                                                                                                                                                                                                                                                      | Remaining coverage                                                          |
| ----------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------- |
| Stage 1: payment/trial entry and idempotency    | Captured and trial payments share onboarding; failed payments do not start it; concurrent retries and unique indexes are tested against replica-set Mongo; transaction rollback is verified.                                                                            | None for the listed payment pipeline behavior.                              |
| Stage 2: secure parent onboarding notifications | Secure token hash/expiry, multi-channel queue content, quiet-hour exemption and OTP-protected parent/student forms are covered; isolated browser journey uses real payment API, secure token, backend-generated OTPs in SMS/WhatsApp mock inboxes, and form submission. | Live external providers remain mocked by design.                            |
| Stage 3: parent follow-ups                      | Reminder policies, escalation, quiet-hour deferral and settings validation are tested; stale notification recovery is verified after Mongo reconnect; due reminders and counters are tested through the scheduler against Mongo.                                        | Timer uptime over multiple days is not simulated.                           |
| Stage 4: app install and access                 | Parent and student receive app-access links, with no student onboarding link; real browser test verifies both app-access links, app-download screen and parent Continue on web; student first login activates.                                                          | Live external providers remain mocked by design.                            |
| Stage 5: adaptive questions                     | Yes/No branching, validation, draft/publish versions and multi-select constraints are covered; browser verifies student branching and admin edits/previews the visual flow; Mongo verifies answer persistence and setup completion.                                     | None for the listed branching and submission behavior.                      |
| Stage 6: engagement                             | Student nudges, parent follow-up, inactivity escalation, and upcoming/missed session notifications are tested; Mongo-backed daily scheduler is advanced across consecutive simulated days; CRO engagement view is browser-tested.                                       | Multi-day wall-clock process uptime is not held during the automated suite. |
| Admin operations                                | Configuration, templates, simulator, question publishing, trial creation, pending-only resend, filtered notification history, needs-attention aggregation and per-student pause/resume; browser checks resend, pause/resume and flow editing/preview.                   | None for tested admin actions.                                              |
| Delivery, restart, timezone and security        | Provider retry/fallback, paused service queueing, completed-action skip, IST quiet-hour boundaries, secure token hashing/expiry, Mongo transaction rollback, recovery after reconnect, and concurrent worker delivery idempotency.                                      | External provider network failures are represented by the mock provider.    |
| CRO access and app interfaces                   | OTP role validation; Mongo CRO scoping and admin student controls; browser verifies CRO OTP login, assigned directory/module visibility plus parent/student journeys and mock app navigation.                                                                           | Real CRO email OTP delivery remains mocked.                                 |

## Test files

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
- `apps/backend/test/integration/mongo.integration.test.js`
- `apps/e2e/tests/client-journeys.spec.js`
- `apps/e2e/tests/admin-mocks.spec.js`
- `apps/e2e/tests/admin-workflows.spec.js`
- `apps/e2e/integration/real-onboarding.spec.js`
