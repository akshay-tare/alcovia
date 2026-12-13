# Alcovia onboarding engine

## Run

Install and start Docker Desktop, then run `docker compose up -d --build` from the repository root. Compose starts MongoDB, seeds sample data on first setup (enabled by the `SEED_SAMPLE_DATA` flag in `compose.yaml`), then starts the backend and all three React apps. Docker is the only runtime dependency; no Node.js installation or launcher script is needed. Open Admin and Mocks at the URLs below. Stop the apps with `docker compose down`.

Set `ADMIN_USERNAME` and `ADMIN_PASSWORD` in a root `.env` file to override the local Admin login defaults (`admin` / `alcovia-admin-local`).

- Client: http://localhost:5173
- Admin: http://localhost:5174
- Mocks: http://localhost:5175
- API health: http://localhost:3000/health

## Assumptions

Payment, email, SMS, and WhatsApp providers are simulated; the Mocks app shows queued deliveries, retries, and fallbacks. Parent onboarding links are opaque, single-use, and expire. Reminder intervals, quiet hours (8 AM–8 PM IST), and escalation limits are configurable; the Admin simulator fast-forwards time. The v1 app-install signal is the student’s first OTP request, and first successful login completes activation. Question branching stays deterministic and rule-based; no LLM selects onboarding questions. Engagement checks study logs daily, nudges the student then parent, and escalates repeated inactivity to the assigned CRO. Mentor-session reminders and follow-ups are also supported.
