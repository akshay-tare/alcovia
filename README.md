# Alcovia onboarding engine

For step-by-step Admin, CRO, parent, student, and mock-app instructions, see the [comprehensive user guide](user-guide/README.md). For architecture, workflows, data model, API routes, and operating/security notes, see [system design](system-design/README.md).

## Run

Install and start Docker Desktop, then run `docker compose up -d --build` from the repository root. Compose starts MongoDB, seeds the required app data, optionally seeds demo records, then starts the backend and all three React apps. Required app data (message templates, the default question flow, and automation settings) is independent from removable sample data. Sample seeding is controlled by `SEED_SAMPLE_DATA` in `compose.yaml` and defaults to `false`; set it to `true` in a root `.env` file when you want demo records locally. Docker is the only runtime dependency; no Node.js installation or launcher script is needed. Open Admin and Mocks at the URLs below. Stop the apps with `docker compose down`.

Set `ADMIN_USERNAME` and `ADMIN_PASSWORD` in a root `.env` file to override the local Admin login defaults (`admin` / `alcovia-admin-local`).

### Seed data

The backend has separate commands for required app data and optional demo records. From the repository root, use Docker Compose. To include demo records during startup, set `SEED_SAMPLE_DATA=true` in the root `.env` file.

- Seed required templates, questions, and configuration: `docker compose run --rm seed npm run seed:system`
- Add demo parents, students, CROs, payments, notifications, engagement records, and mock inbox messages: `docker compose run --rm seed npm run seed:sample`
- Remove only tagged demo records: `docker compose run --rm seed npm run seed:sample:remove`

Sample records carry a `seedType: sample` marker. The removal command deletes only those marked records plus the fixed IDs from the original demo seed. It leaves templates, questions, app configuration, and ordinary untagged records intact. Re-run `seed:sample` to restore the demo data after removal.

### Deployed apps

- Client: [alcovia-app.passifle.com](https://alcovia-app.passifle.com/)
- Admin: [alcovia-admin.passifle.com](https://alcovia-admin.passifle.com/)
- Mocks: [alcovia-mock.passifle.com](https://alcovia-mock.passifle.com/)

### Local Docker URLs

- Client: http://localhost:5173
- Admin: http://localhost:5174
- Mocks: http://localhost:5175
- API health: http://localhost:3000/health

## Assumptions

Payment, email, SMS, and WhatsApp providers are simulated; the Mocks app shows queued deliveries, retries, and fallbacks. Parent onboarding links are opaque, single-use, and expire. Reminder intervals, quiet hours (8 AM–8 PM IST), and escalation limits are configurable; the Admin simulator fast-forwards time. The v1 app-install signal is the student’s first OTP request, and first successful login completes activation. Question branching stays deterministic and rule-based; no LLM selects onboarding questions. Engagement checks study logs daily, nudges the student then parent, and escalates repeated inactivity to the assigned CRO. Mentor-session reminders and follow-ups are also supported.
