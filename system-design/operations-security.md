# Operations and security

[System design index](README.md) · [Architecture](architecture.md)

This page explains how to start the system, check it when something goes wrong, and protect its data. For the component map, read [Architecture](architecture.md).

## On this page

- [Local runtime](#local-runtime)
- [Configuration](#configuration)
- [Deploying the Compose stack](#deploying-the-compose-stack)
- [Startup and health](#startup-and-health)
- [Data and backup](#data-and-backup)
- [Diagnostics and testing](#diagnostics-and-testing)
- [Security controls present today](#security-controls-present-today)
- [Security boundaries and gaps](#security-boundaries-and-gaps)
- [Operational invariants](#operational-invariants)

> [!CAUTION]
> `docker compose down -v` deletes the local MongoDB volume. Use `docker compose down` for normal shutdown.

## Local runtime

```mermaid
flowchart TD
  D[Start Docker Compose] --> M[MongoDB starts]
  M --> R[Replica set is ready]
  R --> S[Seed required settings and optional samples]
  S --> B[Backend starts and becomes healthy]
  B --> C[Client, Admin and Mocks start]
```

Docker Compose is the supported local runtime. From the repository root:

```sh
docker compose up -d --build
```

The stack starts the single-node Mongo replica set, runs a one-shot seed service for required configuration and sample records, then starts the backend and three React frontends. `SEED_SAMPLE_DATA` defaults to `true` in local and production Compose deployments. Set it to `false` in the root `.env` or Coolify environment variables to skip samples. The Admin, Client, Mocks, and health endpoints are listed in the root README.

To stop the local stack:

```sh
docker compose down
```

`docker compose down -v` removes the persistent local database volume; use it only when intentionally discarding local database contents.

## Configuration

The backend reads `apps/backend/.env` (see `apps/backend/.env.example`). Compose overrides the Mongo URI/database, container port, `CLIENT_URL`, and Admin username/password. The root `.env` supplies Compose substitutions; it is not automatically passed into every container. Important values:

| Variable                                         | Purpose                                                                 |
| ------------------------------------------------ | ----------------------------------------------------------------------- |
| `MONGODB_URI`                                    | Mongo connection URI; production must support replica-set transactions. |
| `MONGODB_DB`                                     | Database name.                                                          |
| `PORT`                                           | Express listen port, normally 3000 in the container.                    |
| `CLIENT_URL`                                     | Client origin used when generating onboarding links.                    |
| `APP_DOWNLOAD_URL`                               | Destination of the `/api/app/download` redirect.                        |
| `ADMIN_USERNAME`, `ADMIN_PASSWORD`, `ADMIN_NAME` | Environment-backed Admin login identity.                                |
| `REMINDER_SCHEDULER_INTERVAL_MS`                 | Scheduler loop interval; default 15,000 ms, minimum 1,000 ms.           |
| `SEED_SAMPLE_DATA`                               | Compose one-shot seed option; defaults true.                            |

Keep real credentials in the deployment secret/environment UI, not in Git or documentation. Use a long random Admin password in any shared environment. Rotate it by updating the deployment environment and restarting the backend.

In this Compose file, `APP_DOWNLOAD_URL`, `ADMIN_NAME`, and `REMINDER_SCHEDULER_INTERVAL_MS` are read from the backend environment file when present; setting them only in the Compose substitution environment does not pass them to the backend. To configure them through a hosting platform, add them to the backend service's `environment` in your deployment configuration.

## Deploying the Compose stack

Deploy the repository root with `compose.yaml` as a Docker Compose resource. For this installation, assign public HTTPS domains to the `admin`, `client`, and `mocks` services on container port 80. The services expose separate web apps; the frontend proxy forwards API requests to `backend` over the Compose network.

Set these Compose environment values before the first deployment:

| Variable | Production value |
| --- | --- |
| `CLIENT_URL` | The public Client origin, such as `https://alcovia-app.passifle.com`. |
| `ADMIN_USERNAME`, `ADMIN_PASSWORD` | Your chosen Admin credentials; replace the local defaults. |
| `SEED_SAMPLE_DATA` | Defaults to `true`. Set `false` to skip demo data on startup. |

Keep the `alcovia_mongodb_data` volume persistent and back it up. The included Mongo service is a single-node replica set. Restrict access to the mock services and API, including the directly exposed backend port, before sharing the deployment. Mock inboxes can contain OTPs and private links.

After deployment, check the frontend pages and `/health` through each frontend. Verify that a newly generated onboarding link uses `CLIENT_URL`. Existing messages retain their original URLs.

### Production client links

In Coolify, set `CLIENT_URL` to the public Client origin (for this deployment, `https://alcovia-app.passifle.com`) and redeploy the Compose service. Compose defaults to `http://localhost:5173` for local use. The backend uses this origin for new onboarding and app-access links.

Previously sent messages keep the URL saved when they were created. After redeploying, send a fresh onboarding link from Admin for any affected pending family.

## Startup and health

Startup sequence:

1. Load backend environment and connect Mongoose.
2. Ensure required templates, automation settings, and default question flow exist without overwriting operator edits.
3. Ensure indexes and recover notification records left in `processing` beyond the recovery threshold.
4. Backfill legacy stage timestamps and reminder fields.
5. Create the initial CRO records if missing and reconcile missing CRO assignment on payment-sourced student records.
6. Start HTTP, notification worker timer, and reminder scheduler.

`GET /health` returns `status: ok` and `database: connected` when serving requests after successful database initialization. Compose health checks Mongo and backend before bringing up dependent services. Nginx forwards each frontend's `/health` path to the backend.

## Data and backup

The Mongo named volume is durable across container recreation. A production deployment should use managed/persistent storage, scheduled backups, and a tested restore procedure. A replica set enables transactions but a single-node replica set is not high availability. This project does not include a backup scheduler or restore automation.

Required system data is separate from demo records:

```sh
docker compose run --rm seed npm run seed:system
docker compose run --rm seed npm run seed:sample
docker compose run --rm seed npm run seed:sample:remove
```

Use the sample removal command for demo cleanup. It also removes records created later for sample students, including their sessions, notifications and study logs. Sample upserts can overwrite edits to seeded fields. Disable `SEED_SAMPLE_DATA` before cleanup if the samples should not return on the next startup. To refresh the relative dates, remove the sample records and seed them again. Do not delete templates/settings/question-flow collections as a way to remove test data.

## Diagnostics and testing

### Where to look first

| Symptom              | Check first                            | Next step                                                        |
| -------------------- | -------------------------------------- | ---------------------------------------------------------------- |
| App will not open    | `docker compose ps`                    | Check the affected frontend and backend logs.                    |
| API is unavailable   | `/health` and backend logs             | Check Mongo health and the connection settings.                  |
| Message is missing   | Admin Notifications                    | Check service state, scheduled time, retries and action status.  |
| Link has expired     | Needs attention → Parent link requests | Send a fresh link after reviewing the request.                   |
| CRO sees no students | CRO profile and assignment             | Confirm the CRO is active and the students are assigned to them. |
| CRO is signed out after refreshing Admin | Staff session check on app startup | The current Admin shell checks the Admin-only session endpoint on reload. Sign in again with the CRO email code. |

### Useful commands

- Inspect container state with `docker compose ps` and logs with `docker compose logs -f backend`.
- Inspect attempted/delivered/failed messages in Admin Notifications and recipient-facing content in Mocks inboxes.
- Use Admin Simulator to advance the persisted simulated clock; this runs reminder jobs and exposes quiet-hours behavior without waiting for real time.
- Backend unit/controller tests: `npm test`.
- Browser journeys against the running local apps: `npm run test:e2e`.
- Isolated browser journeys against a real backend: `npm run test:e2e:integration`. The suite uses its own Docker project and Mongo volume; configurable project/port environment variables allow parallel isolated runs.
- Mongo transaction, indexes, scheduler, and scope tests: `docker compose exec -T -e MONGODB_TEST_URI='mongodb://mongo:27017/?replicaSet=rs0' backend npm run test:integration`.
- Extended uptime soak duration is controlled by `UPTIME_SOAK_MS`; see the coverage matrix for defaults and scope.

## Security controls present today

| Caller            | Access rule                                                       |
| ----------------- | ----------------------------------------------------------------- |
| Parent or student | Verify a registered mobile with OTP; use a role-specific session. |
| CRO               | Verify the registered email with OTP; see only assigned families. |
| Admin             | Sign in with the configured username and password.                |
| Mock receiver     | Simulated inbox endpoints are intended for the demo environment.  |

- Parent onboarding and app-access token records use random opaque tokens and store their hashes. The full links are also stored in notification and mock message bodies, so protect database access and backups.
- Onboarding links bind to a student and flow, and requests check expiry/status server-side. The parent verification OTP is bound to the link and the mobile from payment/trial data.
- Client and CRO OTP challenges and staff/client sessions persist hashes rather than bearer secrets or OTP plaintext.
- Sessions and access links have expiry checks in request handlers; Mongo TTL indexes provide eventual cleanup.
- Client login requires the selected role and phone to match an existing eligible record. Parent and student sessions are separate roles.
- CRO APIs enforce the active CRO role and assigned student scope in backend queries. Admin-only APIs use a separate role guard.
- Notification content and completion guards are durable; completed onboarding/login/study actions suppress queued reminders.
- Payment/onboarding writes and the main scheduler claims use Mongo transactions and conditional/unique writes.
- The backend JSON request body limit is 1 MB. React API calls use same-origin relative paths through Nginx.

## Security boundaries and gaps

- **Mock endpoints are not a private inbox:** the mock receiver and payment read endpoints are publicly accessible in this build. Restrict access to the Mocks app and its API routes in shared deployments, especially because they can contain OTPs and private links.
- **No live provider credentials or webhooks:** external payment notification, provider webhook signatures, and external email/SMS/WhatsApp adapter credentials are not implemented.
- **Admin credential model:** Admin currently has one environment-backed username/password rather than individually managed Admin identities. Use a private deployment secret and strong password.
- **Login hint:** The Admin login screen displays the hardcoded local default credentials. These are not updated when deployment credentials change. Replace the defaults in deployment and restrict access to the workspace as appropriate.
- **Browser bearer storage:** Client and staff sessions use `sessionStorage`, not HttpOnly cookies. Sign out clears the browser's stored token; it does not revoke the persisted bearer session. Protect the frontend origin from XSS and serve all public deployments over HTTPS.
- **SSE availability:** event fan-out is process-local; persisted records are the fallback/history. Multi-replica live updates need shared pub/sub.
- **Observability:** there is no metrics/tracing backend, structured audit trail for every admin mutation, centralized alerting, or automated backup test in this repository.
- **Rate protection:** OTP issuance and OTP attempts are bounded in application logic, but global request throttling/WAF policy should be configured at the edge for public deployment.
- **Schema enforcement:** Mongoose schemas are permissive. Validation is performed in controllers/services; new external integrations should add explicit request contracts and stronger schema validation.

## Operational invariants

1. Do not run production Mongo standalone: transaction-backed flows require a replica set.
2. Set `SEED_SAMPLE_DATA=false` in Coolify if production should not contain demo records. Disable seeding before removing samples to prevent them returning on the next startup.
3. Keep one authoritative `CLIENT_URL` per deployed environment so links resolve to the correct Client domain.
4. Review `APP_DOWNLOAD_URL` before sending app links; the default is a configurable redirect destination, not evidence that an APK was built or installed.
5. Use a single backend scheduler leader or distributed coordination before scaling the backend to multiple replicas. Atomic Mongo claims reduce duplicate work but do not replace an explicit deployment leadership policy.
6. Use the Admin needs-attention and notification workspaces to inspect failures; do not assume external message delivery from an HTTP 2xx alone.
