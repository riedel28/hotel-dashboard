import { eq } from 'drizzle-orm';
import type { Response } from 'express';

import env from '../../env';
import { db } from '../db/pool';
import { users } from '../db/schema';
import { generateToken, type JWTPayload } from './jwt';

const ONE_DAY_MS = 24 * 60 * 60 * 1000;
const THIRTY_DAYS_MS = 30 * 24 * 60 * 60 * 1000;

const isProduction = env.NODE_ENV === 'production';

const cookieOptions = {
  httpOnly: true,
  secure: isProduction,
  sameSite: 'lax' as const,
  path: '/'
};

function setAuthCookie(res: Response, token: string, rememberMe = false) {
  // res.cookie() appends. requireFreshAuth may already have refreshed the
  // session on this response, and only the latest cookie is valid. The session
  // cookie is the only one this API sets, so dropping the whole header is safe.
  res.removeHeader('Set-Cookie');
  res.cookie('auth_token', token, {
    ...cookieOptions,
    maxAge: rememberMe ? THIRTY_DAYS_MS : ONE_DAY_MS
  });
}

/**
 * Whether the session was started with "remember me". The choice isn't stored
 * in the token, but only those tokens outlive a day. The minute of slack is for
 * `iat` and `exp` being read from the clock separately when signing.
 */
function isRememberedSession({ iat, exp }: JWTPayload): boolean {
  return (
    iat !== undefined && exp !== undefined && exp - iat > ONE_DAY_MS / 1000 + 60
  );
}

/**
 * Loads the user, mints the session token and sets the cookie. Shared by the
 * single-step login and the second step of a 2FA login so both produce an
 * identical session.
 */
async function issueSession(
  res: Response,
  userId: number,
  rememberMe: boolean
) {
  const [user] = await db
    .select({
      id: users.id,
      email: users.email,
      first_name: users.first_name,
      last_name: users.last_name,
      country_code: users.country_code,
      is_admin: users.is_admin,
      selected_property_id: users.selected_property_id,
      token_version: users.token_version,
      created_at: users.created_at,
      updated_at: users.updated_at
    })
    .from(users)
    .where(eq(users.id, userId));

  if (!user) return null;

  const { token_version, ...publicUser } = user;

  const token = await generateToken(
    {
      id: String(user.id),
      email: user.email,
      first_name: user.first_name || '',
      last_name: user.last_name || '',
      is_admin: user.is_admin,
      token_version
    },
    { rememberMe }
  );

  setAuthCookie(res, token, rememberMe);

  return publicUser;
}

export { cookieOptions, isRememberedSession, issueSession, setAuthCookie };
