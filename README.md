<div align="center">
  <img src="apps/admin/public/alcovia-horizontal.svg" alt="Alcovia" width="250" />

  <h1>Alcovia onboarding engine</h1>
  <p>One workspace for onboarding, family engagement, and operational follow-up.</p>
  <p>Maintained by <a href="mailto:akshaytare92@gmail.com">Akshay Tare</a>.</p>

  <p>
    <a href="user-guide/README.md">User guide</a> ·
    <a href="system-design/README.md">System design</a> ·
    <a href="docs/assignment-implementation-walkthrough.md">Assignment walkthrough</a> ·
    <a href="docs/requirements-test-matrix.md">Requirements and test coverage</a>
  </p>
</div>

---

## Run locally

Docker is the only runtime dependency. Start Docker Desktop, then run this from the repository root:

```sh
docker compose up -d --build
```

Compose starts MongoDB, seeds required application configuration, optionally seeds demo records, and runs the backend and three React apps. Stop the stack with `docker compose down`.

> [!TIP]
> Sample data is off by default. Set `SEED_SAMPLE_DATA=true` in a root `.env` file when you want demo records. The required templates, question flow, and automation settings are seeded separately and remain when sample data is removed.

## Open an app

| App        | Local URL                                             | Deployed URL                                                      |
| ---------- | ----------------------------------------------------- | ----------------------------------------------------------------- |
| Client     | [localhost:5173](http://localhost:5173)               | [alcovia-app.passifle.com](https://alcovia-app.passifle.com/)     |
| Admin      | [localhost:5174](http://localhost:5174)               | [alcovia-admin.passifle.com](https://alcovia-admin.passifle.com/) |
| Mocks      | [localhost:5175](http://localhost:5175)               | [alcovia-mock.passifle.com](https://alcovia-mock.passifle.com/)   |
| API health | [localhost:3000/health](http://localhost:3000/health) | —                                                                 |

Local Admin credentials default to `admin` / `alcovia-admin-local`. Override them with `ADMIN_USERNAME` and `ADMIN_PASSWORD` in the root `.env` file.

## Manage data

Run the seed commands through the Compose seed service:

```sh
# Required templates, questions, and configuration
docker compose run --rm seed npm run seed:system

# Optional demo families, payments, notifications, and activity
docker compose run --rm seed npm run seed:sample

# Remove only demo/sample records
docker compose run --rm seed npm run seed:sample:remove
```

Sample records carry a `seedType: sample` marker. Removal preserves system configuration and ordinary untagged records. Run `seed:sample` again to restore the demo data.

## Project notes

- Payments and email, SMS, and WhatsApp delivery are simulated in the Mocks app.
- Parent onboarding links are opaque, private, recipient-bound, and expirable; the linked mobile must verify by OTP.
- Initial onboarding messages send immediately. Follow-up reminders observe configurable quiet hours (default 8 AM–8 PM IST), intervals, and escalation limits.
- The Admin Simulator can advance workflow time to exercise reminder and escalation scenarios without waiting.
- Question branching is deterministic and rule-based; an LLM does not select onboarding questions.
- Daily engagement checks study logs, nudges the student then parent, and escalates repeated inactivity to the assigned CRO. Mentor-session reminders and follow-ups are also persisted.

For setup details, roles, workflows, and troubleshooting, start with the [Alcovia user guide](user-guide/README.md). Engineers can browse the [system design documents](system-design/README.md).
