import { Router } from 'express';
import {
  createUser,
  deactivateUserById,
  getUser,
  getUsers,
  register,
  updateUserById,
} from '../controllers/user.controller.js';
import { authenticate, authorizeRoles, authorizeSelfOrAdmin } from '../middleware/authenticate.js';
import { validate } from '../middleware/validate.js';
import {
  createUserSchema,
  registerUserSchema,
  updateUserSchema,
  userIdSchema,
  userListQuerySchema,
} from '../validators/user.validators.js';

const router = Router();
const adminOnly = [authenticate, authorizeRoles('Admin')];

router.post('/register', validate('body', registerUserSchema), register);
router.get('/', ...adminOnly, validate('query', userListQuerySchema), getUsers);
router.post('/', ...adminOnly, validate('body', createUserSchema), createUser);
router.get('/:id', authenticate, validate('params', userIdSchema), authorizeSelfOrAdmin, getUser);
router.put('/:id', ...adminOnly, validate('params', userIdSchema), validate('body', updateUserSchema), updateUserById);
router.delete('/:id', ...adminOnly, validate('params', userIdSchema), deactivateUserById);

export default router;