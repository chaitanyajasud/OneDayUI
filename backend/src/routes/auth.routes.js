import { Router } from 'express';
import { getProfile, loginUser } from '../controllers/user.controller.js';
import { authenticate } from '../middleware/authenticate.js';
import { validate } from '../middleware/validate.js';
import { loginSchema } from '../validators/user.validators.js';

const router = Router();

router.post('/login', validate('body', loginSchema), loginUser);
router.get('/profile', authenticate, getProfile);

export default router;