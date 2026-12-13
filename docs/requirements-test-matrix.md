# Assignment requirements test matrix

Run backend unit/controller cases with `npm test`, browser journeys against the running Docker apps with `npm run test:e2e`, and real-Mongo integration checks inside Docker with:

```sh
docker compose exec -T -e MONGODB_TEST_URI='mongodb://mongo:27017/?replicaSet=rs0' backend npm run test:integration
```

The Mongo integration tests create and drop a uniquely named database. They do not use the application database. Install the Playwright browser once with `npx playwright install chromium` before running browser tests.

| Assignment requirement                          | Automated coverage                                                                                                                                                                                                                                  | Remaining coverage                                                                     |
| ----------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------- |
| Stage 1: payment/trial entry and idempotency    | Captured and trial payments share onboarding; failed payments do not start it; concurrent retries and unique indexes are tested against replica-set Mongo; transaction rollback is verified.                                                        | None for the listed payment pipeline behavior.                                         |
| Stage 2: secure parent onboarding notifications | Secure token hash/expiry, multi-channel queue content, quiet-hour exemption, OTP-protected parent form submission and student details flow are covered. Browser uses stubbed API responses; controller and Mongo tests verify persistence behavior. | Provider delivery is not exercised from a browser.                                     |
| Stage 3: parent follow-ups                      | Reminder policies, escalation, quiet-hour deferral and settings validation are tested; stale notification recovery is verified after Mongo disconnect/reconnect.                                                                                    | Long-running scheduler timing is not tested end to end.                                |
| Stage 4: app install and access                 | App links go to parent and student; no student onboarding link; app download and Continue on web are browser checked; parent OTP/mobile prefill and dashboard are checked; student first login activates.                                           | Real provider delivery of app links.                                                   |
| Stage 5: adaptive questions                     | Yes/No branching, validation, draft/publish versions and multi-select constraints are covered; browser verifies the student No branch skips exam questions without changing route.                                                                  | Visual question-editor browser interactions and full answer persistence against Mongo. |
| Stage 6: engagement                             | Student nudges, parent follow-up, inactivity escalation, and upcoming/missed session notifications are tested.                                                                                                                                      | Long-running daily scheduling through production runtime.                              |
| Admin operations                                | Configuration, templates, simulator, question publishing, trial creation, pending-only resend, filtered notification history, needs-attention aggregation, and per-student pause/resume are covered.                                                | Browser interactions for editing/resend/pause actions.                                 |
| Delivery, restart, timezone and security        | Provider retry/fallback, paused service queueing, completed-action skip, IST quiet-hour boundaries, secure token hashing/expiry, Mongo transaction rollback and notification recovery after reconnect are covered.                                  | Browser-driven provider delivery races.                                                |
| CRO access and app interfaces                   | OTP role validation; Mongo CRO scoping and admin student controls; browser parent/student app journeys, admin/CRO login forms, and mock sales/inbox navigation.                                                                                     | CRO OTP browser login and CRO dashboard data view.                                     |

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
