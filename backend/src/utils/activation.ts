import type { db, Transaction } from '../db/pool';
import { issueToken } from '../db/verification-tokens';
import { sendInvitationEmail, sendVerificationEmail } from './email';

// How a pending user activates their account. Which link they need is decided
// here and nowhere else.

interface PendingUser {
  id: number;
  email: string;
  password: string | null;
}

export interface ActivationLink {
  email: string;
  token: string;
  type: 'verification' | 'invitation';
}

/**
 * A fresh link, the ones of its kind sent before it spent. It is an invitation
 * until that is accepted, which is when the password is set.
 */
export async function issueActivationLink(
  executor: typeof db | Transaction,
  { id, email, password }: PendingUser
): Promise<ActivationLink> {
  const type = password ? 'verification' : 'invitation';
  return { email, type, token: await issueToken(executor, id, type) };
}

/** Mails the link; an invitation names the administrator behind it, if any. */
export async function sendActivationEmail(
  { email, token, type }: ActivationLink,
  inviterName?: string
) {
  if (type === 'verification') {
    await sendVerificationEmail(email, token);
  } else {
    await sendInvitationEmail(email, token, inviterName);
  }
}
