# Alcovia onboarding & engagement engine

Alcovia onboarding and engagement workspace. The repository contains four separate application workspaces: the React client, React Admin console, React Mocks app, and the Express backend. The three frontends communicate with the backend over HTTP APIs; the backend owns MongoDB access.

## Run with Docker

Install and start Docker Desktop, then run this from the repository root:

```powershell
.\start.bat
```

On first run, the script creates `apps/backend/.env` from the example, starts the Docker MongoDB service, seeds the sample data according to `SEED_SAMPLE_DATA` in `compose.yaml` (enabled by default), starts all four apps, waits for the API health check, then opens Admin and Mocks in your browser. It does not prompt about seeding. Set `SEED_SAMPLE_DATA: "false"` under the `seed` service in `compose.yaml` to skip the initial seed.

MongoDB data persists in the `alcovia_mongodb_data` Docker volume. The apps are available at Client `http://localhost:5173`, Admin `http://localhost:5174`, Mocks `http://localhost:5175`, and API health `http://localhost:3000/health`. The script opens Admin and Mocks automatically. To stop the Docker apps, run `docker compose down` from the repository root; the database volume remains intact.

Docker Desktop is the only external dependency for the Docker workflow. The root `npm start` command is also available as a convenience if Node.js is installed.

## Local development (optional)

1. Install Node.js 20+ and configure MongoDB in `apps/backend/.env`.
2. Run `npm install`.
3. Run `npm run dev`; use `npm run seed` when you want to load sample records.

The client runs at `http://localhost:5173`, Admin at `http://localhost:5174`, Mocks at `http://localhost:5175`, and backend health is at `http://localhost:3000/health`.

## Repository structure

- `apps/client` — student and parent React experiences; its existing page URLs and in-flow onboarding steps are preserved.
- `apps/admin` — Admin and CRO React console, with app shell, page modules, shared components, and staff session services.
- `apps/mocks` — payment and notification receiver React app, with channel constants and mock API services.
- `apps/backend` — Express API, Mongoose database configuration and domain schemas, API route modules, workflow services, and reminder jobs.
- `apps/backend/src/controllers`, `models`, and `routes` — shared backend layers organized into feature subfolders. Longer running work lives under `services/` and `jobs/`; the API entry point composes the feature routers.
- Root `package.json` and `package-lock.json` — workspace and local development/build orchestration only.

Each app has its own package manifest. Frontends call the backend through their local Vite `/api` proxy during development and through the Nginx `/api` proxy in Docker. Run `npm run format` to format all app code or `npm run format:check` to verify formatting.

## Staff sign-in

- Admin: use `ADMIN_USERNAME` and `ADMIN_PASSWORD` from the ignored `apps/backend/.env` file before starting the backend.
- CRO: choose **CRO** on the admin sign-in screen, request a code using an active CRO email, then read the six-digit OTP in the mock email inbox at `http://localhost:5175`.
- The API stores staff sessions in MongoDB and requires a matching bearer token for admin and CRO workspace endpoints. CRO accounts are seeded on API startup; active preview accounts are `neha@example.com`, `rohit@example.com`, `arjun@example.com`, and `sana@example.com`.
- CROs have access only to Overview, Students, Parents, Needs attention, and Engagement. Their API results are scoped to their assignment. The bell uses MongoDB-backed read/unread notifications and an authenticated Server-Sent Events stream; if the API is later run on multiple instances, use a shared pub/sub broker such as Redis for cross-instance push delivery.

Demo data is seeded into the `alcovia_takehome_demo` database without deleting workflow records. The backend implements onboarding, payments mock, staff authentication, notification queueing, question flows, and engagement reminders.

## Client routes and access model

The client app uses separate page URLs for its main app sections. Onboarding flows stay on their entry URL while each step changes in place.

### Public route

The Client is one React application with a single `index.html` entry point. React Router handles
direct URLs and in-app navigation; the web server falls back to that entry point for application
routes. Onboarding steps remain on their flow URL, while authenticated student and parent screens
have their own URLs.

| URL                                                                 | Screen                                 | Access                                                                                                                                                            |
| ------------------------------------------------------------------- | -------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [`/student-onboarding/`](http://localhost:5173/student-onboarding/) | Student sign in and student setup flow | Public entry point. OTP, exam question, exam selection, interests, and completion are steps on this same URL. This is the only route available without a session. |

### Secure onboarding routes

These screens are opened from notification links and must be authorized by a short-lived, opaque onboarding token. The token must be bound server-side to the intended person and onboarding flow. Do not put names, email addresses, mobile numbers, or other user details in the URL. Invalid, used, or expired tokens should show the expired-link screen.

| Flow URL                                                          | Screens on the same URL                                                            | Access                                                        |
| ----------------------------------------------------------------- | ---------------------------------------------------------------------------------- | ------------------------------------------------------------- |
| [`/parent-onboarding/`](http://localhost:5173/parent-onboarding/) | Parent information, student details, submitted confirmation, or expired link state | Valid onboarding token; the flow step does not change the URL |

Notification links should contain only an opaque token, for example `/parent-onboarding/?token=<opaque-token>`. The backend should validate the token, resolve its associated recipient and flow, then serve the corresponding client screen.

### Sign-in verification route

| URL                                                                                                                                               | Screen | Access |
| ------------------------------------------------------------------------------------------------------------------------------------------------- | ------ | ------ |
| OTP verification is the second step of [`/student-onboarding/`](http://localhost:5173/student-onboarding/), so it does not have a separate route. |

### Private app routes

These routes require the matching authenticated session. The parent session is created after verified parent onboarding completes; student routes require a student session. Unauthenticated requests redirect to `/student-onboarding/`.

| URL                                               | Screen                  |
| ------------------------------------------------- | ----------------------- |
| [`/`](http://localhost:5173/)                     | Today                   |
| [`/progress/`](http://localhost:5173/progress/)   | Progress                |
| [`/mentors/`](http://localhost:5173/mentors/)     | Mentors                 |
| [`/account/`](http://localhost:5173/account/)     | Account                 |
| [`/study-log/`](http://localhost:5173/study-log/) | Add a study log         |
| [`/parent/`](http://localhost:5173/parent/)       | Parent family dashboard |

### Implementation status

The client validates private routes against role-specific sessions. Parent and student onboarding steps remain in place on their secure entry URLs.

### Stage 5 assumptions

The admin question builder saves a MongoDB draft and publishes a versioned flow for students. The backend serves only the next reachable question and records each answer before resolving its branch; the exam question is therefore unreachable after a “No” answer. This decision stays rule-based so eligibility and question visibility are deterministic and auditable. No LLM is used to choose questions or interpret answers in v1; a later optional LLM could summarize free-text goals, while routing remains rules-driven.

### Stage 6 assumptions

After a student finishes the question flow, a daily worker checks study logs at the configured IST time (default 6:00 PM). If a log is missing, it nudges the student's registered mobile by SMS and WhatsApp; after a successful student delivery and the configured delay (default 4 hours), it follows up with the parent. Three consecutive missed log days escalate to the assigned CRO with the last activity context. Admins can configure the nudge time, parent delay, escalation threshold, and session reminder lead time, while the shared quiet-hours and channel pause controls still apply. Admins schedule class or mentor sessions in Engagement; reminders go to student and parent, the CRO gets an in-app alert, and an uncompleted session is marked missed 30 minutes after its scheduled start. A study log or manually resolved session closes the corresponding follow-up.

### Stage 4 assumptions

After the parent and student forms are submitted, the API queues the configurable `APP_DOWNLOAD_URL` to the parent's email and mobile and the student's mobile when provided. The mock app records its first launch when the student requests an OTP (`appInstalledAt`); the first successful OTP verification records `firstLoginAt` and moves the student to `Active`. App setup reminders follow the same IST window, interval, and limit as parent reminders, and stop as soon as that first login succeeds. This launch signal is the v1 install receipt; production APK distribution should send a signed install callback from the Android app.
