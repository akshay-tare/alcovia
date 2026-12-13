# Alcovia onboarding & engagement engine

An early UI-first build for the Alcovia take-home. It contains separate React apps for the student/parent experience, admin console, and payment plus notification mocks, backed by an Express API and MongoDB.

## Run locally

1. Install Node.js 20+ and MongoDB Atlas (or local MongoDB).
2. Copy `.env.example` to `.env` and set `MONGODB_URI`.
3. Run `npm install`, then `npm run seed`, then `npm run dev`.
4. Open the client at `http://localhost:5173`, admin at `http://localhost:5174`, mocks at `http://localhost:5175`, and API health at `http://localhost:3000/health`.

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

These routes require an authenticated student session. Unauthenticated requests should redirect to `/student-onboarding/`.

| URL | Screen |
| --- | --- |
| [`/`](http://localhost:5173/) | Today |
| [`/progress/`](http://localhost:5173/progress/) | Progress |
| [`/mentors/`](http://localhost:5173/mentors/) | Mentors |
| [`/account/`](http://localhost:5173/account/) | Account |
| [`/study-log/`](http://localhost:5173/study-log/) | Add a study log |

### Implementation status

The app section URLs and in-place onboarding steps are present in the client UI. Session checks, signed-link creation and validation, token expiry and single-use enforcement, and redirect rules are backend integration work; the current UI build does not yet enforce those access rules.
