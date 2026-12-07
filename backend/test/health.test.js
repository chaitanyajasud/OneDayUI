import assert from 'node:assert/strict';
import { once } from 'node:events';
import { readdir, readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import app from '../src/app.js';

test('health endpoint returns the standard success envelope', async (context) => {
  const server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  context.after(() => new Promise((resolve, reject) => {
    server.closeAllConnections();
    server.close((error) => error ? reject(error) : resolve());
  }));

  const address = server.address();
  const response = await fetch(`http://127.0.0.1:${address.port}/api/health`);
  const payload = await response.json();

  assert.equal(response.status, 200);
  assert.deepEqual(payload, {
    success: true,
    message: 'API is healthy',
    data: { status: 'ok', database: 'not_checked' },
  });
});

test('unknown API routes return a consistent 404 response', async (context) => {
  const server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  context.after(() => new Promise((resolve, reject) => {
    server.closeAllConnections();
    server.close((error) => error ? reject(error) : resolve());
  }));

  const address = server.address();
  const response = await fetch(`http://127.0.0.1:${address.port}/api/missing`);
  const payload = await response.json();

  assert.equal(response.status, 404);
  assert.deepEqual(payload, {
    success: false,
    message: 'Resource not found.',
    errors: [],
  });
});

test('malformed JSON request bodies return a client error instead of an internal error', async (context) => {
  const server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  context.after(() => new Promise((resolve, reject) => {
    server.closeAllConnections();
    server.close((error) => error ? reject(error) : resolve());
  }));

  const address = server.address();
  const response = await fetch(`http://127.0.0.1:${address.port}/api/locales`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: '{"edits":',
  });
  const payload = await response.json();

  assert.equal(response.status, 400);
  assert.equal(payload.success, false);
  assert.equal(payload.message, 'Invalid JSON request body.');
});

test('SQLCMD runner includes every schema resource', async () => {
  const resourceDirectory = fileURLToPath(new URL('../sql/resources/', import.meta.url));
  const resourceFiles = (await readdir(resourceDirectory)).filter((file) => file.endsWith('.sql'));
  const runner = await readFile(new URL('../sql/create-all.sql', import.meta.url), 'utf8');

  assert.ok(resourceFiles.length > 0);
  for (const file of resourceFiles) {
    assert.ok(runner.includes(`:r .\\resources\\${file}`), `${file} is missing from create-all.sql`);
  }
});