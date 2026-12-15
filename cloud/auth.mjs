// Passwords and signed sign-in cookies.
const enc = new TextEncoder();
const b64 = bytes => Buffer.from(bytes).toString('base64url');
const ITERATIONS = 100000; // the most Workers allows for PBKDF2

export async function hashPassword(password, salt = b64(crypto.getRandomValues(new Uint8Array(16)))) {
  const key = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: enc.encode(salt), iterations: ITERATIONS }, key, 256);
  return `pbkdf2$${ITERATIONS}$${salt}$${b64(new Uint8Array(bits))}`;
}
export async function checkPassword(password, stored) {
  const [kind, , salt, expected] = String(stored ?? '').split('$');
  if (kind !== 'pbkdf2' || !salt || !expected) return false;
  const actual = (await hashPassword(password, salt)).split('$')[3];
  return sameText(actual, expected);
}
export function sameText(a, b) {
  const x = enc.encode(String(a)), y = enc.encode(String(b));
  return x.length === y.length && crypto.subtle.timingSafeEqual(x, y);
}

export async function hmac(secret, text) {
  const key = await crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return b64(new Uint8Array(await crypto.subtle.sign('HMAC', key, enc.encode(text))));
}
// Cookie value: <subject>.<expires>.<signature>, signed for one purpose (admin, user, guest).
export async function signValue(secret, purpose, subject, seconds) {
  const expires = Date.now() + seconds * 1000;
  return `${subject}.${expires}.${await hmac(secret, `${purpose}.${subject}.${expires}`)}`;
}
export async function readSigned(secret, purpose, value) {
  const parts = String(value ?? '').split('.');
  if (parts.length !== 3) return null;
  const [subject, expires, signature] = parts;
  if (!/^[A-Za-z0-9_-]{1,80}$/.test(subject) || !/^\d{10,13}$/.test(expires) || Number(expires) < Date.now()) return null;
  return sameText(await hmac(secret, `${purpose}.${subject}.${expires}`), signature) ? subject : null;
}
export function readCookie(request, name) {
  return request.headers.get('cookie')?.split(';').map(v => v.trim()).find(v => v.startsWith(`${name}=`))?.slice(name.length + 1) ?? null;
}
export function cookie(name, value, maxAge, secure) {
  return `${name}=${value}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${secure ? '; Secure' : ''}`;
}
