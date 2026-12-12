import { queryOptions } from '@tanstack/react-query';
import {
  type ChangePasswordData,
  type ReauthData,
  type RecoveryCodesResponse,
  recoveryCodesResponseSchema,
  type TwoFactorSetupResponse,
  twoFactorSetupResponseSchema,
  type TwoFactorStatus,
  twoFactorStatusSchema,
  type UpdateProfileData
} from 'shared/types/profile';
import { type User, userSchema } from 'shared/types/users';

import { client, handleApiError } from '@/api/client';

export const profileKeys = {
  me: ['profile', 'me'] as const,
  twoFactor: ['profile', 'two-factor'] as const
};

export function meQueryOptions() {
  return queryOptions({
    queryKey: profileKeys.me,
    queryFn: fetchMe
  });
}

export function twoFactorStatusQueryOptions() {
  return queryOptions({
    queryKey: profileKeys.twoFactor,
    queryFn: fetchTwoFactorStatus
  });
}

async function fetchMe(): Promise<User> {
  try {
    const response = await client.get('/users/me');
    return userSchema.parse(response.data);
  } catch (err) {
    handleApiError(err, 'fetchMe');
  }
}

async function updateMe(updates: UpdateProfileData): Promise<User> {
  try {
    const response = await client.patch('/users/me', updates);
    return userSchema.parse(response.data);
  } catch (err) {
    handleApiError(err, 'updateMe');
  }
}

async function changePassword(
  data: ChangePasswordData
): Promise<{ message: string; other_sessions_signed_out: boolean }> {
  try {
    const response = await client.post('/auth/change-password', data);
    return response.data;
  } catch (err) {
    handleApiError(err, 'changePassword');
  }
}

async function startTwoFactorSetup(
  reauth: ReauthData = {}
): Promise<TwoFactorSetupResponse> {
  try {
    const response = await client.post('/two-factor/setup', reauth);
    return twoFactorSetupResponseSchema.parse(response.data);
  } catch (err) {
    handleApiError(err, 'startTwoFactorSetup');
  }
}

async function enableTwoFactor(
  code: string,
  reauth: ReauthData = {}
): Promise<RecoveryCodesResponse> {
  try {
    const response = await client.post('/two-factor/enable', {
      ...reauth,
      code
    });
    return recoveryCodesResponseSchema.parse(response.data);
  } catch (err) {
    handleApiError(err, 'enableTwoFactor');
  }
}

async function disableTwoFactor(
  code: string,
  reauth: ReauthData = {}
): Promise<{ message: string }> {
  try {
    const response = await client.post('/two-factor/disable', {
      ...reauth,
      code
    });
    return response.data;
  } catch (err) {
    handleApiError(err, 'disableTwoFactor');
  }
}

async function regenerateRecoveryCodes(
  reauth: ReauthData = {}
): Promise<RecoveryCodesResponse> {
  try {
    const response = await client.post('/two-factor/recovery-codes', reauth);
    return recoveryCodesResponseSchema.parse(response.data);
  } catch (err) {
    handleApiError(err, 'regenerateRecoveryCodes');
  }
}

async function fetchTwoFactorStatus(): Promise<TwoFactorStatus> {
  try {
    const response = await client.get('/two-factor');
    return twoFactorStatusSchema.parse(response.data);
  } catch (err) {
    handleApiError(err, 'fetchTwoFactorStatus');
  }
}

export {
  changePassword,
  disableTwoFactor,
  enableTwoFactor,
  fetchMe,
  fetchTwoFactorStatus,
  regenerateRecoveryCodes,
  startTwoFactorSetup,
  updateMe
};
