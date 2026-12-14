/**
 * Env — backend configuration module.
 *
 * Centralizing environment and connection setup keeps runtime assumptions consistent across startup, jobs, and tests.
 */

import dotenv from 'dotenv';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
const backendRoot = resolve(dirname(fileURLToPath(import.meta.url)), '../../');
export function loadEnvironment() {
  dotenv.config({
    path: resolve(backendRoot, '.env'),
  });
}
