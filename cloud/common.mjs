import qrcode from '../vendor/qrcode.mjs';
import { AppError, requireThat } from '../lib/store.mjs';

export const imageTypes = { png: 'image/png', jpg: 'image/jpeg', webp: 'image/webp', gif: 'image/gif' };
const extensions = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp', 'image/gif': 'gif' };
export const MAX_IMAGE_BYTES = 8 * 1024 * 1024;

export function json(status, body, headers = {}) {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json; charset=utf-8', ...headers } });
}
// The language a visitor sees until they choose one, by country (Cloudflare's two letters): Hebrew in
// Israel, and in the Palestinian areas where Israeli connections are sometimes placed; English everywhere
// else. No country at all (a local run) keeps Hebrew.
export function languageFor(country) {
  const c = String(country ?? '').trim().toUpperCase();
  return !c || c === 'IL' || c === 'PS' ? 'he' : 'en';
}
export function errorResponse(error) {
  const known = error instanceof AppError;
  if (!known) console.error(error?.stack || String(error));
  return json(known ? error.status : 500, { error: known ? error.message : 'The server could not complete this request.' });
}
export async function readJson(request, limit = 1024 * 1024) {
  requireThat(request.headers.get('content-type')?.split(';')[0].trim() === 'application/json', 'Use application/json.', 415);
  const raw = await request.text();
  requireThat(raw.length <= limit, 'Request is too large.', 413);
  let value;
  try { value = JSON.parse(raw); } catch { throw new AppError('Invalid JSON.'); }
  requireThat(value && typeof value === 'object' && !Array.isArray(value), 'A JSON object is required.');
  return value;
}
export function qrSvgFor(joinUrl) {
  const qr = qrcode(0, 'M');
  qr.addData(joinUrl, 'Byte'); qr.make();
  return qr.createSvgTag({ cellSize: 6, margin: 24, scalable: true });
}
// Checks an uploaded picture and saves it in the shared picture store.
// slug: the game it was uploaded for; the picture is deleted with that game only.
// Returns its permanent /uploads/<uuid>.<ext> address.
export async function storeImage(env, input, slug) {
  const ext = Object.hasOwn(extensions, input?.type) ? extensions[input.type] : null;
  requireThat(ext && typeof input.data === 'string' && input.data.length > 0 && input.data.length <= Math.ceil(MAX_IMAGE_BYTES / 3) * 4 && input.data.length % 4 === 0 && /^[A-Za-z0-9+/]*={0,2}$/.test(input.data), 'Choose a PNG, JPEG, WebP or GIF image up to 8 MB.');
  const bytes = Buffer.from(input.data, 'base64');
  requireThat(bytes.length > 0 && bytes.length <= MAX_IMAGE_BYTES, 'Image is too large.', 413);
  const matches = ext === 'png' ? bytes.subarray(0, 8).equals(Buffer.from('89504e470d0a1a0a', 'hex')) : ext === 'jpg' ? bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255 : ext === 'webp' ? bytes.toString('ascii', 0, 4) === 'RIFF' && bytes.toString('ascii', 8, 12) === 'WEBP' : /^GIF8[79]a$/.test(bytes.toString('ascii', 0, 6));
  requireThat(matches, 'Image contents do not match the selected type.');
  const name = `${crypto.randomUUID()}.${ext}`;
  const hub = env.HUB.get(env.HUB.idFromName('hub'));
  const response = await hub.fetch(`https://hub/images/${name}?game=${encodeURIComponent(slug)}`, { method: 'PUT', body: bytes, headers: { 'Content-Type': input.type } });
  requireThat(response.ok, 'Could not save the image.', 500);
  return { url: `/uploads/${name}` };
}
