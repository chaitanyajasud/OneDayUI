import { randomUUID } from 'node:crypto';
import { readFile, rename, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const sourceRoot = fileURLToPath(new URL('../../../src/', import.meta.url));
const localeRoot = path.join(sourceRoot, 'locales');
const storeLocaleRoots = {
  '10': path.join(sourceRoot, '10_locales'),
  '11': path.join(sourceRoot, '11_locales'),
};
const scopePattern = /^(?:common|(?:admin|auth|customer)\/[a-z][a-z-]*)$/;
let writeQueue = Promise.resolve();

function createRequestError(message, statusCode) {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
}

async function writeLocaleEdits(edits, rootDirectory) {
  const root = path.resolve(rootDirectory);
  const files = new Map();

  for (const edit of edits) {
    if (edit.language !== 'en' && edit.language !== 'mr') {
      throw createRequestError('Locale language is invalid.', 400);
    }
    if (!scopePattern.test(edit.scope)) {
      throw createRequestError('Locale scope is invalid.', 400);
    }

    const file = path.resolve(root, edit.language, `${edit.scope}.json`);
    if (!file.startsWith(`${root}${path.sep}`)) {
      throw createRequestError('Locale path is invalid.', 400);
    }

    if (!files.has(file)) files.set(file, new Map());
    const updates = files.get(file);
    if (updates.has(edit.key)) {
      throw createRequestError('A locale key can only be updated once per request.', 400);
    }
    updates.set(edit.key, edit.value);
  }

  const pendingWrites = [];
  for (const [file, updates] of files) {
    let resource;
    try {
      resource = JSON.parse(await readFile(file, 'utf8'));
    } catch (error) {
      if (error.code === 'ENOENT') {
        throw createRequestError('Locale resource was not found.', 404);
      }
      throw error;
    }
    if (!resource || typeof resource !== 'object' || Array.isArray(resource)) {
      throw new Error(`Locale resource at "${file}" must contain a JSON object.`);
    }

    for (const [key, value] of updates) {
      if (!Object.hasOwn(resource, key)) {
        throw createRequestError(`Locale key "${key}" does not exist in this page resource.`, 400);
      }
      resource[key] = value;
    }

    pendingWrites.push({
      file,
      temporaryFile: `${file}.${randomUUID()}.tmp`,
      contents: `${JSON.stringify(resource, null, 2)}\n`,
    });
  }

  try {
    for (const write of pendingWrites) {
      await writeFile(write.temporaryFile, write.contents, { encoding: 'utf8', flag: 'wx' });
    }
    for (const write of pendingWrites) {
      await rename(write.temporaryFile, write.file);
    }
  } finally {
    await Promise.all(pendingWrites.map(async ({ temporaryFile }) => {
      try {
        await rm(temporaryFile, { force: true });
      } catch (error) {
        console.error('Could not remove a temporary locale file.', error);
      }
    }));
  }

  return edits.length;
}

export function saveLocaleEdits(edits, rootDirectory = localeRoot) {
  const write = writeQueue.then(() => writeLocaleEdits(edits, rootDirectory));
  // Keep the queue usable after failures while returning each write's error to its caller.
  writeQueue = write.then(() => undefined, () => undefined);
  return write;
}

export function saveStoreLocaleEdits(edits, storeId) {
  if (!Object.hasOwn(storeLocaleRoots, storeId)) {
    throw createRequestError('Store ID is invalid.', 400);
  }
  return saveLocaleEdits(edits, storeLocaleRoots[storeId]);
}
