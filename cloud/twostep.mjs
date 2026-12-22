// Two-step sign-in. The site admin types a code from an authenticator app (TOTP, RFC 6238);
// people with an account call the phone line from their saved number and hear a code.
// Both get one-time backup codes. The state lives in the Hub (cloud/hub.mjs).
import { createHash } from 'node:crypto';
import { requireThat } from '../lib/store.mjs';
import { sameText } from './auth.mjs';

const BASE32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
const STEP_SECONDS = 30;
export const BACKUP_CODES = 10;

export function base32(bytes) {
  let out = '', bits = 0, value = 0;
  for (const byte of bytes) {
    value = (value << 8) | byte; bits += 8;
    while (bits >= 5) { out += BASE32[(value >>> (bits - 5)) & 31]; bits -= 5; }
    value &= (1 << bits) - 1;
  }
  return bits ? out + BASE32[(value << (5 - bits)) & 31] : out;
}
export function fromBase32(text) {
  const out = []; let bits = 0, value = 0;
  for (const c of text) {
    value = (value << 5) | BASE32.indexOf(c); bits += 5;
    if (bits >= 8) { out.push((value >>> (bits - 8)) & 255); bits -= 8; }
    value &= (1 << bits) - 1;
  }
  return new Uint8Array(out);
}
export const newSecret = () => base32(crypto.getRandomValues(new Uint8Array(20)));
export async function totp(secret, step) {
  const key = await crypto.subtle.importKey('raw', fromBase32(secret), { name: 'HMAC', hash: 'SHA-1' }, false, ['sign']);
  const counter = new DataView(new ArrayBuffer(8)); counter.setBigUint64(0, BigInt(step));
  const mac = new DataView(await crypto.subtle.sign('HMAC', key, counter.buffer));
  const offset = mac.getUint8(19) & 15;
  return String((mac.getUint32(offset) & 0x7fffffff) % 1000000).padStart(6, '0');
}
// The time step a code belongs to (half a minute of clock drift either way), or null. Steps up to
// lastStep were already used: a code works once.
export async function totpStep(secret, code, lastStep = 0, now = Date.now()) {
  const current = Math.floor(now / 1000 / STEP_SECONDS);
  let found = null;
  for (const step of [current - 1, current, current + 1]) if (sameText(await totp(secret, step), code) && step > lastStep) found = step;
  return found;
}
export const totpUri = secret => `otpauth://totp/KavPop:Admin?secret=${secret}&issuer=KavPop`;

const cleanBackup = code => String(code ?? '').toUpperCase().replace(/[^A-Z2-7]/g, '');
const hashBackup = code => createHash('sha256').update(`kavpop-backup:${cleanBackup(code)}`).digest('base64url');
// 50 random bits each, so a plain hash is enough to store them.
export function newBackupCodes() {
  const codes = Array.from({ length: BACKUP_CODES }, () => base32(crypto.getRandomValues(new Uint8Array(7))).slice(0, 10).replace(/^(.{5})/, '$1-'));
  return { codes, hashes: codes.map(hashBackup) };
}
// The hashes left after using this code, or null when it is not one of them.
export function useBackupCode(hashes, code) {
  if (cleanBackup(code).length !== 10) return null;
  const hash = hashBackup(code), left = hashes.filter(h => !sameText(h, hash));
  return left.length < hashes.length ? left : null;
}
export const isDigitCode = code => /^\d{6}$/.test(code);
export const cleanCode = code => typeof code === 'string' && code.length <= 40 ? code.replace(/[\s-]/g, '') : '';
export const callCode = () => {
  // Rejection sampling keeps every code equally likely.
  let n; do { n = crypto.getRandomValues(new Uint32Array(1))[0]; } while (n >= 4294000000);
  return String(n % 1000000).padStart(6, '0');
};

// "050-123 4567" with country code 972 -> "972501234567". A number typed with + or 00 has its own country code.
export function savedPhone(dial, text) {
  const typed = String(text ?? '').trim(), digits = typed.replace(/\D/g, '');
  requireThat(/^\+?[\d ().-]{5,24}$/.test(typed), 'Enter a valid phone number.');
  let full;
  if (typed.startsWith('+')) full = digits;
  else if (digits.startsWith('00')) full = digits.slice(2);
  else {
    dial = String(dial ?? '').replace(/\D/g, '');
    requireThat(/^\d{1,3}$/.test(dial), 'Start the phone number with + and the country code.');
    full = dial === '1' && digits.length === 11 && digits[0] === '1' ? digits : dial + digits.replace(/^0/, '');
  }
  // "+972 (0)50..." is often written with the extra 0.
  full = full.replace(/^(972|44|33)0/, '$1');
  requireThat(/^[1-9]\d{8,14}$/.test(full), 'Enter a valid phone number.');
  return full;
}
// The caller's number in the same form, or null when it is hidden, not a phone number, or the
// phone network says the caller ID could not be confirmed. Caller ID can be faked where networks do
// not sign it, so it only counts together with the password (cloud/hub.mjs, codeForCall).
export function callerDigits(call, to = '') {
  const from = String(call?.from ?? '').trim();
  if (!/^\+?[\d ().-]{7,24}$/.test(from)) return null;
  const level = String(call.shaken_stir_attestation ?? '').toUpperCase();
  if (level === 'C' || (/^[AB]$/.test(level) && call.shaken_stir_validated === false)) return null;
  let digits = from.replace(/\D/g, '');
  // A few Israeli carriers send the local form (05...).
  if (!from.startsWith('+') && /^0[1-9]/.test(digits) && String(to).replace(/\D/g, '').startsWith('972')) digits = `972${digits.slice(1)}`;
  return /^[1-9]\d{8,14}$/.test(digits) ? digits : null;
}
