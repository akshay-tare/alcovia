/**
 * Global Teardown — integration test fixture
 *
 * Release resources created by global setup so repeated runs do not accumulate test containers or state.
 */

import { runCompose } from './docker.js';

export default function globalTeardown() {
  runCompose(['down', '--volumes', '--remove-orphans']);
}
