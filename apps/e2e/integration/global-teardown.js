import { runCompose } from './docker.js';

export default function globalTeardown() {
  runCompose(['down', '--volumes', '--remove-orphans']);
}
