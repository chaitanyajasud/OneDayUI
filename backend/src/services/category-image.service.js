import { copyFile, mkdir, readFile, readdir, rm, unlink } from 'node:fs/promises';
import path from 'node:path';
import { uploadDirectory } from '../middleware/upload-image.js';
import { imageExtensionForType, matchesImageSignature } from '../utils/image-validation.js';

const imageExtensions = new Set(['.jpg', '.png', '.webp']);

function badRequest(message) {
  const error = new Error(message);
  error.statusCode = 400;
  return error;
}

async function removeFile(filePath, operation) {
  try {
    await unlink(filePath);
  } catch (error) {
    if (error.code !== 'ENOENT') console.error(`Could not ${operation} "${filePath}".`, error);
  }
}

function categoryDirectory(categoryId, rootDirectory = uploadDirectory) {
  if (!Number.isSafeInteger(categoryId) || categoryId <= 0) {
    throw badRequest('Category ID is invalid.');
  }
  return path.join(rootDirectory, 'categories', String(categoryId));
}

export function categoryImageBaseName(categoryName) {
  const baseName = String(categoryName)
    .normalize('NFKC')
    .trim()
    .replace(/[<>:"/\\|?*\u0000-\u001f]/g, '-')
    .replace(/\s+/gu, '-')
    .replace(/-+/g, '-')
    .replace(/[. ]+$/g, '')
    .slice(0, 150);
  if (!baseName || baseName === '.' || baseName === '..') {
    throw badRequest('Category name cannot be used as an image filename.');
  }
  return /^(con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$)/i.test(baseName)
    ? `_${baseName}`
    : baseName;
}

export async function saveCategoryImage(file, categoryId, categoryName, rootDirectory = uploadDirectory) {
  const extension = imageExtensionForType(file.mimetype);
  if (!extension) throw badRequest('Only JPEG, PNG, and WebP images are allowed.');

  const header = await readFile(file.path).then((content) => content.subarray(0, 12));
  if (!matchesImageSignature(header, file.mimetype)) {
    throw badRequest('Image content does not match its declared type.');
  }

  const directory = categoryDirectory(categoryId, rootDirectory);
  const fileName = `${categoryImageBaseName(categoryName)}${extension}`;
  const destination = path.join(directory, fileName);
  await mkdir(directory, { recursive: true });
  await copyFile(file.path, destination);

  const entries = await readdir(directory, { withFileTypes: true });
  await Promise.all(entries
    .filter((entry) => entry.isFile() && imageExtensions.has(path.extname(entry.name).toLowerCase()) && entry.name !== fileName)
    .map((entry) => removeFile(path.join(directory, entry.name), 'remove a replaced category image')));
  await removeFile(file.path, 'remove a temporary category image');

  return `/uploads/categories/${categoryId}/${encodeURIComponent(fileName)}`;
}

export async function getCategoryImageUrl(categoryId, rootDirectory = uploadDirectory) {
  let entries;
  try {
    entries = await readdir(categoryDirectory(categoryId, rootDirectory), { withFileTypes: true });
  } catch (error) {
    if (error.code === 'ENOENT') return null;
    throw error;
  }

  const image = entries.find((entry) => entry.isFile() && imageExtensions.has(path.extname(entry.name).toLowerCase()));
  return image
    ? `/uploads/categories/${categoryId}/${encodeURIComponent(image.name)}`
    : null;
}

export async function removeCategoryImage(categoryId, rootDirectory = uploadDirectory) {
  try {
    await rm(categoryDirectory(categoryId, rootDirectory), { recursive: true, force: true });
  } catch (error) {
    console.error(`Could not remove images for category ${categoryId}.`, error);
  }
}
