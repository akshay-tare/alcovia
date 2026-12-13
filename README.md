# Alcovia onboarding engine

## Run

Install and start Docker Desktop, then run `.\start.bat` from the repository root. The script starts MongoDB and all four apps, seeds sample data according to `SEED_SAMPLE_DATA` in `compose.yaml` (enabled by default), and opens Admin and Mocks. Edit `apps/backend/.env` to set local Admin credentials. Stop with `docker compose down`.

- Client: http://localhost:5173
- Admin: http://localhost:5174
- Mocks: http://localhost:5175
- API health: http://localhost:3000/health

## Assumptions

Payment, email, SMS, and WhatsApp providers are simulated; the Mocks app shows queued deliveries, retries, and fallbacks. Parent onboarding links are opaque, single-use, and expire. Reminder intervals, quiet hours (8 AM–8 PM IST), and escalation limits are configurable; the Admin simulator fast-forwards time. The v1 app-install signal is the student’s first OTP request, and first successful login completes activation. Question branching stays deterministic and rule-based; no LLM selects onboarding questions. Engagement checks study logs daily, nudges the student then parent, and escalates repeated inactivity to the assigned CRO. Mentor-session reminders and follow-ups are also supported.
