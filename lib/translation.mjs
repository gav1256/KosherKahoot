import fs from 'node:fs/promises';
import { sign } from 'node:crypto';
import { AppError, requireThat } from './store.mjs';

const tokenEndpoint = 'https://oauth2.googleapis.com/token';
const scope = 'https://www.googleapis.com/auth/cloud-translation';
const encode = value => Buffer.from(JSON.stringify(value)).toString('base64url');

export function createTranslator({ credentialsPath, loadCredentials, fetchImpl = globalThis.fetch, now = Date.now }) {
  let cachedAuth;

  async function request(url, options) {
    let response;
    try {
      response = await fetchImpl(url, { ...options, redirect: 'error', signal: AbortSignal.timeout(8000) });
    } catch {
      throw new AppError('Could not reach Google Translate. Check the internet connection and try again.', 503);
    }
    if (response.status === 429) throw new AppError('Google Translate quota was reached. Try again later.', 429);
    if ([400, 401, 403].includes(response.status)) {
      cachedAuth = undefined;
      throw new AppError('Google Translate access was rejected. Check the credential, API, and billing setup.', 503);
    }
    requireThat(response.ok, 'Google Translate is temporarily unavailable.', 502);
    try { return await response.json(); }
    catch { throw new AppError('Google Translate returned an unexpected response.', 502); }
  }

  async function authenticate() {
    if (cachedAuth && cachedAuth.expiresAt > now() + 60000) return cachedAuth;
    let credentials, assertion;
    try {
      const text = loadCredentials ? await loadCredentials() : await fs.readFile(credentialsPath, 'utf8');
      if (!text) throw Object.assign(new Error('Missing credential'), { code: 'ENOENT' });
      credentials = JSON.parse(text);
      const { type, project_id, client_email, private_key } = credentials;
      if (type !== 'service_account' || !/^[a-z][a-z0-9-]{4,28}[a-z0-9]$/.test(project_id) || typeof client_email !== 'string' || typeof private_key !== 'string') throw new Error('Invalid credential');
      const iat = Math.floor(now() / 1000);
      const unsigned = `${encode({ alg: 'RS256', typ: 'JWT' })}.${encode({ iss: client_email, aud: tokenEndpoint, scope, iat, exp: iat + 3600 })}`;
      assertion = `${unsigned}.${sign('RSA-SHA256', Buffer.from(unsigned), private_key).toString('base64url')}`;
    } catch (error) {
      if (error.code === 'ENOENT') throw new AppError('Google Translate is not set up yet. Add the Google Cloud credential to enable suggestions.', 503);
      throw new AppError('The Google Translate credential is invalid or unreadable.', 503);
    }
    const result = await request(tokenEndpoint, { method: 'POST', body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion }) });
    requireThat(typeof result?.access_token === 'string' && Number.isFinite(result.expires_in), 'Google Translate returned an unexpected response.', 502);
    cachedAuth = { token: result.access_token, project: credentials.project_id, expiresAt: now() + result.expires_in * 1000 };
    return cachedAuth;
  }

  return async function translate(input) {
    requireThat(Array.isArray(input?.items) && input.items.length >= 1 && input.items.length <= 6, 'Send between one and six quiz fields.');
    const items = input.items.map(item => {
      requireThat(['en', 'he'].includes(item?.source) && typeof item.text === 'string' && item.text.trim().length > 0 && item.text.length <= 2000, 'Provide English or Hebrew text for each quiz field.');
      return { source: item.source, text: item.text.trim() };
    });
    requireThat(items.reduce((total, item) => total + item.text.length, 0) <= 3500, 'Too much text for one translation request.');
    const { token, project } = await authenticate();
    const suggestions = Array(items.length);
    await Promise.all([...new Set(items.map(item => item.source))].map(async source => {
      const indices = items.flatMap((item, index) => item.source === source ? [index] : []);
      const result = await request(`https://translation.googleapis.com/v3/projects/${project}/locations/global:translateText`, {
        method: 'POST', headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ contents: indices.map(index => items[index].text), mimeType: 'text/plain', sourceLanguageCode: source, targetLanguageCode: source === 'en' ? 'he' : 'en' })
      });
      requireThat(result?.translations?.length === indices.length && result.translations.every(item => typeof item?.translatedText === 'string' && item.translatedText.trim()), 'Google Translate returned an unexpected response.', 502);
      indices.forEach((index, offset) => { suggestions[index] = result.translations[offset].translatedText; });
    }));
    return suggestions;
  };
}
