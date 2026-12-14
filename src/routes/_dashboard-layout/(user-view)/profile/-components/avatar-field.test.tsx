import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { User } from 'shared/types/users';
import { toast } from 'sonner';
import { beforeEach, expect, test, vi } from 'vitest';

import { profileKeys, updateMe } from '@/api/profile';
import { render } from '@/test-utils';

import { AvatarField } from './avatar-field';

vi.mock('@/api/profile', () => ({
  profileKeys: { me: ['profile', 'me'] },
  updateMe: vi.fn()
}));
vi.mock('@/lib/image', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/image')>()),
  loadImageFile: vi.fn(async () => ({})),
  releaseImage: vi.fn()
}));
// The crop itself needs a canvas
vi.mock('./avatar-cropper-dialog', () => ({
  AvatarCropperDialog: ({
    image,
    onConfirm
  }: {
    image: unknown;
    onConfirm: (dataUri: string) => void;
  }) =>
    image ? (
      <button onClick={() => onConfirm('data:image/webp;base64,new')}>
        Use photo
      </button>
    ) : null
}));

const user: User = {
  id: 1,
  email: 'jane@example.com',
  first_name: 'Jane',
  last_name: 'Doe',
  country_code: null,
  is_admin: false,
  email_verified: true,
  avatar_url: 'data:image/webp;base64,saved',
  created_at: new Date(),
  updated_at: new Date(),
  roles: []
};

const save = vi.mocked(updateMe);

function setup() {
  const { container } = render(
    <QueryClientProvider client={new QueryClient()}>
      <AvatarField user={user} />
    </QueryClientProvider>
  );
  return {
    events: userEvent.setup(),
    input: container.querySelector<HTMLInputElement>('input[type=file]')!
  };
}

beforeEach(() => {
  save.mockReset();
});

test('says so when removing the photo fails, and retries the removal', async () => {
  save.mockRejectedValue(new Error('offline'));
  const { events } = setup();

  await events.click(screen.getByRole('button', { name: 'Remove' }));
  expect(await screen.findByRole('alert')).toHaveTextContent(
    "Couldn't remove the photo."
  );

  await events.click(screen.getByRole('button', { name: 'Retry' }));
  expect(save).toHaveBeenCalledTimes(2);
  expect(save).toHaveBeenLastCalledWith({ avatar_url: null });
});

test('takes no second change while one is being saved', async () => {
  let fail: (error: Error) => void = () => {};
  save.mockImplementation(
    () =>
      new Promise((_, reject) => {
        fail = reject;
      })
  );
  const { events, input } = setup();

  await events.upload(input, new File(['x'], 'a.png', { type: 'image/png' }));
  await events.click(await screen.findByRole('button', { name: 'Use photo' }));

  const avatar = screen.getByRole('button', { name: 'Change profile picture' });
  expect(avatar).toBeDisabled();
  expect(screen.getByRole('button', { name: 'Remove' })).toBeDisabled();

  // A failure offers Retry; retrying takes the offer away until it is over
  fail(new Error('offline'));
  await events.click(await screen.findByRole('button', { name: 'Retry' }));
  expect(save).toHaveBeenLastCalledWith({
    avatar_url: 'data:image/webp;base64,new'
  });
  expect(screen.queryByRole('button', { name: 'Retry' })).toBeNull();
  expect(avatar).toBeDisabled();
});

test('Undo puts back the picture the change replaced, even after leaving', async () => {
  const success = vi.spyOn(toast, 'success');
  let finish: (saved: User) => void = () => {};
  save.mockImplementation(
    () =>
      new Promise((resolve) => {
        finish = resolve;
      })
  );
  const client = new QueryClient();
  client.setQueryData(profileKeys.me, user);
  const { unmount } = render(
    <QueryClientProvider client={client}>
      <AvatarField user={user} />
    </QueryClientProvider>
  );

  await userEvent.click(screen.getByRole('button', { name: 'Remove' }));
  unmount();
  finish({ ...user, avatar_url: null });
  await waitFor(() => expect(success).toHaveBeenCalledTimes(1));

  const action = success.mock.calls[0]?.[1]?.action as unknown as {
    onClick: () => void;
  };
  action.onClick();
  await waitFor(() =>
    expect(save).toHaveBeenLastCalledWith({ avatar_url: user.avatar_url })
  );
});
