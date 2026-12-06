import 'dotenv/config';
import { spawn } from 'node:child_process';
import { request as requestHttp } from 'node:http';
import { request as requestHttps } from 'node:https';
import { setTimeout as delay } from 'node:timers/promises';

const port = process.env.API_PORT || process.env.PORT || '3001';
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

function getLocalHealth(url) {
  const request = url.protocol === 'https:' ? requestHttps : requestHttp;
  return new Promise((resolve, reject) => {
    const healthRequest = request(url, (response) => {
      let body = '';
      response.setEncoding('utf8');
      response.on('data', (chunk) => { body += chunk; });
      response.on('end', () => {
        try {
          resolve({
            status: response.statusCode,
            health: JSON.parse(body),
            retryAfter: response.headers['ratelimit-reset'],
          });
        } catch (error) {
          reject(error);
        }
      });
    });
    healthRequest.setTimeout(30_000, () => healthRequest.destroy(new Error('Health check timed out.')));
    healthRequest.on('error', reject);
    healthRequest.end();
  });
}

process.on('SIGINT', () => stop(0));
process.on('SIGTERM', () => stop(0));

try {
  const api = process.env.API_PROXY_TARGET ? null : start('API', ['server/index.js']);
  const healthUrl = new URL('/api/health', `${apiOrigin}/`);
  const deadline = Date.now() + 120_000;
  let lastStatus = 'no response';
  let retryDelay = 2_000;

  while (Date.now() < deadline) {
    if (stopping || (api && api.exitCode !== null)) {
      throw new Error('The local API process stopped before becoming ready.');
    }

    try {
      const localHost = ['localhost', '127.0.0.1', '::1'].includes(healthUrl.hostname);
      let status;
      let health;
      let retryAfter;
      if (localHost) {
        ({ status, health, retryAfter } = await getLocalHealth(healthUrl));
      } else {
        const response = await fetch(healthUrl, { signal: AbortSignal.timeout(30_000) });
        status = response.status;
        health = await response.json();
        retryAfter = response.headers.get('ratelimit-reset');
      }
      if (status >= 200 && status < 300 && health.status === 'ok' && health.database === 'connected') {
        lastStatus = '';
        break;
      }
      lastStatus = `HTTP ${status}: ${health.status || 'not ready'}`;
      const resetSeconds = Number(retryAfter);
      retryDelay = status === 429 && Number.isFinite(resetSeconds)
        ? Math.min(Math.max(resetSeconds, 1), 60) * 1_000
        : 2_000;
    } catch (error) {
      lastStatus = error.message;
      retryDelay = 2_000;
    }

    await delay(retryDelay);
  }

  if (lastStatus) throw new Error(`Backend did not become ready (${lastStatus}).`);
  console.log('Backend and database are connected. Starting Vite.');
  start('Vite', ['node_modules/vite/bin/vite.js']);
} catch (error) {
  console.error(error.message);
  stop(1);
}
