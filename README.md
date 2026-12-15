<div align="center">
  <img src="apps/admin/public/alcovia-horizontal.svg" alt="Alcovia" width="250" />

  <h1>Alcovia onboarding engine</h1>
  <p>One workspace for onboarding, family engagement, and operational follow-up.</p>
  <p>Maintained by <a href="mailto:akshaytare92@gmail.com" target="_blank" rel="noopener noreferrer">Akshay Tare</a>.</p>

  <p>
    <a href="user-guide/README.md">User guide</a> ·
    <a href="system-design/README.md">System design</a> ·
    <a href="docs/assignment-implementation-walkthrough.md">Assignment walkthrough</a> ·
    <a href="docs/requirements-test-matrix.md">Requirements and test coverage</a>
  </p>
</div>

---

## Run locally

<a href="https://www.docker.com/" target="_blank" rel="noopener noreferrer">Docker</a> is the only runtime dependency. Start <a href="https://www.docker.com/products/docker-desktop/" target="_blank" rel="noopener noreferrer">Docker Desktop</a>, then run this from the repository root:

```sh
docker compose up -d --build
```

Compose starts MongoDB, seeds required application configuration, optionally seeds demo records, and runs the backend and three React apps. Stop the stack with `docker compose down`.

> [!TIP]
> Sample data is on by default in local and production Compose deployments. Set `SEED_SAMPLE_DATA=false` in the root `.env` or Coolify environment variables to skip it. Required templates, questions, and automation settings are seeded separately and remain when samples are removed.

## Open an app

| App        | Local URL                                                                                                  | Deployed URL                                                                                                           |
| ---------- | ---------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| Client     | <a href="http://localhost:5173" target="_blank" rel="noopener noreferrer">localhost:5173</a>               | <a href="https://alcovia-app.passifle.com/" target="_blank" rel="noopener noreferrer">alcovia-app.passifle.com</a>     |
| Admin      | <a href="http://localhost:5174" target="_blank" rel="noopener noreferrer">localhost:5174</a>               | <a href="https://alcovia-admin.passifle.com/" target="_blank" rel="noopener noreferrer">alcovia-admin.passifle.com</a> |
| Mocks      | <a href="http://localhost:5175" target="_blank" rel="noopener noreferrer">localhost:5175</a>               | <a href="https://alcovia-mock.passifle.com/" target="_blank" rel="noopener noreferrer">alcovia-mock.passifle.com</a>   |
| API health | <a href="http://localhost:3000/health" target="_blank" rel="noopener noreferrer">localhost:3000/health</a> | —                                                                                                                      |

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

Sample records carry a `seedType: sample` marker. Removal preserves system configuration, but also deletes related records created through workflows for sample students (such as their sessions, messages and study logs). Review the data before removing it. Run `seed:sample` again to restore the demo data.

The sample dataset includes 25 single-student families, different onboarding stages, CRO assignments, two weeks of study logs, sessions, payment states, notification history, inboxes, and attention items. Dates are generated relative to the seed time. To replace an older sample dataset or refresh the two-week window, run the removal command before seeding again.

Sample records are upserted on each startup when enabled, so edits to seeded fields can be overwritten. Set `SEED_SAMPLE_DATA=false` before removing samples if they should stay removed. Required system data is still seeded.

For deployment settings and recovery guidance, see [Operations and security](system-design/operations-security.md).

## Project notes

- Payments and email, SMS, and WhatsApp delivery are simulated in the Mocks app.
- Parent onboarding links are opaque, private, recipient-bound, and expirable; the linked mobile must verify by OTP.
- Initial onboarding messages are queued without waiting for quiet hours. Paused channels still hold delivery. Follow-up reminders use the allowed send window (default 8 AM–8 PM IST), intervals, and escalation limits.
- The Admin Simulator can advance workflow time to exercise reminder and escalation scenarios without waiting.
- Question branching is deterministic and rule-based; an LLM does not select onboarding questions.
- Daily engagement checks study logs, nudges the student then parent, and escalates repeated inactivity to the assigned CRO. Mentor-session reminders and follow-ups are also persisted.

For setup details, roles, workflows, and troubleshooting, start with the [Alcovia user guide](user-guide/README.md). Engineers can browse the [system design documents](system-design/README.md).
