import { Router } from 'express';

import {
  loginSchema,
  loginTwoFactorSchema,
  registerSchema
} from '../../../shared/types/auth';
import { changePasswordSchema } from '../../../shared/types/profile';
import {
  changePassword,
  login,
  loginTwoFactor,
  logout,
  register
} from '../controllers/auth-controller';
import { authenticateToken } from '../middleware/auth';
import { requireAdmin } from '../middleware/authorization';
import { forbidDemo } from '../middleware/demo';
import { validateBody } from '../middleware/validation';

const router = Router();

router.post(
  '/register',
  authenticateToken,
  requireAdmin,
  validateBody(registerSchema),
  register
);
router.post('/login', validateBody(loginSchema), login);

// Second step of a 2FA sign-in. Unauthenticated by design — the caller holds a
// challenge token, not a session.
router.post('/login/2fa', validateBody(loginTwoFactorSchema), loginTwoFactor);

router.post('/logout', logout);

router.post(
  '/change-password',
  authenticateToken,
  forbidDemo,
  validateBody(changePasswordSchema),
  changePassword
);

export { loginSchema, registerSchema };

export default router;
