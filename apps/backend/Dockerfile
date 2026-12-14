# Dockerfile — container build.
# This file defines the runtime boundary for the service so its dependencies and startup behavior stay reproducible.

FROM node:22-alpine

WORKDIR /workspace
COPY package.json package-lock.json ./
COPY apps/backend/package.json ./apps/backend/package.json
RUN npm ci --omit=dev --workspace @alcovia/backend --include-workspace-root=false
COPY apps/backend ./apps/backend

WORKDIR /workspace/apps/backend
EXPOSE 3000
CMD ["npm", "start"]
