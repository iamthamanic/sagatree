// Smoke test for the `@hono/node-server` override (see README "Abhängigkeits-Overrides"):
// starts the real `zen proxy` (which serves through @hono/node-server `serve()`) on a
// throwaway SQLite file and requires a structurally valid JSON schema from /api/schema.
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import net from 'node:net';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const work = path.join(here, 'work');
fs.mkdirSync(work, { recursive: true });
const dbFile = path.join(work, 'proxy-smoke.sqlite');
const bin = path.join(here, 'node_modules/.bin/zen');

const MAX_ATTEMPTS = 3;

// Ask the OS for a currently-free ephemeral port. Because the listener is closed before
// the child binds, there is a small window where another process could claim it; a bind
// race is therefore treated as retryable below rather than a hard GATE-01 failure.
function reserveEphemeralPort() {
  return new Promise((resolve, reject) => {
    const server = net.createServer();
    server.once('error', reject);
    server.listen(0, '127.0.0.1', () => {
      const { port } = server.address();
      server.close(() => resolve(port));
    });
  });
}

// A child that dies while binding the socket (another process grabbed the port in the
// reserve→spawn window) is a flaky race, not evidence about the override — retry it.
function isBindRace(log) {
  return /EADDRINUSE|address already in use|EADDRNOTAVAIL|listen EACCES/i.test(log);
}

// Single attempt on a concrete port. Resolves to {ok,body} on success or
// {ok:false, bindRace, message} so the caller can retry a port race but fail closed otherwise.
async function runOnce(port) {
  fs.rmSync(dbFile, { force: true });
  const child = spawn(
    bin,
    ['proxy', '--schema', 'zenstack/schema.zmodel', '-o', 'zenstack', '-p', String(port), '-d', 'file:' + dbFile],
    { cwd: here, env: { ...process.env, DO_NOT_TRACK: '1' }, stdio: ['ignore', 'pipe', 'pipe'] },
  );
  let log = '';
  child.stdout.on('data', (d) => {
    log += d;
  });
  child.stderr.on('data', (d) => {
    log += d;
  });
  // Resolve on 'close' (not 'exit'): 'close' fires only after the child's stdout/stderr have
  // been fully drained, so isBindRace(log) below sees the complete EADDRINUSE/EADDRNOTAVAIL
  // text and the FAIL message carries the real error instead of a log captured mid-flush.
  const exited = new Promise((resolve) => child.once('close', (code) => resolve(code)));
  const stop = async () => {
    child.kill('SIGTERM');
    await exited;
  };

  const deadline = Date.now() + 60_000;
  let body;
  while (Date.now() < deadline) {
    const code = await Promise.race([exited, new Promise((r) => setTimeout(() => r(undefined), 500))]);
    if (code !== undefined) {
      return { ok: false, bindRace: isBindRace(log), message: 'zen proxy exited early with code ' + code + '\n' + log };
    }
    try {
      const res = await fetch('http://127.0.0.1:' + port + '/api/schema', {
        signal: AbortSignal.timeout(Math.max(1, Math.min(5_000, deadline - Date.now()))),
      });
      if (res.status !== 200) {
        await stop();
        return { ok: false, bindRace: false, message: '/api/schema returned HTTP ' + res.status + '\n' + log };
      }
      body = await res.json();
      break;
    } catch (error) {
      // Retry until the overall 60s deadline: TypeError = connection refused while the proxy
      // is still starting, TimeoutError = a cold first request still initialising. A hang that
      // outlasts the deadline ends below as 'no HTTP answer within 60s'.
      if (!(error instanceof TypeError) && error?.name !== 'TimeoutError') {
        await stop();
        return { ok: false, bindRace: false, message: String(error) + '\n' + log };
      }
    }
  }
  await stop();
  if (!body) {
    return { ok: false, bindRace: false, message: 'no HTTP answer within 60s\n' + log };
  }
  return { ok: true, body };
}

let result;
for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
  const port = await reserveEphemeralPort();
  result = await runOnce(port);
  if (result.ok) break;
  if (result.bindRace && attempt < MAX_ATTEMPTS) {
    console.warn(
      'proxy-smoke: port ' + port + ' lost to a bind race, retrying on a fresh port (attempt ' + (attempt + 1) + '/' + MAX_ATTEMPTS + ')',
    );
    continue;
  }
  console.error('proxy-smoke FAIL: ' + result.message);
  process.exit(1);
}

const body = result.body;
// Structural check: the override only counts as proven when /api/schema returns the real
// ZenStack schema (a non-empty `models` map). A substring match would let an error payload
// such as {"error":"models not loaded"} pass and report a false green.
const models = body && typeof body === 'object' && !Array.isArray(body) ? body.models : undefined;
const describesModels =
  models !== null && typeof models === 'object' && !Array.isArray(models) && Object.keys(models).length > 0;
if (!describesModels) {
  console.error('proxy-smoke FAIL: /api/schema answer does not describe any models\n' + JSON.stringify(body).slice(0, 500));
  process.exit(1);
}

fs.rmSync(dbFile, { force: true });
console.log(
  'proxy-smoke PASS: zen proxy served /api/schema (' +
    Object.keys(models).length +
    ' models) via @hono/node-server',
);
