import { randomUUID } from 'node:crypto';
import { mkdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import multer from 'multer';
import { imageExtensionForType } from '../utils/image-validation.js';

const middlewareDirectory = path.dirname(fileURLToPath(import.meta.url));
export const uploadDirectory = path.resolve(middlewareDirectory, '../../uploads');
mkdirSync(uploadDirectory, { recursive: true });

const storage = multer.diskStorage({
  destination: (_request, _file, callback) => callback(null, uploadDirectory),
  filename: (_request, file, callback) => callback(null, `${randomUUID()}${imageExtensionForType(file.mimetype) ?? '.bin'}`),
});

export const uploadImage = multer({
  storage,
  limits: { fileSize: 10 * 1024 * 1024, files: 1 },
  fileFilter: (_request, file, callback) => {
    if (!imageExtensionForType(file.mimetype)) {
      const error = new Error('Only JPEG, PNG, and WebP images are allowed.');
      error.statusCode = 400;
      return callback(error);
    }
    callback(null, true);
  },
}).single('Image');