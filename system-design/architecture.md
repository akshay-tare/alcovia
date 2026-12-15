# Architecture

[System design index](README.md)

## Start here

Alcovia connects a family’s payment or trial to parent setup, student sign-in, learning questions, and ongoing follow-up. Three web apps talk to one backend. MongoDB stores the records needed to continue work after a restart.

**Read next:** [Workflows](workflows.md) · [Data model](data-model.md) · [API reference](api.md) · [Operations](operations-security.md) · [Architecture Q&A](architecture-decisions-qna.md)

## The system at a glance

```mermaid
flowchart TB
  P[Parent / student] --> C[Client app]
  A[Admin / CRO] --> U[Admin app]
  O[Operator] --> M[Mocks app]
  C -->|HTTP API| B
  U -->|HTTP API and staff events| B
  M -->|HTTP API| B
  subgraph Backend[One Node.js backend process]
    B[Express routes and services]
    Q[Notification worker]
    S[Reminder scheduler]
    B --> Q
    B --> S
  end
  B --> D[(MongoDB replica set)]
  Q --> D
  S --> D
  classDef app fill:#e0f2fe,stroke:#0369a1,color:#0c4a6e
  classDef backend fill:#dcfce7,stroke:#15803d,color:#14532d
  classDef data fill:#fef3c7,stroke:#b45309,color:#78350f
  class C,U,M app
  class B,Q,S backend
  class D data
```

The browser never connects to MongoDB. In Docker, each frontend is served by Nginx, which forwards `/api/` and `/health` to the backend. The worker and scheduler are timers inside the backend process; they are not separate containers.

## What each app does

| App     | Who uses it           | Main work                                                                                |
| ------- | --------------------- | ---------------------------------------------------------------------------------------- |
| Client  | Parents and students  | Secure parent setup, OTP sign-in, student questions, parent and student dashboards       |
| Admin   | Admins and CROs       | Manage the pipeline, review follow-ups, edit templates and questions, control automation |
| Mocks   | Operators and testers | Simulate checkout and view email, SMS and WhatsApp inboxes                               |
| Backend | All three apps        | Validate requests, check access, run workflows, deliver mock messages and save records   |
| MongoDB | Backend only          | Store business records, queues, sessions and settings                                    |

The Mocks app simulates providers. No real payment is collected and no external email, SMS or WhatsApp is sent.

## From a browser request to a record

```mermaid
sequenceDiagram
  participant UI as React app
  participant N as Nginx
  participant API as Express
  participant DB as MongoDB
  UI->>N: Request /api/...
  N->>API: Forward request
  API->>API: Validate input and access
  API->>DB: Read or write records
  DB-->>API: Result
  API-->>N: JSON response
  N-->>UI: JSON response
```

The API checks the caller’s role and, for CRO requests, the assigned student scope. A hidden menu alone does not protect data.

## Where to look in the code

| Location                        | Responsibility                                        |
| ------------------------------- | ----------------------------------------------------- |
| `apps/client/src/`              | Parent and student screens, routes and API calls      |
| `apps/admin/src/`               | Staff workspace pages, shared UI and session handling |
| `apps/mocks/src/`               | Mock checkout and receiver inboxes                    |
| `apps/backend/src/routes/`      | HTTP paths and access middleware                      |
| `apps/backend/src/controllers/` | Request validation and response handling              |
| `apps/backend/src/services/`    | Shared payment, notification and question rules       |
| `apps/backend/src/jobs/`        | Reminder and engagement scheduling                    |
| `apps/backend/src/models/`      | Mongoose models and indexes                           |
| `compose.yaml`, `docker/`       | Local containers and frontend proxy configuration     |

## Client routes

The public entry is `/login/`. The parent setup link uses `/parent-onboarding/?token=...`; its steps keep the same URL. `/app-access/?token=...` preselects the role and phone for sign-in. A link alone does not grant a new device a session.

Student app routes include `/`, `/progress/`, `/mentors/`, `/study-log/` and `/account/`. Student questions run at `/student-onboarding/` after login when setup is pending. Parent app routes start at `/parent/`. The backend checks the session before returning private data.

## Deployment and restart behavior

```mermaid
flowchart LR
  subgraph Web[Frontend containers]
    C[Client / Nginx]
    A[Admin / Nginx]
    M[Mocks / Nginx]
  end
  C --> B[Backend]
  A --> B
  M --> B
  B --> DB[(MongoDB volume)]
  Seed[One-shot seed] --> DB
```

Compose starts MongoDB, runs required system seeding and, by default, sample seeding, then starts the backend and frontends. Set `SEED_SAMPLE_DATA=false` to skip samples. MongoDB runs as a single-node replica set locally so transactions work. The volume keeps data across container recreation.

After a backend restart, timers start again and read due work from MongoDB. Stale notification claims are recovered. Live staff events use a process-local stream; saved notifications remain available if the stream disconnects.

## Limits and future growth

- Payment and message providers are simulated. Live integrations need signed webhooks, provider credentials and delivery callbacks.
- One backend process hosts HTTP, jobs and staff event streaming. Before scaling to multiple replicas, add job leadership and shared event transport.
- Local MongoDB is not highly available. Shared deployments need persistent storage, backups and a tested restore process.
- See [Operations and security](operations-security.md) for deployment controls and current limitations.
