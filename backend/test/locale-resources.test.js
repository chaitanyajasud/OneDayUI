import assert from 'node:assert/strict';
import { once } from 'node:events';
import { mkdtemp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import app from '../src/app.js';
import { saveLocaleEdits, saveStoreLocaleEdits } from '../src/services/locale-resource.service.js';

async function startServer(context) {
  const server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  context.after(() => new Promise((resolve, reject) => {
    server.closeAllConnections();
    server.close((error) => error ? reject(error) : resolve());
  }));
  return `http://127.0.0.1:${server.address().port}`;
}

test('locale updates change only existing JSON keys', async () => {
  const localeRoot = await mkdtemp(path.join(os.tmpdir(), 'retailshop-locales-'));
  const resourcePath = path.join(localeRoot, 'en', 'auth', 'login.json');
  try {
    await mkdir(path.dirname(resourcePath), { recursive: true });
    await writeFile(resourcePath, JSON.stringify({ 'Sign in': 'Sign in', 'Cancel': 'Cancel' }), 'utf8');

    const updated = await saveLocaleEdits([{
      language: 'en',
      scope: 'auth/login',
      key: 'Sign in',
      value: 'Log in',
    }], localeRoot);

    assert.equal(updated, 1);
    assert.deepEqual(JSON.parse(await readFile(resourcePath, 'utf8')), {
      'Sign in': 'Log in',
      Cancel: 'Cancel',
    });
    await assert.rejects(saveLocaleEdits([{
      language: 'en',
      scope: 'auth/login',
      key: 'Missing key',
      value: 'Not added',
    }], localeRoot), { statusCode: 400 });
    await assert.rejects(saveLocaleEdits([{
      language: 'en',
      scope: '../outside',
      key: 'Sign in',
      value: 'Not written',
    }], localeRoot), { statusCode: 400 });
  } finally {
    await rm(localeRoot, { recursive: true, force: true });
  }
});

test('locale updates reject unsupported store IDs', () => {
  assert.throws(() => saveStoreLocaleEdits([], '12'), { statusCode: 400 });
});

test('locale JSON writes require an authenticated admin', async (context) => {
  const previousEnvironment = process.env.NODE_ENV;
  process.env.NODE_ENV = 'development';
  context.after(() => {
    if (previousEnvironment === undefined) delete process.env.NODE_ENV;
    else process.env.NODE_ENV = previousEnvironment;
  });
  const baseUrl = await startServer(context);
  const response = await fetch(`${baseUrl}/api/locales`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      edits: [{ language: 'en', scope: 'auth/login', key: 'Sign in', value: 'Log in' }],
    }),
  });
  const payload = await response.json();

  assert.equal(response.status, 401);
  assert.equal(payload.message, 'Authentication is required.');
});

test('locale JSON writes are disabled in production', async (context) => {
  const previousEnvironment = process.env.NODE_ENV;
  process.env.NODE_ENV = 'production';
  context.after(() => {
    if (previousEnvironment === undefined) delete process.env.NODE_ENV;
    else process.env.NODE_ENV = previousEnvironment;
  });
  const baseUrl = await startServer(context);
  const response = await fetch(`${baseUrl}/api/locales`, { method: 'PUT' });
  const payload = await response.json();

  assert.equal(response.status, 403);
  assert.equal(payload.message, 'Locale JSON editing is only available in development.');
});
