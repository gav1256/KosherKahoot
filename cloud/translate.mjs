// Google Translate for the online version (Worker and the Oracle VM host).
// Set one of these secrets to turn translation on:
//   GOOGLE_TRANSLATE_API_KEY         a Google Cloud API key with Cloud Translation API allowed
//   GOOGLE_TRANSLATION_CREDENTIALS   a service account's JSON key (Cloud Translation API User)
// With neither set, translation is off: the host's "Suggest missing translations"
// button is hidden and submitted questions keep only the language they were sent in.
// (The old Workers AI model gave poor Hebrew, so it is no longer used.)
import { AppError, requireThat } from '../lib/store.mjs';
import { createTranslator } from '../lib/translation.mjs';

const LANGS = ['en', 'he'];

// Google returns HTML entities for some characters even with format=text in a few cases.
const unescape = text => text.replace(/&(#39|quot|amp|lt|gt);/g, (_, name) => ({ '#39': "'", quot: '"', amp: '&', lt: '<', gt: '>' })[name]);

async function viaKey(key, texts, source, target, fetchImpl) {
  let response;
  try {
    response = await fetchImpl(`https://translation.googleapis.com/language/translate/v2?key=${encodeURIComponent(key)}`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, redirect: 'error', signal: AbortSignal.timeout(8000),
      body: JSON.stringify({ q: texts, source, target, format: 'text' })
    });
  } catch {
    throw new AppError('Could not reach Google Translate. Please try again.', 503);
  }
  if (response.status === 429) throw new AppError('Google Translate quota was reached. Try again later.', 429);
  if ([400, 401, 403].includes(response.status)) throw new AppError('Google Translate access was rejected. Check the API key and that Cloud Translation API is enabled.', 503);
  requireThat(response.ok, 'Google Translate is temporarily unavailable.', 502);
  const body = await response.json().catch(() => ({}));
  const list = body?.data?.translations;
  requireThat(Array.isArray(list) && list.length === texts.length && list.every(item => typeof item?.translatedText === 'string' && item.translatedText.trim()), 'Google Translate returned an unexpected response.', 502);
  return list.map(item => unescape(item.translatedText.trim()));
}

// Returns translate({ items: [{ source, text }] }) -> string[] (the same shape the
// local server's lib/translation.mjs uses), or null when no Google secret is set.
export function googleTranslate(env, fetchImpl = (...args) => globalThis.fetch(...args)) {
  if (env.GOOGLE_TRANSLATION_CREDENTIALS) return createTranslator({ loadCredentials: async () => env.GOOGLE_TRANSLATION_CREDENTIALS, fetchImpl });
  const key = String(env.GOOGLE_TRANSLATE_API_KEY ?? '').trim();
  if (!key) return null;
  return async function translate(input) {
    requireThat(Array.isArray(input?.items) && input.items.length >= 1 && input.items.length <= 50, 'Send between one and fifty quiz fields.');
    const items = input.items.map(item => {
      requireThat(LANGS.includes(item?.source) && typeof item.text === 'string' && item.text.trim().length > 0 && item.text.length <= 2000, 'Provide English or Hebrew text for each quiz field.');
      return { source: item.source, text: item.text.trim() };
    });
    requireThat(items.reduce((total, item) => total + item.text.length, 0) <= 20000, 'Too much text for one translation request.');
    const out = Array(items.length);
    await Promise.all(LANGS.map(async source => {
      const indices = items.flatMap((item, index) => item.source === source ? [index] : []);
      if (!indices.length) return;
      const result = await viaKey(key, indices.map(index => items[index].text), source, source === 'en' ? 'he' : 'en', fetchImpl);
      indices.forEach((index, offset) => { out[index] = result[offset]; });
    }));
    return out;
  };
}
