import { randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';
import { requireThat } from './store.mjs';

const cookieName = 'rosenthal_paid';
const maxAge = 3600;
const passwordRecord = /^([a-f0-9]{32}):([a-f0-9]{64})$/;

export function hashPaidPassword(password) {
  const salt = randomBytes(16).toString('hex');
  return `${salt}:${scryptSync(password, salt, 32).toString('hex')}`;
}

export function createPaidAccess(passwordHash, now = Date.now, required = false) {
  const configured = Boolean(passwordHash);
  const parsed = passwordRecord.exec(passwordHash ?? '');
  let session;
  let failures = 0;
  let blockedUntil = 0;
  const cookie = (value, seconds) => `${cookieName}=${value}; Path=/api; HttpOnly; SameSite=Strict; Max-Age=${seconds}`;
  const status = req => {
    const current = req.headers.cookie?.split(';').map(value => value.trim()).find(value => value.startsWith(`${cookieName}=`))?.slice(cookieName.length + 1);
    return { configured, unlocked: (!required && !configured) || Boolean(session && session.expiresAt > now() && current === session.token) };
  };
  return {
    status,
    require(req) { requireThat(status(req).unlocked, 'Unlock paid features with the host password first.', 403); },
    unlock(password) {
      requireThat(parsed, 'Set a paid-features password with the launcher, then restart the app.', 503);
      requireThat(now() >= blockedUntil, 'Too many password attempts. Wait a minute and try again.', 429);
      const [, salt, hash] = parsed;
      const valid = typeof password === 'string' && password.length <= 256 && timingSafeEqual(scryptSync(password, salt, 32), Buffer.from(hash, 'hex'));
      if (!valid) {
        if (++failures === 5) { failures = 0; blockedUntil = now() + 60000; }
        requireThat(false, 'The host password is incorrect.', 403);
      }
      failures = 0;
      session = { token: randomBytes(32).toString('base64url'), expiresAt: now() + maxAge * 1000 };
      return cookie(session.token, maxAge);
    },
    lock() { session = undefined; return cookie('', 0); }
  };
}
