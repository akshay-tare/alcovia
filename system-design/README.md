# Alcovia system design

This directory documents the system as it is implemented in this repository. It is intended for engineers, operators, and reviewers who need to understand the boundaries, data ownership, request paths, workflow guarantees, and current operating limits.

## Documents

- [Architecture](architecture.md) - application boundaries, deployment topology, backend responsibilities, and runtime event flow.
- [Workflows](workflows.md) - payment/trial, parent and student onboarding, notification delivery, questions, and engagement lifecycles.
- [Data model](data-model.md) - MongoDB collections, relationships, indexes, and transaction/idempotency rules.
- [API reference](api.md) - HTTP routes grouped by audience and required authentication.
- [Operations and security](operations-security.md) - local Docker, configuration, health checks, secrets, testing, and current limitations.

For step-by-step operational instructions, see the [Alcovia user guide](../user-guide/README.md). The [assignment coverage matrix](../docs/requirements-test-matrix.md) records automated test coverage for the take-home requirements.

## Design status

This is an as-built design, not a proposal. Payment, SMS, WhatsApp, and email delivery are simulated. The backend is a single Node.js process that serves the API and runs the notification and reminder workers. MongoDB is the durable store. The deployed frontends use same-origin `/api` proxying through their Nginx containers.

Sections labelled **Current limitation** describe behavior that is present today. Sections labelled **Scale path** describe a future evolution and must not be read as shipped functionality.
