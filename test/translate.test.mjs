import test from 'node:test';
import assert from 'node:assert/strict';
import { googleTranslate } from '../cloud/translate.mjs';

const fakeGoogle = calls => async (url, options) => {
  const body = JSON.parse(options.body);
  calls.push({ url, body });
  return new Response(JSON.stringify({ data: { translations: body.q.map(text => ({ translatedText: `${body.target}:${text} &#39;x&#39;` })) } }), { status: 200 });
};

test('translation is off without a Google secret', () => {
  assert.equal(googleTranslate({}), null);
  assert.equal(googleTranslate({ GOOGLE_TRANSLATE_API_KEY: '  ' }), null);
});

test('API key translation groups by language and keeps order', async () => {
  const calls = [];
  const translate = googleTranslate({ GOOGLE_TRANSLATE_API_KEY: 'k' }, fakeGoogle(calls));
  const out = await translate({ items: [{ source: 'en', text: 'Hello' }, { source: 'he', text: 'שלום' }, { source: 'en', text: 'Bye ' }] });
  assert.deepEqual(out, ["he:Hello 'x'", "en:שלום 'x'", "he:Bye 'x'"]);
  assert.equal(calls.length, 2);
  assert.match(calls[0].url, /translation\.googleapis\.com\/language\/translate\/v2\?key=k/);
  assert.deepEqual(calls.find(c => c.body.source === 'en').body.q, ['Hello', 'Bye']);
});

test('a rejected key gives a clear error', async () => {
  const translate = googleTranslate({ GOOGLE_TRANSLATE_API_KEY: 'k' }, async () => new Response('{}', { status: 403 }));
  await assert.rejects(translate({ items: [{ source: 'en', text: 'Hi' }] }), /access was rejected/);
});

test('submitted questions: only blank sides are filled, numbers skipped', async () => {
  const { register } = await import('node:module');
  register('../host/cf-loader.mjs', import.meta.url);
  const { translateMissing } = await import('../cloud/hub.mjs');
  const q = { text: 'Who lit it?', textHe: '', answers: ['Moshe', '1948', 'אהרן', 'Dan'], answersHe: ['', '', 'אהרן', 'דן'], correctIndex: 0, seconds: 20 };
  assert.equal(await translateMissing(null, q), q);
  const seen = [];
  const out = await translateMissing(async ({ items }) => { seen.push(...items); return items.map(i => `T(${i.text})`); }, q);
  assert.deepEqual(seen.map(i => i.text), ['Who lit it?', 'Moshe']);
  assert.equal(out.textHe, 'T(Who lit it?)');
  assert.deepEqual(out.answersHe, ['T(Moshe)', '', 'אהרן', 'דן']);
  assert.equal(out.translated, true);
  const failed = await translateMissing(async () => { throw new Error('down'); }, q);
  assert.equal(failed.translated, undefined);
});
