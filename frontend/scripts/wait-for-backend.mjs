import path from 'node:path';
import { loadEnv } from 'vite';
import { fileURLToPath } from 'node:url';

const frontendRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const backendRoot = path.resolve(frontendRoot, '..', 'backend');
const backendEnv = loadEnv('development', backendRoot, '');
const port = process.env.PORT || backendEnv.PORT || '3001';
const readyUrl = `http://localhost:${port}/api/auth/me`;
const timeoutMs = 120_000;
const pollIntervalMs = 500;
const delay = (milliseconds) =>
  new Promise((resolve) => setTimeout(resolve, milliseconds));

const startedAt = Date.now();
let lastError = 'no response';

while (Date.now() - startedAt < timeoutMs) {
  try {
    const response = await fetch(readyUrl, {
      signal: AbortSignal.timeout(1500),
    });
    await response.body?.cancel();
    if (response.status < 500) {
      console.log(`Backend is ready at http://localhost:${port}.`);
      process.exit(0);
    }
    lastError = `HTTP ${response.status}`;
  } catch (error) {
    lastError = error instanceof Error ? error.message : String(error);
  }
  await delay(pollIntervalMs);
}

console.error(
  `Backend did not become ready at ${readyUrl} within ${timeoutMs / 1000}s. Last check: ${lastError}`,
);
process.exitCode = 1;
