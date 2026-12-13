# Alcovia onboarding & engagement engine

An early UI-first build for the Alcovia take-home. It contains separate React apps for the student/parent experience, admin console, and payment plus notification mocks, backed by an Express API and MongoDB.

## Run locally

1. Install Node.js 20+ and MongoDB Atlas (or local MongoDB).
2. Copy `.env.example` to `.env` and set `MONGODB_URI`.
3. Run `npm install`, then `npm run seed`, then `npm run dev`.
4. Open the client at `http://localhost:5173`, admin at `http://localhost:5174`, mocks at `http://localhost:5175`, and API health at `http://localhost:3000/health`.

### Staff sign-in

- Admin: use `ADMIN_USERNAME` and `ADMIN_PASSWORD` from the ignored root `.env` file. Set both before starting the API.
- CRO: choose **CRO** on the admin sign-in screen, request a code using an active CRO email, then read the six-digit OTP in the mock email inbox at `http://localhost:5175`.
- The API stores staff sessions in MongoDB and requires a matching bearer token for admin and CRO workspace endpoints. CRO accounts are seeded on API startup; active preview accounts are `neha@example.com`, `rohit@example.com`, `arjun@example.com`, and `sana@example.com`.
- CROs have access only to Overview, Students, Parents, Needs attention, and Engagement. Their API results are scoped to their assignment. The bell uses MongoDB-backed read/unread notifications and an authenticated Server-Sent Events stream; if the API is later run on multiple instances, use a shared pub/sub broker such as Redis for cross-instance push delivery.

Demo data is seeded into the separate `alcovia_takehome_demo` database. The UI is being built before the workflow engine; integrations and scheduling are added in later stages.

## Client routes and access model

The client app uses separate page URLs for its main app sections. Onboarding flows stay on their entry URL while each step changes in place.

### Public route

| URL | Screen | Access |
| --- | --- | --- |
| [`/student-onboarding/`](http://localhost:5173/student-onboarding/) | Student sign in and student setup flow | Public entry point. OTP, exam question, exam selection, interests, and completion are steps on this same URL. This is the only route available without a session. |

### Secure onboarding routes

These screens are opened from notification links and must be authorized by a short-lived, opaque onboarding token. The token must be bound server-side to the intended person and onboarding flow. Do not put names, email addresses, mobile numbers, or other user details in the URL. Invalid, used, or expired tokens should show the expired-link screen.

| Flow URL | Screens on the same URL | Access |
| --- | --- | --- |
| [`/parent-onboarding/`](http://localhost:5173/parent-onboarding/) | Parent information, student details, submitted confirmation, or expired link state | Valid onboarding token; the flow step does not change the URL |

Notification links should contain only an opaque token, for example `/onboarding/<opaque-token>/parent/`. The backend should validate the token, resolve its associated recipient and flow, then serve the corresponding client screen.

### Sign-in verification route

| URL | Screen | Access |
| --- | --- | --- |
OTP verification is the second step of [`/student-onboarding/`](http://localhost:5173/student-onboarding/), so it does not have a separate route.

### Private app routes

These routes require the matching authenticated session. The parent session is created after verified parent onboarding completes; student routes require a student session. Unauthenticated requests redirect to `/student-onboarding/`.

| URL | Screen |
| --- | --- |
| [`/`](http://localhost:5173/) | Today |
| [`/progress/`](http://localhost:5173/progress/) | Progress |
| [`/mentors/`](http://localhost:5173/mentors/) | Mentors |
| [`/account/`](http://localhost:5173/account/) | Account |
| [`/study-log/`](http://localhost:5173/study-log/) | Add a study log |
| [`/parent/`](http://localhost:5173/parent/) | Parent family dashboard |

### Implementation status

The client validates private routes against role-specific sessions. Parent and student onboarding steps remain in place on their secure entry URLs.

### Stage 5 assumptions

The admin question builder saves a MongoDB draft and publishes a versioned flow for students. The backend serves only the next reachable question and records each answer before resolving its branch; the exam question is therefore unreachable after a “No” answer. This decision stays rule-based so eligibility and question visibility are deterministic and auditable. No LLM is used to choose questions or interpret answers in v1; a later optional LLM could summarize free-text goals, while routing remains rules-driven.

### Stage 6 assumptions

After a student finishes the question flow, a daily worker checks study logs at the configured IST time (default 6:00 PM). If a log is missing, it nudges the student's registered mobile by SMS and WhatsApp; after a successful student delivery and the configured delay (default 4 hours), it follows up with the parent. Three consecutive missed log days escalate to the assigned CRO with the last activity context. Admins can configure the nudge time, parent delay, escalation threshold, and session reminder lead time, while the shared quiet-hours and channel pause controls still apply. Admins schedule class or mentor sessions in Engagement; reminders go to student and parent, the CRO gets an in-app alert, and an uncompleted session is marked missed 30 minutes after its scheduled start. A study log or manually resolved session closes the corresponding follow-up.

### Stage 4 assumptions

After the parent and student forms are submitted, the API queues the configurable `APP_DOWNLOAD_URL` to the parent's email and mobile and the student's mobile when provided. The mock app records its first launch when the student requests an OTP (`appInstalledAt`); the first successful OTP verification records `firstLoginAt` and moves the student to `Active`. App setup reminders follow the same IST window, interval, and limit as parent reminders, and stop as soon as that first login succeeds. This launch signal is the v1 install receipt; production APK distribution should send a signed install callback from the Android app.
