import { Router } from 'express';

import {
  acceptInvitationSchema,
  forgotPasswordSchema,
  resendVerificationSchema,
  resetPasswordSchema,
  signUpSchema,
  verifyEmailSchema
} from '../../../shared/types/auth';
import {
  acceptInvitation,
  forgotPassword,
  resendVerification,
  resetPassword,
  signUp,
  verifyEmail
} from '../controllers/verification-controller';
import { validateBody } from '../middleware/validation';

const router = Router();

router.post('/sign-up', validateBody(signUpSchema), signUp);
router.post('/verify-email', validateBody(verifyEmailSchema), verifyEmail);
router.post(
  '/resend-verification',
  validateBody(resendVerificationSchema),
  resendVerification
);
router.post(
  '/accept-invitation',
  validateBody(acceptInvitationSchema),
  acceptInvitation
);
router.post(
  '/forgot-password',
  validateBody(forgotPasswordSchema),
  forgotPassword
);
router.post(
  '/reset-password',
  validateBody(resetPasswordSchema),
  resetPassword
);

export default router;
