import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, test, vi } from 'vitest';

import { ApiError } from '@/api/client';
import { enableTwoFactor } from '@/api/profile';
import { render } from '@/test-utils';

import { TwoFactorSetupDialog } from './two-factor-setup-dialog';

vi.mock('@/api/profile', () => ({
  profileKeys: { me: ['profile', 'me'], twoFactor: ['profile', 'two-factor'] },
  startTwoFactorSetup: vi.fn(async () => ({
    secret: 'ABCD EFGH',
    otpauth_uri: 'otpauth://totp/x',
    qr_data_uri: 'data:image/png;base64,x'
  })),
  enableTwoFactor: vi.fn()
}));

async function openVerifyStep() {
  const onOpenChange = vi.fn();
  const events = userEvent.setup();
  render(
    <QueryClientProvider client={new QueryClient()}>
      <TwoFactorSetupDialog open onOpenChange={onOpenChange} />
    </QueryClientProvider>
  );

  const next = await screen.findByRole('button', { name: 'Next' });
  await waitFor(() => expect(next).toBeEnabled());
  await events.click(next);
  return { events, onOpenChange };
}

test('stays open while the code is checked, so the recovery codes are seen', async () => {
  let succeed: (result: { recovery_codes: string[] }) => void = () => {};
  vi.mocked(enableTwoFactor).mockImplementation(
    () =>
      new Promise((resolve) => {
        succeed = resolve;
      })
  );
  const { events, onOpenChange } = await openVerifyStep();

  // Before a code is sent, leaving asks first
  await events.keyboard('{Escape}');
  await events.click(
    await screen.findByRole('button', { name: 'Keep setting up' })
  );
  await waitFor(() =>
    expect(screen.queryByText('Cancel setup?')).not.toBeInTheDocument()
  );

  await events.click(screen.getAllByRole('textbox')[0]!);
  await events.keyboard('123456');
  await waitFor(() => expect(enableTwoFactor).toHaveBeenCalled());

  await events.keyboard('{Escape}');
  expect(screen.queryByText('Cancel setup?')).not.toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Close' })).toBeNull();
  // Nor is there a way back to the first step's Cancel
  expect(screen.getByRole('button', { name: 'Back' })).toBeDisabled();

  succeed({ recovery_codes: ['a1b2-c3d4'] });
  expect(await screen.findByText('a1b2-c3d4')).toBeInTheDocument();
  expect(onOpenChange).not.toHaveBeenCalled();
});

test('a wrong code says so until the next one is typed, the third one waits', async () => {
  vi.mocked(enableTwoFactor)
    .mockReset()
    .mockRejectedValue(
      new ApiError("That code isn't valid", 'INVALID_2FA_CODE', 401)
    );
  const { events } = await openVerifyStep();

  for (let attempt = 1; attempt <= 3; attempt++) {
    await events.click(screen.getAllByRole('textbox')[0]!);
    await events.keyboard('1');
    expect(screen.queryByText(/That code isn't valid/)).toBeNull();
    await events.keyboard('23456');
    expect(await screen.findByText(/That code isn't valid/)).toBeVisible();
    expect(enableTwoFactor).toHaveBeenCalledTimes(attempt);
  }

  expect(screen.getByText(/Too many attempts/)).toBeVisible();
  expect(screen.getByRole('button', { name: /Wait/ })).toBeDisabled();
});

test('a dropped connection says so and is not counted as a wrong code', async () => {
  vi.mocked(enableTwoFactor)
    .mockReset()
    .mockRejectedValue(new ApiError('Network Error'));
  const { events } = await openVerifyStep();

  for (let attempt = 1; attempt <= 3; attempt++) {
    await events.click(screen.getAllByRole('textbox')[0]!);
    await events.keyboard('123456');
    expect(await screen.findByText('Network Error')).toBeVisible();
    expect(enableTwoFactor).toHaveBeenCalledTimes(attempt);
  }

  expect(screen.queryByText(/Too many attempts/)).toBeNull();
});

test('asks for the password when the sign-in is too old to enable 2FA', async () => {
  vi.mocked(enableTwoFactor)
    .mockReset()
    .mockImplementation(async (_code, reauth) => {
      if (reauth?.current_password) return { recovery_codes: ['a1b2-c3d4'] };
      throw new ApiError('Confirm your password', 'REAUTH_REQUIRED', 401);
    });
  const { events } = await openVerifyStep();

  await events.click(screen.getAllByRole('textbox')[0]!);
  await events.keyboard('123456');
  await events.type(await screen.findByLabelText('Password'), 'secret');
  await events.click(screen.getByRole('button', { name: 'Continue' }));

  expect(await screen.findByText('a1b2-c3d4')).toBeInTheDocument();
  expect(enableTwoFactor).toHaveBeenLastCalledWith('123456', {
    current_password: 'secret'
  });
});
