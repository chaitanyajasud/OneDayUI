import assert from 'node:assert/strict';
import { once } from 'node:events';
import { readFile, rm } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import app from '../src/app.js';

const projectRoot = fileURLToPath(new URL('../../', import.meta.url));
const xmlFilePath = path.join(projectRoot, 'public', 'ui-content.xml');

test('XML content endpoint writes and serves persisted UI labels', async (context) => {
  await rm(xmlFilePath, { force: true });

  const server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  context.after(() => new Promise((resolve, reject) => {
    server.closeAllConnections();
    server.close((error) => error ? reject(error) : resolve());
  }));

  const address = server.address();
  const xml = '<?xml version="1.0" encoding="UTF-8"?><resources><language code="en"><entry key="Welcome back">Welcome back</entry></language></resources>';

  const saveResponse = await fetch(`http://127.0.0.1:${address.port}/api/content`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ xml }),
  });

  assert.equal(saveResponse.status, 200);
  const saved = await readFile(xmlFilePath, 'utf8');
  assert.equal(saved, xml);

  const loadResponse = await fetch(`http://127.0.0.1:${address.port}/api/content`);
  const loadedXml = await loadResponse.text();
  assert.equal(loadResponse.status, 200);
  assert.equal(loadedXml, xml);
});
