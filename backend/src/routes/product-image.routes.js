import { Router } from 'express';
import { getImages, removeImage, updateImage, uploadImageForProduct } from '../controllers/product-image.controller.js';
import { authenticate, authorizeRoles } from '../middleware/authenticate.js';
import { uploadImage } from '../middleware/upload-image.js';
import { validate } from '../middleware/validate.js';
import {
	productImageIdSchema,
	productImageProductIdSchema,
	productImageUpdateSchema,
} from '../validators/catalog.validators.js';

const router = Router();
const adminOnly = [authenticate, authorizeRoles('Admin')];

router.get('/product/:productId', validate('params', productImageProductIdSchema), getImages);
router.post('/', ...adminOnly, uploadImage, uploadImageForProduct);
router.put('/:id', ...adminOnly, uploadImage, validate('params', productImageIdSchema), validate('body', productImageUpdateSchema), updateImage);
router.delete('/:id', ...adminOnly, validate('params', productImageIdSchema), removeImage);

export default router;