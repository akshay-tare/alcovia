# System design

This is an as-built guide to Alcovia’s application boundaries, data ownership, workflows, and operating limits. It is intended for engineers, operators, and reviewers.

> **System status:** Payments and message delivery are simulated. The backend is a single Node.js process; MongoDB is the durable store; each frontend uses its own host and proxies `/api` to the shared backend.

## Browse the design

| Document                                          | What it covers                                                                |
| ------------------------------------------------- | ----------------------------------------------------------------------------- |
| [Architecture](architecture.md)                   | Applications, service boundaries, deployment topology, and runtime event flow |
| [Workflows](workflows.md)                         | Payment, onboarding, notification, question, and engagement lifecycles        |
| [Data model](data-model.md)                       | MongoDB collections, relationships, indexes, and consistency rules            |
| [HTTP API](api.md)                                | Routes grouped by caller, authentication, and response conventions            |
| [Operations and security](operations-security.md) | Local Docker setup, configuration, secrets, health, testing, and limitations  |

For operating instructions, use the [user guide](../user-guide/README.md). For the implementation reasoning mapped to each assignment stage, see the [stage-by-stage walkthrough](../docs/assignment-implementation-walkthrough.md). For requirement-by-requirement automated coverage, see the [test matrix](../docs/requirements-test-matrix.md).

## Reading notes

- **Current limitation** means the behavior or constraint exists in the code today.
- **Scale path** means a possible future change; it is not shipped functionality.
- The Mocks app simulates payment, email, SMS, and WhatsApp providers. No live provider is called.
