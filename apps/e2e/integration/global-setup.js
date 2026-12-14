/**
 * Global Setup — integration test fixture
 *
 * Prepare shared service state once before the suite to avoid repeating expensive setup in every browser scenario.
 */

import { setTimeout as delay } from 'node:timers/promises';
import { runCompose } from './docker.js';
import { apiUrl } from './urls.js';

export default async function globalSetup() {
  runCompose(['up', '-d', '--build']);
  const deadline = Date.now() + 120000;
  let lastError;
  while (Date.now() < deadline) {
    try {
      const response = await fetch(`${apiUrl}/health`);
      const health = await response.json();
      if (response.ok && health.status === 'ok' && health.database === 'connected') return;
      lastError = new Error(`Backend health check returned ${response.status}.`);
    } catch (error) {
      lastError = error;
    }
    await delay(1000);
  }
  runCompose(['logs', '--no-color', 'mongo', 'seed', 'backend']);
  throw new Error(`Isolated integration stack did not become healthy: ${lastError?.message || ''}`);
}
