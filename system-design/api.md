# HTTP API reference

[System design index](README.md) · [Workflows](workflows.md)

## How requests are protected

```mermaid
flowchart TD
  R[Browser request] --> P{Route type}
  P -->|Public| V[Validate input or link / OTP]
  P -->|Client| C[Verify parent or student session]
  P -->|Staff| S[Verify Admin or CRO session]
  S --> A{CRO?}
  A -->|Yes| F[Filter by assigned students]
  A -->|No| W[Admin workspace]
  C --> D[Read or write MongoDB]
  V --> D
  F --> D
  W --> D
```

The route tables below describe the current Express endpoints. A bearer token is sent as `Authorization: Bearer <token>`. A link token in a URL is a separate, expiring credential; avoid sharing it in logs or screenshots.

The browser-facing APIs are JSON over HTTP under `/api`. The Client, Admin, and Mocks apps use relative same-origin URLs; each frontend Nginx container proxies `/api/` and `/health` to the shared backend. Bearer tokens are sent in `Authorization` headers. The API is not version-prefixed today.

## On this page

- [Authentication summary](#authentication-summary)
- [Public and client routes](#public-and-client-routes)
- [Admin routes](#admin-routes)
- [CRO routes](#cro-routes)
- [Additional onboarding routes](#additional-onboarding-routes)
- [Mock receiver routes](#mock-receiver-routes)
- [Errors and conventions](#errors-and-conventions)

> [!IMPORTANT]
> Route visibility in the React app is not an authorization boundary. The backend checks bearer-token role and, for CRO requests, the caller’s assigned student scope.

## Authentication summary

| Caller                            | How it obtains access                                                 | Token stored/checked                                                                     |
| --------------------------------- | --------------------------------------------------------------------- | ---------------------------------------------------------------------------------------- |
| Admin                             | Username/password from environment                                    | Random bearer token; only SHA-256 hash persisted; 30-day expiry                          |
| CRO                               | Registered active email + mock email OTP                              | Random bearer token; only hash persisted; 30-day expiry; active CRO checked on API calls |
| Parent/Student                    | OTP to a registered Indian mobile; role must match an existing record | Random bearer token; only hash persisted; 30-day expiry                                  |
| Parent/Student app-access prefill | Opaque role and phone-bound link                                      | Hash persisted; 90-day expiry; link does not replace OTP on another device               |
| Parent onboarding                 | Secure link + OTP to payment/trial phone                              | Token hash persisted; 7-day expiry; flow and student binding checked                     |

OTP values are generated server-side, hashed in the challenge record, and delivered to the Mocks inbox. Client and CRO OTP challenges expire after five minutes and have failed-attempt limits. The onboarding OTP is also link-bound.

## Public and client routes

| Method | Route                                | Purpose / access                                                                                 |
| ------ | ------------------------------------ | ------------------------------------------------------------------------------------------------ |
| GET    | `/health`                            | Readiness check; reports API and database connection state.                                      |
| GET    | `/api/app/download`                  | Redirects to configured `APP_DOWNLOAD_URL`.                                                      |
| POST   | `/api/payments/mock`                 | Mock checkout: validates parent details and payment state; captured payment starts the pipeline. |
| GET    | `/api/onboarding/:token`             | Resolve a valid onboarding link and return only the linked family's form context.                |
| POST   | `/api/onboarding/:token/otp/request` | Request parent verification OTP.                                                                 |
| POST   | `/api/onboarding/:token/otp/verify`  | Verify code and mark this token's recipient phone as verified.                                   |
| POST   | `/api/onboarding/link-request`       | Ask Admin for a fresh link after expiry.                                                         |
| POST   | `/api/onboarding/:token/parent`      | Save parent details after OTP verification.                                                      |
| POST   | `/api/onboarding/:token/student`     | Save student details/consent; create app links and parent session.                               |
| GET    | `/api/auth/access/:token`            | Resolve role/phone context and detect matching authenticated session for an app-access link.     |
| POST   | `/api/auth/otp/request`              | Request login OTP for selected existing parent/student account.                                  |
| POST   | `/api/auth/otp/verify`               | Consume OTP; parent gets a family session; student first login updates activation.               |
| GET    | `/api/student/me`                    | Student profile; student bearer token.                                                           |
| GET    | `/api/student/question-flow`         | Return current published question and saved answers; student token.                              |
| POST   | `/api/student/question-flow/answer`  | Validate and persist current answer; student token.                                              |
| PATCH  | `/api/student/setup`                 | Retired endpoint; returns Gone (410). Use question-flow routes.                                  |
| GET    | `/api/student/dashboard`             | Student profile and recent study logs; student token.                                            |
| GET    | `/api/student/sessions`              | Student sessions; student token.                                                                 |
| POST   | `/api/student/logs`                  | Submit a study log; student token.                                                               |
| GET    | `/api/parent/dashboard`              | Parent profile, linked students, study logs, sessions; parent token.                             |

## Admin routes

All `/api/admin/*` routes and `/api/demo` require an Admin session except the separate `/api/admin/auth/login` route. The backend applies the Admin middleware to the full `/api/admin` path before registering workspace endpoints.

| Method              | Route                                                 | Purpose                                                                |
| ------------------- | ----------------------------------------------------- | ---------------------------------------------------------------------- |
| POST                | `/api/admin/auth/login`                               | Admin environment username/password login.                             |
| GET                 | `/api/admin/auth/me`                                  | Validate current staff session and return identity.                    |
| GET                 | `/api/admin/overview`                                 | Operational summary.                                                   |
| GET                 | `/api/admin/students`                                 | Student pipeline directory.                                            |
| GET                 | `/api/admin/parents`                                  | Parent/family directory.                                               |
| GET                 | `/api/admin/payments`                                 | Payment ledger.                                                        |
| GET                 | `/api/admin/notifications`                            | Delivery history; optional `studentId` filter.                         |
| GET                 | `/api/admin/attention`                                | Derived needs-attention worklist.                                      |
| PATCH               | `/api/admin/contact-issues/:issueId/resolve`          | Resolve contact-review issue.                                          |
| PATCH               | `/api/admin/students/:studentId/contact-review`       | Mark student contact as reviewed.                                      |
| POST                | `/api/admin/students/trial`                           | Create idempotent trial and start onboarding.                          |
| PATCH               | `/api/admin/students/:studentId/automation`           | Pause/resume workflow notifications for a student.                     |
| GET                 | `/api/admin/link-requests`                            | List parent requests for a fresh link.                                 |
| POST                | `/api/admin/link-requests/:requestId/send`            | Send fresh link and mark request sent.                                 |
| POST                | `/api/admin/students/:studentId/resend`               | Manually resend pending parent onboarding link.                        |
| GET/POST            | `/api/admin/templates`                                | Read or create message templates.                                      |
| PUT/DELETE          | `/api/admin/templates/:templateId`                    | Update or delete an editable template.                                 |
| GET/PUT             | `/api/admin/questions`                                | Read question flow or save a draft.                                    |
| POST                | `/api/admin/questions/publish`                        | Validate and publish question flow.                                    |
| GET/PATCH           | `/api/admin/settings`                                 | Read/update automation and quiet-hours settings.                       |
| GET                 | `/api/admin/simulator`                                | Read simulator state.                                                  |
| POST                | `/api/admin/simulator/start`                          | Start simulation clock.                                                |
| POST                | `/api/admin/simulator/advance`                        | Advance simulated time and run jobs.                                   |
| POST                | `/api/admin/simulator/set`                            | Set a future IST time using `dateTime` (`YYYY-MM-DDTHH:mm`) and run jobs. |
| POST                | `/api/admin/simulator/reset`                          | Reset simulated time.                                                  |
| PATCH               | `/api/admin/services/:channel`                        | Enable/disable mock email, SMS, or WhatsApp service.                   |
| POST                | `/api/admin/services/:channel/fail-next`              | Configure a simulated next-send failure.                               |
| GET/POST            | `/api/admin/cros`                                     | List CRO directory or create CRO.                                      |
| GET/PATCH           | `/api/admin/cros/:croId`                              | Read/update CRO profile/status/capacity/auto-assignment.               |
| POST                | `/api/admin/cros/:croId/reassign`                     | Reassign selected students.                                            |
| GET                 | `/api/admin/engagement`                               | Engagement metrics, watchlist inputs, sessions.                        |
| GET/POST            | `/api/admin/sessions`                                 | List or schedule mentor/class sessions.                                |
| PATCH               | `/api/admin/sessions/:sessionId`                      | Complete/cancel a session.                                             |
| PATCH               | `/api/admin/students/:studentId/engagement`           | Pause/resume engagement automation.                                    |
| GET                 | `/api/admin/staff-notifications`                      | Read Admin staff notifications.                                        |
| PATCH               | `/api/admin/staff-notifications/read-all`             | Mark all Admin notifications read.                                     |
| PATCH               | `/api/admin/staff-notifications/:notificationId/read` | Mark one Admin notification read.                                      |
| POST                | `/api/admin/notifications/retry-failed`               | Queue eligible failed notifications for retry.                         |
| POST                | `/api/admin/notifications/:notificationId/retry`      | Retry one failed notification.                                         |
| GET                 | `/api/demo`                                           | Legacy/demo read model used by Admin workspace; Admin bearer required. |

The `/api/mock/payments` payment-directory read route is registered alongside Admin workspace routes but is not under the `/api/admin` path guard; it is a mock-app read endpoint. It must not be treated as a secured production payment API.

## CRO routes

The CRO OTP request and verification routes are public. Other `/api/cro/*` routes require a CRO session and apply assignment scoping in backend controllers. Admin-only endpoints return unauthorized for CRO sessions.

| Method | Route                                         | Purpose                                                         |
| ------ | --------------------------------------------- | --------------------------------------------------------------- |
| POST   | `/api/cro/auth/otp/request`                   | Request email OTP for an active CRO.                            |
| POST   | `/api/cro/auth/otp/verify`                    | Verify CRO email OTP and create staff session.                  |
| GET    | `/api/cro/dashboard`                          | Assigned pipeline summary.                                      |
| GET    | `/api/cro/students`                           | Assigned students only.                                         |
| GET    | `/api/cro/parents`                            | Families related to assigned students only.                     |
| GET    | `/api/cro/attention`                          | Assigned family follow-ups only.                                |
| GET    | `/api/cro/engagement`                         | Assigned engagement view only.                                  |
| GET    | `/api/cro/notifications`                      | CRO's persisted staff notifications.                            |
| PATCH  | `/api/cro/notifications/read-all`             | Mark this CRO's notifications read.                             |
| PATCH  | `/api/cro/notifications/:notificationId/read` | Mark one notification read within CRO scope.                    |
| GET    | `/api/cro/students/:studentId/notifications`  | Assigned student's delivery history only.                       |
| POST   | `/api/cro/students/:studentId/resend`         | Resend an allowed onboarding step for an assigned student.      |
| GET    | `/api/staff/notifications/stream`             | Authenticated Admin/CRO SSE stream filtered to caller audience. |

## Additional onboarding routes

| Method | Route                              | Purpose                                       |
| ------ | ---------------------------------- | --------------------------------------------- |
| GET    | `/api/admin/onboarding`            | List onboarding journeys; Admin only.         |
| GET    | `/api/admin/onboarding/:studentId` | Read saved answers for a student; Admin only. |

## Mock receiver routes

| Method | Route                                  | Purpose                                    |
| ------ | -------------------------------------- | ------------------------------------------ |
| GET    | `/api/mock/services`                   | Read Email/SMS/WhatsApp service state.     |
| GET    | `/api/mock/accounts?channel=...`       | List mock receiver accounts for a channel. |
| GET    | `/api/mock/inbox/:channel?address=...` | Read a recipient's mock inbox.             |

The mock app also uses `GET /api/mock/payments` for the simulated payment directory and `PATCH /api/mock/inbox/:channel/read` to mark messages read. Account lists are limited to 500 and inbox responses to the latest 200 messages. These endpoints are publicly accessible in this build; restrict access in shared deployments.

## Errors and conventions

Successful responses use JSON. Common failure statuses include 400 for validation, 401 for missing/invalid role session, 403 for a valid identity missing a workflow condition, 404 for unavailable records, 409 for a stale/duplicate workflow transition, 410 for expired/retired links, and 429 for OTP rate/attempt limits. The final Express error handler logs a concise message and responds with a generic 500 body.
