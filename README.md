# Alcovia onboarding & engagement engine

An early UI-first build for the Alcovia take-home. It contains separate React apps for the student/parent experience, admin console, and payment plus notification mocks, backed by an Express API and MongoDB.

## Run locally

1. Install Node.js 20+ and MongoDB Atlas (or local MongoDB).
2. Copy `.env.example` to `.env` and set `MONGODB_URI`.
3. Run `npm install`, then `npm run seed`, then `npm run dev`.
4. Open the client at `http://localhost:5173`, admin at `http://localhost:5174`, mocks at `http://localhost:5175`, and API health at `http://localhost:3000/health`.

Demo data is seeded into the separate `alcovia_takehome_demo` database. The UI is being built before the workflow engine; integrations and scheduling are added in later stages.
