import { Router } from 'express';
import { authenticate, authorizeRoles } from '../middleware/authenticate.js';
import { validate } from '../middleware/validate.js';
import { saveLocaleEdits } from '../services/locale-resource.service.js';
import { localeUpdateSchema } from '../validators/locale.validators.js';

const router = Router();

function requireDevelopmentEnvironment(_request, _response, next) {
  if (process.env.NODE_ENV !== 'development') {
    const error = new Error('Locale JSON editing is only available in development.');
    error.statusCode = 403;
    return next(error);
  }
  next();
}

router.put(
  '/locales',
  requireDevelopmentEnvironment,
  authenticate,
  authorizeRoles('Admin'),
  validate('body', localeUpdateSchema),
  async (request, response, next) => {
    try {
      const updated = await saveLocaleEdits(request.validated.body.edits);
      response.json({
        success: true,
        message: 'Locale JSON resources saved successfully.',
        data: { updated },
      });
    } catch (error) {
      next(error);
    }
  },
);

export default router;
