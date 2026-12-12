import {
  type AcceptInvitationData,
  type AuthResponse,
  authResponseSchema,
  type AuthUser,
  authUserSchema,
  type LoginData,
  type LoginResponse,
  loginResponseSchema,
  type LoginTwoFactorData,
  type MessageResponse,
  messageResponseSchema,
  type RegisterData,
  type SignUpData
} from 'shared/types/auth';

import { client, handleApiError } from './client';

/**
 * Either signs the user in or, when the account has two-factor authentication,
 * hands back a challenge token to be exchanged in `loginTwoFactor`.
 */
async function login(user: LoginData): Promise<LoginResponse> {
  try {
    const response = await client.post('/auth/login', user);
    return loginResponseSchema.parse(response.data);
  } catch (err) {
    handleApiError(err, 'login');
  }
}

async function loginTwoFactor(data: LoginTwoFactorData): Promise<AuthResponse> {
  try {
    const response = await client.post('/auth/login/2fa', data);
    return authResponseSchema.parse(response.data);
  } catch (err) {
    handleApiError(err, 'loginTwoFactor');
  }
}

async function register(user: RegisterData) {
  try {
    const response = await client.post('/auth/register', user);
    return authResponseSchema.parse(response.data);
  } catch (err) {
    handleApiError(err, 'register');
  }
}

async function logout() {
  try {
    await client.post('/auth/logout');
  } catch (err) {
    handleApiError(err, 'logout');
  }
}

async function updateSelectedProperty(
  propertyId: string | null
): Promise<AuthUser> {
  try {
    const response = await client.patch('/users/me/selected-property', {
      selected_property_id: propertyId
    });
    return authUserSchema.parse(response.data);
  } catch (err) {
    handleApiError(err, 'updateSelectedProperty');
  }
}

async function signUp(data: SignUpData): Promise<MessageResponse> {
  try {
    const response = await client.post('/auth/sign-up', data);
    return messageResponseSchema.parse(response.data);
  } catch (err) {
    handleApiError(err, 'signUp');
  }
}

async function verifyEmail(token: string): Promise<MessageResponse> {
  try {
    const response = await client.post('/auth/verify-email', { token });
    return messageResponseSchema.parse(response.data);
  } catch (err) {
    handleApiError(err, 'verifyEmail');
  }
}

async function resendVerification(email: string): Promise<MessageResponse> {
  try {
    const response = await client.post('/auth/resend-verification', { email });
    return messageResponseSchema.parse(response.data);
  } catch (err) {
    handleApiError(err, 'resendVerification');
  }
}

async function acceptInvitation(
  data: AcceptInvitationData
): Promise<MessageResponse> {
  try {
    const response = await client.post('/auth/accept-invitation', data);
    return messageResponseSchema.parse(response.data);
  } catch (err) {
    handleApiError(err, 'acceptInvitation');
  }
}

async function forgotPassword(email: string): Promise<MessageResponse> {
  try {
    const response = await client.post('/auth/forgot-password', { email });
    return messageResponseSchema.parse(response.data);
  } catch (err) {
    handleApiError(err, 'forgotPassword');
  }
}

async function resetPassword(
  token: string,
  password: string
): Promise<MessageResponse> {
  try {
    const response = await client.post('/auth/reset-password', {
      token,
      password
    });
    return messageResponseSchema.parse(response.data);
  } catch (err) {
    handleApiError(err, 'resetPassword');
  }
}

export {
  acceptInvitation,
  forgotPassword,
  login,
  loginTwoFactor,
  logout,
  register,
  resendVerification,
  resetPassword,
  signUp,
  updateSelectedProperty,
  verifyEmail
};
