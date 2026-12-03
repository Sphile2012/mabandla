import 'dotenv/config';
import { spawn } from 'node:child_process';
import { setTimeout as delay } from 'node:timers/promises';

const port = process.env.PORT || '3001';
const apiOrigin = (process.env.API_PROXY_TARGET || `http://127.0.0.1:${port}`).replace(/\/+$/, '');
const children = [];
let stopping = false;

function stop(code) {
  if (stopping) return;
  stopping = true;
  process.exitCode = code;
  for (const child of children) {
    if (child.exitCode === null && child.signalCode === null) child.kill();
  }
}

function start(name, args) {
  const child = spawn(process.execPath, args, { stdio: 'inherit' });
  children.push(child);
  child.once('error', (error) => {
    console.error(`${name} could not start: ${error.message}`);
    stop(1);
  });
  child.once('exit', (code, signal) => {
    if (stopping) return;
    console.error(`${name} stopped${signal ? ` (${signal})` : ` with code ${code}`}.`);
    stop(code || 1);
  });
  return child;
}

process.on('SIGINT', () => stop(0));
process.on('SIGTERM', () => stop(0));

try {
  const api = process.env.API_PROXY_TARGET ? null : start('API', ['server/index.js']);
  const healthUrl = new URL('/api/health', `${apiOrigin}/`);
  const deadline = Date.now() + 60_000;
  let lastStatus = 'no response';

  while (Date.now() < deadline) {
    if (stopping || (api && api.exitCode !== null)) {
      throw new Error('The local API process stopped before becoming ready.');
    }

    try {
      const response = await fetch(healthUrl, { signal: AbortSignal.timeout(5000) });
      const health = await response.json();
      if (response.ok && health.status === 'ok' && health.database === 'connected') {
        lastStatus = '';
        break;
      }
      lastStatus = `HTTP ${response.status}: ${health.status || 'not ready'}`;
    } catch (error) {
      lastStatus = error.message;
    }

    await delay(500);
  }

  if (lastStatus) throw new Error(`Backend did not become ready (${lastStatus}).`);
  console.log('Backend and database are connected. Starting Vite.');
  start('Vite', ['node_modules/vite/bin/vite.js']);
} catch (error) {
  console.error(error.message);
  stop(1);
}
