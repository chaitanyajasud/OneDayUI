import { Router } from 'express';
import * as controller from '../controllers/catalog.controller.js';
import { getCategoryImage, uploadCategoryImage } from '../controllers/category-image.controller.js';
import { authenticate, authorizeRoles } from '../middleware/authenticate.js';
import { uploadImage } from '../middleware/upload-image.js';
import { validate } from '../middleware/validate.js';
import {
  catalogIdSchema,
  categorySchema,
  categoryUpdateSchema,
  inventoryIdSchema,
  inventoryUpdateSchema,
  productListQuerySchema,
  productSchema,
  productUpdateSchema,
} from '../validators/catalog.validators.js';

const router = Router();
const adminOnly = [authenticate, authorizeRoles('Admin')];

router.get('/products/Category', controller.getCategories);
router.get('/products/Category/:id', validate('params', catalogIdSchema), controller.getCategory);
router.get('/products', validate('query', productListQuerySchema), controller.getProducts);
router.get('/products/:id', validate('params', catalogIdSchema), controller.getProduct);
router.post('/products', ...adminOnly, validate('body', productSchema), controller.postProduct);
router.post('/products/Create', ...adminOnly, validate('body', productSchema), controller.postProduct);
router.put('/products/:id', ...adminOnly, validate('params', catalogIdSchema), validate('body', productUpdateSchema), controller.putProduct);
router.delete('/products/:id', ...adminOnly, validate('params', catalogIdSchema), controller.removeProduct);

router.get('/categories', controller.getCategories);
router.get('/categories/:id', validate('params', catalogIdSchema), controller.getCategory);
router.get('/categories/:id/image', validate('params', catalogIdSchema), getCategoryImage);
router.post('/categories', ...adminOnly, validate('body', categorySchema), controller.postCategory);
router.post('/products/Category/Create', ...adminOnly, validate('body', categorySchema), controller.postCategory);
router.post('/categories/:id/image', ...adminOnly, validate('params', catalogIdSchema), uploadImage, uploadCategoryImage);
router.put('/categories/:id', ...adminOnly, validate('params', catalogIdSchema), validate('body', categoryUpdateSchema), controller.putCategory);
router.delete('/categories/:id', ...adminOnly, validate('params', catalogIdSchema), controller.removeCategory);

router.get('/inventory', ...adminOnly, controller.getInventory);
router.get('/inventory/:productId', ...adminOnly, validate('params', inventoryIdSchema), controller.getInventoryByProduct);
router.put('/inventory/:productId', ...adminOnly, validate('params', inventoryIdSchema), validate('body', inventoryUpdateSchema), controller.putInventory);

export default router;