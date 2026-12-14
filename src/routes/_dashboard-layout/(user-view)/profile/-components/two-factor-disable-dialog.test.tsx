import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { expect, test, vi } from 'vitest';

import { ApiError } from '@/api/client';
import { disableTwoFactor } from '@/api/profile';
import { render } from '@/test-utils';

import { TwoFactorDisableDialog } from './two-factor-disable-dialog';

vi.mock('@/api/profile', () => ({
  profileKeys: { me: ['profile', 'me'], twoFactor: ['profile', 'two-factor'] },
  disableTwoFactor: vi.fn()
}));

test("can't be left with 2FA kept on while it is being turned off", async () => {
  let succeed: (result: { message: string }) => void = () => {};
  vi.mocked(disableTwoFactor).mockImplementation(
    () =>
      new Promise((resolve) => {
        succeed = resolve;
      })
  );
  const onOpenChange = vi.fn();
  const events = userEvent.setup();
  render(
    <QueryClientProvider client={new QueryClient()}>
      <TwoFactorDisableDialog open onOpenChange={onOpenChange} />
    </QueryClientProvider>
  );

  await events.click(screen.getAllByRole('textbox')[0]!);
  await events.keyboard('123456');
  await events.click(screen.getByRole('button', { name: 'Turn off' }));

  expect(screen.getByRole('button', { name: 'Keep it on' })).toBeDisabled();
  await events.keyboard('{Escape}');
  expect(onOpenChange).not.toHaveBeenCalled();

  succeed({ message: 'ok' });
  await waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false));
});

test('sends the same code again with the password, and keeps neither once closed', async () => {
  vi.mocked(disableTwoFactor)
    .mockReset()
    .mockImplementation(async (_code, reauth) => {
      if (reauth?.current_password) return { message: 'ok' };
      throw new ApiError('Confirm your password', 'REAUTH_REQUIRED', 401);
    });
  const client = new QueryClient();
  const events = userEvent.setup();
  function Harness() {
    const [open, setOpen] = useState(true);
    return <TwoFactorDisableDialog open={open} onOpenChange={setOpen} />;
  }
  render(
    <QueryClientProvider client={client}>
      <Harness />
    </QueryClientProvider>
  );

  await events.click(screen.getAllByRole('textbox')[0]!);
  await events.keyboard('123456');
  await events.click(screen.getByRole('button', { name: 'Turn off' }));
  await events.type(await screen.findByLabelText('Password'), 'secret');
  await events.click(screen.getByRole('button', { name: 'Continue' }));

  await waitFor(() =>
    expect(disableTwoFactor).toHaveBeenLastCalledWith('123456', {
      current_password: 'secret'
    })
  );
  await waitFor(() => expect(client.getMutationCache().getAll()).toEqual([]));
});
