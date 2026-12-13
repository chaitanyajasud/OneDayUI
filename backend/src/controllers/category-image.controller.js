import { unlink } from 'node:fs/promises';
import { findCategory } from '../repositories/catalog.repository.js';
import { getCategoryImageUrl, saveCategoryImage } from '../services/category-image.service.js';

function success(response, data, message, status = 200) {
  response.status(status).json({ success: true, message, data });
}

function requestError(message, statusCode) {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
}

async function removeTemporaryFile(filePath) {
  try {
    await unlink(filePath);
  } catch (error) {
    if (error.code !== 'ENOENT') console.error(`Could not remove temporary category image "${filePath}".`, error);
  }
}

export async function uploadCategoryImage(request, response, next) {
  const file = request.file;
  try {
    if (!file) throw requestError('An image file is required.', 400);
    const category = await findCategory(request.validated.params.id);
    if (!category) throw requestError('Category not found.', 404);
    const imageUrl = await saveCategoryImage(file, category.categoryId, category.name);
    success(response, { imageUrl }, 'Category image uploaded successfully.', 201);
  } catch (error) {
    if (file) await removeTemporaryFile(file.path);
    next(error);
  }
}

export async function getCategoryImage(request, response, next) {
  try {
    const category = await findCategory(request.validated.params.id);
    if (!category) throw requestError('Category not found.', 404);
    success(response, { imageUrl: await getCategoryImageUrl(category.categoryId) }, 'Category image retrieved successfully.');
  } catch (error) {
    next(error);
  }
}
