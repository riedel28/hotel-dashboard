import { Trans } from '@lingui/react/macro';
import { useMutation } from '@tanstack/react-query';
import { Loader2Icon } from 'lucide-react';
import * as React from 'react';

import { ApiError } from '@/api/client';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle
} from '@/components/ui/dialog';
import { Field, FieldError, FieldLabel } from '@/components/ui/field';
import { PasswordInput } from '@/components/ui/password-input';

export interface Reauth {
  current_password?: string;
}

interface UseReauthedActionOptions<TData, TInput> {
  /** Gets the password once it was asked for, and what `run()` was given. */
  action: (reauth: Reauth, input: TInput) => Promise<TData>;
  onSuccess?: (result: TData) => void;
  onError?: (error: Error) => void;
  /** The password prompt was dismissed, so the action never ran. */
  onCancel?: () => void;
}

/** The server wants the password (again) before it runs the action. */
function isChallenge(error: Error | null) {
  return (
    error instanceof ApiError &&
    (error.code === 'REAUTH_REQUIRED' || error.code === 'REAUTH_FAILED')
  );
}

/**
 * Runs an action that the server may refuse with REAUTH_REQUIRED, and on refusal
 * collects the password and replays the identical request with it.
 *
 * Keeping the retry here means callers never have to know whether the session
 * happened to be fresh — they just call `run()`, which is stable across renders.
 * The password prompt counts as running: the action is still to be answered.
 */
export function useReauthedAction<TData, TInput = void>({
  action,
  onSuccess,
  onError,
  onCancel
}: UseReauthedActionOptions<TData, TInput>) {
  const [password, setPassword] = React.useState('');
  const { mutate, reset, data, error, isPending, variables } = useMutation({
    // Offline it fails at once: a paused request would hold the dialogs open.
    networkMode: 'always',
    // Passwords, 2FA secrets and recovery codes: not kept once the caller is gone.
    gcTime: 0,
    mutationFn: ({ input, reauth }: { input: TInput; reauth: Reauth }) =>
      action(reauth, input),
    onSuccess: (result) => {
      setPassword('');
      onSuccess?.(result);
    },
    onError: (caught) => {
      if (!isChallenge(caught)) onError?.(caught);
    }
  });

  const run = React.useCallback(
    (input: TInput) => mutate({ input, reauth: {} }),
    [mutate]
  );
  const promptOpen =
    isChallenge(error) ||
    (isPending && variables.reauth.current_password !== undefined);
  const promptError =
    error instanceof ApiError && error.code === 'REAUTH_FAILED'
      ? error.message
      : null;

  // Without telling the caller, a dialog waiting on the action (the 2FA setup
  // with its QR spinner) would stay open, waiting for a result that never comes.
  const cancel = () => {
    reset();
    setPassword('');
    onCancel?.();
  };

  const dialog = (
    <Dialog
      open={promptOpen}
      onOpenChange={(open) => {
        if (!open) cancel();
      }}
    >
      <DialogContent className="sm:max-w-sm">
        <form
          onSubmit={(event) => {
            event.preventDefault();
            if (!variables) return;
            mutate({
              input: variables.input,
              reauth: { current_password: password }
            });
          }}
        >
          <DialogHeader>
            <DialogTitle>
              <Trans>Confirm your password</Trans>
            </DialogTitle>
            <DialogDescription>
              <Trans>
                You've been signed in for a while. Confirm your password to
                change security settings.
              </Trans>
            </DialogDescription>
          </DialogHeader>

          <Field className="my-4 gap-2" data-invalid={Boolean(promptError)}>
            <FieldLabel htmlFor="reauth-password">
              <Trans>Password</Trans>
            </FieldLabel>
            <PasswordInput
              id="reauth-password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              autoComplete="current-password"
              aria-invalid={Boolean(promptError)}
              // The dialog exists solely to take this one input.
              autoFocus
            />
            {promptError && <FieldError errors={[{ message: promptError }]} />}
          </Field>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={cancel}>
              <Trans>Cancel</Trans>
            </Button>
            <Button
              type="submit"
              disabled={password.length === 0 || isPending}
              aria-busy={isPending}
            >
              {isPending && (
                <Loader2Icon className="animate-spin" aria-hidden="true" />
              )}
              <Trans>Continue</Trans>
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );

  return {
    run,
    reset,
    dialog,
    data,
    error: isChallenge(error) ? null : error,
    isRunning: isPending || promptOpen
  };
}
