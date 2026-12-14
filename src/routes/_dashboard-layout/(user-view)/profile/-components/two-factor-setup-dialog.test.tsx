import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, test, vi } from 'vitest';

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

test('stays open while the code is checked, so the recovery codes are seen', async () => {
  let succeed: (result: { recovery_codes: string[] }) => void = () => {};
  vi.mocked(enableTwoFactor).mockImplementation(
    () =>
      new Promise((resolve) => {
        succeed = resolve;
      })
  );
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

  succeed({ recovery_codes: ['a1b2-c3d4'] });
  expect(await screen.findByText('a1b2-c3d4')).toBeInTheDocument();
  expect(onOpenChange).not.toHaveBeenCalled();
});
