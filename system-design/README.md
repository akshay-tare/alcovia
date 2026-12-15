# Alcovia system design

A guide to how the apps work together, where data lives, and what happens from payment to learning. Start with the overview if you are new to the project.

## The system in one picture

```mermaid
flowchart LR
  C[Client app] --> A[Backend API]
  U[Admin app] --> A
  M[Mocks app] --> A
  A --> D[(MongoDB)]
  A --> W[Background jobs]
  W --> D
  classDef app fill:#e0f2fe,stroke:#0369a1,color:#0c4a6e
  classDef service fill:#dcfce7,stroke:#15803d,color:#14532d
  classDef data fill:#fef3c7,stroke:#b45309,color:#78350f
  class C,U,M app
  class A,W service
  class D data
```

The backend runs the API and background jobs in one process. The apps use the API to read and update data. Payments and messages are simulated by the Mocks app.

## Reading path

| Step | Document                                          | Start here when you want to…                           |
| ---- | ------------------------------------------------- | ------------------------------------------------------ |
| 1    | [Architecture](architecture.md)                   | Understand the apps, backend and deployment.           |
| 2    | [Workflows](workflows.md)                         | Follow payment, onboarding, reminders and engagement.  |
| 3    | [Data model](data-model.md)                       | Find collections, relationships and consistency rules. |
| 4    | [API reference](api.md)                           | Find an endpoint and its access requirements.          |
| 5    | [Operations and security](operations-security.md) | Run, inspect and secure the system.                    |
| 6    | [Architecture decisions and Q&A](architecture-decisions-qna.md) | Understand design choices, trade-offs and future options. |

## Other guides

- [User guide](../user-guide/README.md) — operate the apps and complete user journeys.
- [Assignment walkthrough](../docs/assignment-implementation-walkthrough.md) — see how the six stages were implemented.
- [Requirements and test coverage](../docs/requirements-test-matrix.md) — find the checks for each requirement.
- [Project README](../README.md) — start the local stack and open the apps.

## Terms used in these docs

| Term        | Meaning                                                        |
| ----------- | -------------------------------------------------------------- |
| CRO         | Customer Relations Officer; staff member assigned to families. |
| OTP         | One-time code used to verify a phone or email.                 |
| Queue       | Saved messages waiting for the backend to process them.        |
| Replica set | MongoDB configuration required for the transactions used here. |
| SSE         | Server-Sent Events; a live connection for staff notifications. |

> The current system uses mock payment and message delivery. Live provider integrations and multi-instance job coordination are future work.
