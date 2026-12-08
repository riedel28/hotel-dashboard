import { z } from 'zod';

import { recoveryCodeSchema, totpCodeSchema } from './profile';
import { strongPasswordSchema } from './users';

export const loginSchema = z.object({
  email: z.email('Invalid email format'),
  password: z.string().min(1, 'Password is required'),
  rememberMe: z.boolean().optional()
});

export const registerSchema = z.object({
  email: z.email('Invalid email format'),
  first_name: z
    .string()
    .min(1, 'First name is required')
    .max(50, 'First name is too long'),
  last_name: z
    .string()
    .min(1, 'Last name is required')
    .max(50, 'Last name is too long'),
  password: strongPasswordSchema
});

export const signUpSchema = registerSchema;

export const loginTwoFactorSchema = z.object({
  challenge_token: z.string().min(1),
  code: z.union([totpCodeSchema, recoveryCodeSchema]),
  rememberMe: z.boolean().optional()
});

const emailOnlySchema = z.object({
  email: z.email('Invalid email format')
});

export const verifyEmailSchema = z.object({
  token: z.string().min(1, 'Token is required')
});

export const resendVerificationSchema = emailOnlySchema;

export const acceptInvitationSchema = z.object({
  token: z.string().min(1, 'Token is required'),
  password: strongPasswordSchema,
  first_name: z.string().min(1).max(50).optional(),
  last_name: z.string().min(1).max(50).optional()
});

export const forgotPasswordSchema = emailOnlySchema;

export const resetPasswordSchema = z.object({
  token: z.string().min(1, 'Token is required'),
  password: strongPasswordSchema
});

/**
 * Minimal session snapshot returned by auth endpoints and persisted in
 * localStorage (ISO date strings, no roles/avatar). Full user records use
 * `userSchema` from `shared/types/users.ts`.
 */
export const authUserSchema = z.object({
  id: z.number(),
  email: z.email(),
  first_name: z.string().nullable(),
  last_name: z.string().nullable(),
  selected_property_id: z.uuid().nullable().optional(),
  created_at: z.string(),
  updated_at: z.string(),
  is_admin: z.boolean()
});

export const authResponseSchema = z.object({
  user: authUserSchema
});

/** Returned by POST /auth/login when the password is right but 2FA is on. */
export const twoFactorChallengeSchema = z.object({
  requires_2fa: z.literal(true),
  challenge_token: z.string()
});

export const loginResponseSchema = z.union([
  twoFactorChallengeSchema,
  authResponseSchema
]);

export const messageResponseSchema = z.object({
  message: z.string()
});

export type LoginData = z.infer<typeof loginSchema>;
export type LoginTwoFactorData = z.infer<typeof loginTwoFactorSchema>;
export type RegisterData = z.infer<typeof registerSchema>;
export type SignUpData = z.infer<typeof signUpSchema>;
export type VerifyEmailData = z.infer<typeof verifyEmailSchema>;
export type ResendVerificationData = z.infer<typeof resendVerificationSchema>;
export type AcceptInvitationData = z.infer<typeof acceptInvitationSchema>;
export type ForgotPasswordData = z.infer<typeof forgotPasswordSchema>;
export type ResetPasswordData = z.infer<typeof resetPasswordSchema>;
export type AuthUser = z.infer<typeof authUserSchema>;
export type AuthResponse = z.infer<typeof authResponseSchema>;
export type TwoFactorChallenge = z.infer<typeof twoFactorChallengeSchema>;
export type LoginResponse = z.infer<typeof loginResponseSchema>;
export type MessageResponse = z.infer<typeof messageResponseSchema>;
