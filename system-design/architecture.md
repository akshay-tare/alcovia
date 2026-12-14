# Architecture

## Scope and goals

Alcovia automates the path from a successful mock payment or an Admin trial through parent onboarding, student first login, adaptive onboarding questions, and ongoing engagement. The Admin workspace is the operational console. The Mocks workspace stands in for payment, SMS, WhatsApp, and email providers and exposes notification deliveries in receiver inboxes.

> [!NOTE]
> This repository contains four independently built applications. The three React frontends share one backend API and do not connect to MongoDB directly.

## On this page

- [Context and container view](#context-and-container-view)
- [Frontend boundaries](#frontend-boundaries)
  - [Client](#client)
  - [Admin](#admin)
  - [Mocks](#mocks)
- [Backend responsibilities](#backend-responsibilities)
- [Persistence and consistency](#persistence-and-consistency)
- [Notification and staff event paths](#notification-and-staff-event-paths)
- [Deployment topology](#deployment-topology)
- [Current limitations and scale path](#current-limitations-and-scale-path)

The four applications are independently built and deployed from one repository:

| Application | Runtime                    | Main responsibility                                                                                 |
| ----------- | -------------------------- | --------------------------------------------------------------------------------------------------- |
| Client      | React, Vite, Nginx         | Parent and student onboarding, login, student app, parent app                                       |
| Admin       | React, Vite, Nginx         | Pipeline operations, configuration, CRO workspace, notifications, questions, templates              |
| Mocks       | React, Vite, Nginx         | Mock sales checkout, payment records, SMS/WhatsApp/email inboxes                                    |
| Backend     | Node.js, Express, Mongoose | API, identity checks, Mongo persistence, notification queue, reminder scheduler, staff event stream |

MongoDB is a separate container/service and is not exposed through the frontend containers. All three frontend Nginx instances proxy `/api/*` to the shared backend. This lets the browser use same-origin relative API paths for each UI.

## Context and container view

```mermaid
flowchart LR
  Parent[Parent browser] --> Client[Client React app]
  Student[Student browser] --> Client
  Admin[Admin browser] --> AdminUI[Admin React app]
  CRO[CRO browser] --> AdminUI
  Operator[Operator browser] --> Mocks[Mocks React app]
  Client -->|/api proxy| API[Express API + workers]
  AdminUI -->|/api proxy| API
  Mocks -->|/api proxy| API
  API --> ODM[Mongoose models]
  ODM --> Mongo[(MongoDB replica set)]
  API --> Notify[Notification queue worker]
  API --> Scheduler[Reminder / engagement scheduler]
  Notify --> Mongo
  Scheduler --> Mongo
  Mongo -->|mockAccounts + mockMessages| Mocks
  API -->|SSE staff notifications| AdminUI
```

## Frontend boundaries

### Client

The Client is a real React application, not a device preview. Client routes are explicit paths and are divided into public login, secure link flows, and authenticated app views:

- `/login/` is the public sign-in route. The user selects Parent or Student; a valid Indian mobile and an existing matching account are required before OTP delivery.
- `/parent-onboarding/?token=...` is the expiring, recipient-specific parent setup link. Its pages are steps within one route.
- `/student-onboarding/` is the student question flow after first login. Question steps remain on this route.
- `/app-access/?token=...` is a time-limited app-access link that selects the role and prefills the linked phone before sign-in.
- `/`, `/progress/`, `/mentors/`, `/study-log/`, `/account/` are student app views.
- `/parent/`, `/parent/students/`, `/parent/schedule/`, `/parent/account/` are parent app views.

The Client stores access/session tokens in browser `sessionStorage`; it calls the API through relative `/api` paths. Student and parent views are gated by API-backed sessions, not by the path alone.

### Admin

Admin is a single React shell with workspace navigation. Admin signs in using credentials from the backend environment. CRO signs in using a one-time email code. CRO navigation is restricted to Overview, Students, Parents, Needs attention, and Engagement. The backend additionally scopes CRO API reads and mutations to that CRO's assigned families; hiding menu items is not the security boundary.

Admin workspaces include Overview, Students and student detail, Parents, CRO Management and profiles, Engagement, Needs attention, Notifications, Automation, Questions, Templates, Simulator, and User guide. The Questions editor and User guide do not use the shared page heading layout; the other workspaces do.

### Mocks

Mocks has a payment directory and a separate standalone `/sales` flow. Its receiver inboxes show stored mock messages by email address or mobile number. A mock receiver account is created when the first notification for a normalized channel/address is delivered.

## Backend responsibilities

`apps/backend/src/server.js` is the composition root. At startup it loads the backend environment, connects MongoDB, creates Mongoose collection models, ensures required system data and indexes, recovers interrupted queue items, backfills stage timing fields, creates initial CRO records, and reconciles CRO assignments for payment records. It then registers route groups and starts the queue and scheduler intervals.

Controllers are organized by domain under `apps/backend/src/controllers/`; route registration is grouped under `apps/backend/src/routes/`; Mongoose collection definitions are grouped under `apps/backend/src/models/`; domain services contain payment, notification, setup, question-flow, contact-review, and scheduling logic.

The backend process runs three loops of work:

1. HTTP request handling.
2. Notification queue processing approximately every 1.5 seconds, one process-local worker at a time.
3. Reminder jobs on a configurable interval (15 seconds by default, with a one-second minimum), plus a pass at startup.

Each loop is durable through Mongo records; the timer itself is not durable. A restarted process reloads due work from Mongo.

## Persistence and consistency

MongoDB is the durable source of truth for student stages, payments, links, OTP challenges, sessions, notification history, questions, settings, mock inboxes, and engagement events. The local Compose MongoDB starts as a single-node replica set (`rs0`), not a standalone server, because the payment/onboarding and scheduling workflows use transactions.

The `students` record is the main family/pipeline aggregate. Parent contact and CRO assignment fields are stored on the student record; payments, tokens, notifications, and activity records refer to it by `studentId`. There is also a `parents` collection/model, but the current onboarding flow primarily reads family information from student records and groups siblings using parent phone/email.

The Mongoose factory uses explicit collection names and declared indexes but permissive (`strict: false`) schemas. This supports the evolving workflow payloads, but it means the application services and controller validation currently carry much of the data-shape responsibility.

## Notification and staff event paths

When a business action occurs, the API writes a notification record to Mongo. The queue worker atomically changes an eligible notification from `queued` to `processing`, checks service state, quiet hours, student automation state, and action guards, then creates a mock message and marks delivery. Failed mock sends retry with backoff; after the configured attempt count, an alternate-channel fallback is enqueued when configured. Queue recovery returns stale `processing` records to `queued` after a restart.

Staff notifications are persisted in Mongo. The API streams new events to connected Admin/CRO browsers over Server-Sent Events (SSE). The current event fan-out uses a process-local `EventEmitter`; the browser also fetches stored notification history and reconnects to the stream.

## Deployment topology

`compose.yaml` defines MongoDB, a one-shot seed service, backend, and the three static frontend services. Frontend images are built with the shared `docker/frontend.Dockerfile` and served with `docker/nginx.conf`; the backend image is defined in `apps/backend/Dockerfile`. The persistent Mongo named volume is `alcovia_mongodb_data`.

In the deployed setup each frontend has its own public hostname; its Nginx container serves the React build and forwards `/api` to the common backend service. Public deployment URLs and local start instructions are maintained in the root README.

## Current limitations and scale path

- Payments are accepted through `/api/payments/mock`; there is no Razorpay webhook verification or live payment SDK integration.
- Email, SMS, and WhatsApp are simulated and persisted as mock inbox messages; no external delivery provider is called.
- API, queue processing, reminder jobs, and SSE fan-out share one backend process/container. There is no separately deployed worker service.
- SSE events are local to one Node process. A multi-replica deployment needs a shared event transport such as Redis pub/sub or Mongo change streams.
- Reminder scans have bounded batch sizes and current Admin list APIs return bounded collections; UI pagination/large-scale partitioning should be revisited before a much larger tenant.
- The application does not currently publish metrics/traces or use a centralized structured-log pipeline.

**Scale path:** At higher load, separate the HTTP API from durable queue workers and scheduled-job leadership; use a shared broker or Mongo change streams for live events; add explicit pagination and retention policies; add production payment/provider adapters with provider idempotency keys; and add centralized logs, metrics, alerting, and backup/restore drills. These are future design steps, not current runtime components.
