/**
 * Docker Helpers — integration test fixture
 *
 * Container lifecycle is centralized so long-running tests can start, inspect, and stop the same Compose stack reliably.
 */

import { execFileSync } from 'node:child_process';

export const composeArgs = [
  'compose',
  '--project-name',
  process.env.INTEGRATION_PROJECT_NAME || 'alcovia-e2e-integration',
  '-f',
  'apps/e2e/compose.integration.yaml',
];

export function runCompose(args) {
  execFileSync('docker', [...composeArgs, ...args], {
    cwd: process.cwd(),
    stdio: 'inherit',
  });
}
