import assert from 'node:assert/strict';
import { mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import {
  categoryImageBaseName,
  getCategoryImageUrl,
  saveCategoryImage,
} from '../src/services/category-image.service.js';

test('category image filenames are safe and derived from the category name', () => {
  assert.equal(categoryImageBaseName('Pain Relief'), 'Pain-Relief');
  assert.equal(categoryImageBaseName('औषधे'), 'औषधे');
  assert.equal(categoryImageBaseName('CON'), '_CON');
  assert.equal(categoryImageBaseName('../Medicine/OTC').includes('/'), false);
  assert.throws(() => categoryImageBaseName('...'));
});

test('category image upload validates content, stores the named image, and replaces older formats', async (context) => {
  const temporaryDirectory = await mkdtemp(path.join(os.tmpdir(), 'category-image-test-'));
  context.after(() => rm(temporaryDirectory, { recursive: true, force: true }));
  const rootDirectory = path.join(temporaryDirectory, 'uploads');
  const jpegPath = path.join(temporaryDirectory, 'source.jpg');
  const pngPath = path.join(temporaryDirectory, 'source.png');
  const invalidPath = path.join(temporaryDirectory, 'invalid.png');
  await writeFile(jpegPath, Buffer.from([0xff, 0xd8, 0xff, 0x00]));
  await writeFile(pngPath, Buffer.from([137, 80, 78, 71, 13, 10, 26, 10, 0x00]));
  await writeFile(invalidPath, 'not an image');

  await assert.rejects(
    saveCategoryImage({ path: invalidPath, mimetype: 'image/png' }, 21, 'Medicine', rootDirectory),
    { statusCode: 400 },
  );
  assert.equal((await readFile(invalidPath)).toString(), 'not an image');

  const jpegUrl = await saveCategoryImage({ path: jpegPath, mimetype: 'image/jpeg' }, 21, 'Pain Relief', rootDirectory);
  assert.equal(jpegUrl, '/uploads/categories/21/Pain-Relief.jpg');
  const pngUrl = await saveCategoryImage({ path: pngPath, mimetype: 'image/png' }, 21, 'Pain Relief', rootDirectory);
  assert.equal(pngUrl, '/uploads/categories/21/Pain-Relief.png');
  assert.equal(await getCategoryImageUrl(21, rootDirectory), pngUrl);
  assert.deepEqual(await readdir(path.join(rootDirectory, 'categories', '21')), ['Pain-Relief.png']);
});
