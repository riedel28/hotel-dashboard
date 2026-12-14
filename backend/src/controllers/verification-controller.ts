import { and, eq, sql } from 'drizzle-orm';
import type { Request, Response } from 'express';

import { isDemoEmail } from '../../../shared/demo';
import { db } from '../db/pool';
import { emailVerificationTokens, users } from '../db/schema';
import { consumeToken, issueToken } from '../db/verification-tokens';
import { issueActivationLink, sendActivationEmail } from '../utils/activation';
import { sendPasswordResetEmail } from '../utils/email';
import { hashPassword } from '../utils/password';

async function signUp(req: Request, res: Response) {
  const { email, password, first_name, last_name } = req.body;

  try {
    // Check duplicate email
    const existing = await db.query.users.findFirst({
      columns: { id: true },
      where: eq(users.email, email)
    });

    if (existing) {
      return res.status(409).json({ error: 'Email already registered' });
    }

    const hashedPassword = await hashPassword(password);

    const [newUser] = await db
      .insert(users)
      .values({
        email,
        password: hashedPassword,
        first_name,
        last_name,
        email_verified: false
      })
      .returning({
        id: users.id,
        email: users.email,
        password: users.password
      });

    await sendActivationEmail(await issueActivationLink(db, newUser));

    res.status(201).json({
      message:
        'Account created successfully. Please check your email to verify your account.'
    });
  } catch (error) {
    console.error('Sign up error:', error);
    res.status(500).json({ error: 'Failed to create account' });
  }
}

async function verifyEmail(req: Request, res: Response) {
  const { token } = req.body;

  try {
    const verified = await db.transaction(async (tx) => {
      const userId = await consumeToken(tx, token, 'verification');
      if (userId === null) return false;
      await tx
        .update(users)
        .set({ email_verified: true, updated_at: new Date() })
        .where(eq(users.id, userId));
      return true;
    });

    if (!verified) {
      // Check if this token was already used and the user is verified (idempotent)
      const [usedToken] = await db
        .select({ user_id: emailVerificationTokens.user_id })
        .from(emailVerificationTokens)
        .where(
          and(
            eq(emailVerificationTokens.token, token),
            eq(emailVerificationTokens.type, 'verification')
          )
        );

      if (usedToken) {
        const verifiedUser = await db.query.users.findFirst({
          columns: { email_verified: true },
          where: and(
            eq(users.id, usedToken.user_id),
            eq(users.email_verified, true)
          )
        });

        if (verifiedUser) {
          return res.status(200).json({
            message: 'Email verified successfully. You can now log in.'
          });
        }
      }

      return res
        .status(400)
        .json({ error: 'Invalid or expired verification link' });
    }

    res
      .status(200)
      .json({ message: 'Email verified successfully. You can now log in.' });
  } catch (error) {
    console.error('Verify email error:', error);
    res.status(500).json({ error: 'Failed to verify email' });
  }
}

async function resendVerification(req: Request, res: Response) {
  const { email } = req.body;

  try {
    // Generic 200 response to prevent email enumeration
    const genericResponse = {
      message:
        'If an account with that email exists, a verification email has been sent.'
    };

    if (isDemoEmail(email)) {
      return res.status(200).json(genericResponse);
    }

    const user = await db.query.users.findFirst({
      columns: { id: true, email: true, email_verified: true, password: true },
      where: eq(users.email, email)
    });

    if (!user || user.email_verified) {
      return res.status(200).json(genericResponse);
    }

    await sendActivationEmail(await issueActivationLink(db, user));

    res.status(200).json(genericResponse);
  } catch (error) {
    console.error('Resend verification error:', error);
    res.status(500).json({ error: 'Failed to resend verification email' });
  }
}

async function acceptInvitation(req: Request, res: Response) {
  const { token, password, first_name, last_name } = req.body;

  try {
    const hashedPassword = await hashPassword(password);

    const accepted = await db.transaction(async (tx) => {
      const userId = await consumeToken(tx, token, 'invitation');
      if (userId === null) return false;

      const [updatedUser] = await tx
        .update(users)
        .set({
          password: hashedPassword,
          first_name: first_name || undefined,
          last_name: last_name || undefined,
          email_verified: true,
          updated_at: new Date()
        })
        .where(eq(users.id, userId))
        .returning({ id: users.id });

      if (!updatedUser) {
        throw Object.assign(new Error('User no longer exists'), {
          statusCode: 404
        });
      }
      return true;
    });

    if (!accepted) {
      return res
        .status(400)
        .json({ error: 'Invalid or expired invitation link' });
    }

    res.status(200).json({
      message: 'Account activated successfully. You can now log in.'
    });
  } catch (error) {
    const err = error as Error & { statusCode?: number };
    if (err.statusCode === 404) {
      return res.status(404).json({ error: err.message });
    }
    console.error('Accept invitation error:', error);
    res.status(500).json({ error: 'Failed to accept invitation' });
  }
}

async function forgotPassword(req: Request, res: Response) {
  const { email } = req.body;

  const genericResponse = {
    message:
      'If an account with that email exists, a password reset email has been sent.'
  };

  try {
    if (isDemoEmail(email)) {
      return res.status(200).json(genericResponse);
    }

    const user = await db.query.users.findFirst({
      columns: { id: true, email_verified: true },
      where: eq(users.email, email)
    });

    if (!user || !user.email_verified) {
      return res.status(200).json(genericResponse);
    }

    const token = await issueToken(db, user.id, 'reset');
    await sendPasswordResetEmail(email, token);

    res.status(200).json(genericResponse);
  } catch (error) {
    console.error('Forgot password error:', error);
    res.status(500).json({ error: 'Failed to process password reset request' });
  }
}

async function resetPassword(req: Request, res: Response) {
  const { token, password } = req.body;

  try {
    const hashedPassword = await hashPassword(password);

    const reset = await db.transaction(async (tx) => {
      const userId = await consumeToken(tx, token, 'reset');
      if (userId === null) return false;
      await tx
        .update(users)
        .set({
          password: hashedPassword,
          token_version: sql`${users.token_version} + 1`,
          updated_at: new Date()
        })
        .where(eq(users.id, userId));
      return true;
    });

    if (!reset) {
      return res.status(400).json({ error: 'Invalid or expired reset link' });
    }

    res
      .status(200)
      .json({ message: 'Password reset successfully. You can now log in.' });
  } catch (error) {
    console.error('Reset password error:', error);
    res.status(500).json({ error: 'Failed to reset password' });
  }
}

export {
  acceptInvitation,
  forgotPassword,
  resendVerification,
  resetPassword,
  signUp,
  verifyEmail
};
