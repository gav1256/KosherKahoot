// Stand-in for the Workers AI binding (env.AI) that the online version uses to
// fill in the missing language (Hebrew <-> English). Off Cloudflare it uses one of:
//   GOOGLE_TRANSLATE_API_KEY                       Google Cloud Translation (Basic v2) with an API key
//   CLOUDFLARE_ACCOUNT_ID + CLOUDFLARE_AI_TOKEN    the same Cloudflare model, over its REST API
// With neither set there is no env.AI: suggestions say translation is not set up,
// and submitted questions keep whatever language they were sent in.
const MODEL = '@cf/meta/m2m100-1.2b';

export function translationBinding(env) {
  if (env.GOOGLE_TRANSLATE_API_KEY) return { kind: 'google', run: (model, input) => google(env.GOOGLE_TRANSLATE_API_KEY, input) };
  if (env.CLOUDFLARE_ACCOUNT_ID && env.CLOUDFLARE_AI_TOKEN) return { kind: 'cloudflare', run: (model, input) => cloudflare(env, model || MODEL, input) };
  return null;
}

async function google(key, { text, source_lang, target_lang }) {
  const response = await fetch(`https://translation.googleapis.com/language/translate/v2?key=${encodeURIComponent(key)}`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, signal: AbortSignal.timeout(8000),
    body: JSON.stringify({ q: [text], source: source_lang, target: target_lang, format: 'text' })
  });
  const body = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(`Google Translate: ${response.status} ${body?.error?.message ?? ''}`.trim());
  return { translated_text: body?.data?.translations?.[0]?.translatedText ?? '' };
}

async function cloudflare(env, model, input) {
  const response = await fetch(`https://api.cloudflare.com/client/v4/accounts/${encodeURIComponent(env.CLOUDFLARE_ACCOUNT_ID)}/ai/run/${model}`, {
    method: 'POST', headers: { Authorization: `Bearer ${env.CLOUDFLARE_AI_TOKEN}`, 'Content-Type': 'application/json' }, signal: AbortSignal.timeout(15000),
    body: JSON.stringify(input)
  });
  const body = await response.json().catch(() => ({}));
  if (!response.ok || !body?.success) throw new Error(`Workers AI: ${response.status} ${body?.errors?.[0]?.message ?? ''}`.trim());
  return body.result;
}
