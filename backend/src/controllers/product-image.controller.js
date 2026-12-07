import { readFile, unlink } from 'node:fs/promises';
import path from 'node:path';
import {
  createProductImage,
  deleteProductImage,
  listProductImages,
  updateProductImage,
} from '../repositories/product-image.repository.js';
import { uploadDirectory } from '../middleware/upload-image.js';

function success(response, data, message, status = 200) {
  response.status(status).json({ success: true, message, data });
}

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

function matchesImageSignature(buffer, contentType) {
  if (contentType === 'image/jpeg') return buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  if (contentType === 'image/png') return buffer.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
  if (contentType === 'image/webp') return buffer.toString('ascii', 0, 4) === 'RIFF' && buffer.toString('ascii', 8, 12) === 'WEBP';
  return false;
}

export async function getImages(request, response, next) {
  try {
    success(response, await listProductImages(request.validated.params.productId), 'Product images retrieved successfully.');
  } catch (error) {
    next(error);
  }
}

export async function uploadImageForProduct(request, response, next) {
  const file = request.file;
  if (!file) return next(badRequest('An image file is required.'));
  try {
    const header = await readFile(file.path).then((content) => content.subarray(0, 12));
    if (!matchesImageSignature(header, file.mimetype)) throw badRequest('Image content does not match its declared type.');

    const productId = Number(request.body.ProductId ?? request.body.productId);
    const displayOrder = Number(request.body.DisplayOrder ?? request.body.displayOrder ?? 0);
    const isPrimary = String(request.body.IsPrimary ?? request.body.isPrimary ?? 'false').toLowerCase() === 'true';
    if (!Number.isSafeInteger(productId) || productId <= 0) throw badRequest('ProductId is invalid.');
    if (!Number.isSafeInteger(displayOrder) || displayOrder < 0) throw badRequest('DisplayOrder is invalid.');

    const image = await createProductImage({
      productId,
      displayOrder,
      isPrimary,
      fileName: file.filename,
      contentType: file.mimetype,
      imageUrl: `/uploads/${file.filename}`,
    });
    success(response, image, 'Product image uploaded successfully.', 201);
  } catch (error) {
    await removeFile(file.path, 'remove an unsuccessful image upload');
    next(error);
  }
}

export async function removeImage(request, response, next) {
  try {
    const imageUrl = await deleteProductImage(request.validated.params.id);
    if (!imageUrl) {
      const error = new Error('Product image not found.');
      error.statusCode = 404;
      throw error;
    }
    if (imageUrl.startsWith('/uploads/')) {
      const filePath = path.resolve(uploadDirectory, path.basename(imageUrl));
      await removeFile(filePath, 'remove a deleted product image');
    }
    success(response, null, 'Product image deleted successfully.');
  } catch (error) {
    next(error);
  }
}

export async function updateImage(request, response, next) {
  const file = request.file;
  try {
    const updates = request.validated.body;
    if (file) {
      const header = await readFile(file.path).then((content) => content.subarray(0, 12));
      if (!matchesImageSignature(header, file.mimetype)) throw badRequest('Image content does not match its declared type.');
    }
    const result = await updateProductImage(request.validated.params.id, {
      productId: updates.productId,
      displayOrder: updates.displayOrder,
      isPrimary: updates.isPrimary === undefined ? undefined : updates.isPrimary === true || updates.isPrimary === 'true',
      ...(file ? {
        imageUrl: `/uploads/${file.filename}`,
        fileName: file.filename,
        contentType: file.mimetype,
      } : {}),
    });
    if (!result) {
      const error = new Error('Product image not found.');
      error.statusCode = 404;
      throw error;
    }
    if (file && result.previousImageUrl?.startsWith('/uploads/')) {
      const previousPath = path.resolve(uploadDirectory, path.basename(result.previousImageUrl));
      await removeFile(previousPath, 'remove a replaced product image');
    }
    const { previousImageUrl: _previousImageUrl, ...image } = result;
    success(response, image, 'Product image updated successfully.');
  } catch (error) {
    if (file) await removeFile(file.path, 'remove an unsuccessful image update');
    next(error);
  }
}