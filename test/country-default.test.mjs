// The language a visitor starts in, by country (Hebrew in Israel, English elsewhere), what
// keeps a visitor's own choice, and that search engines still reach every language.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import vm from 'node:vm';
import { languageFor } from '../cloud/common.mjs';

process.env.MAINT_KEY = 'test-maint-key';
const { start } = await import('../host/server.mjs');
const source = fs.readFileSync(new URL('../public/lang.js', import.meta.url), 'utf8');
const MAIN = 'partyline.player.language', SECOND = 'kavpop.language.second';

// Opens a page with this browser storage and returns what lang.js decided.
function open(dataset, store = new Map()) {
  let went = null;
  const ctx = { window: {}, document: { documentElement: { dataset } }, location: { search: '?a=1', hash: '', replace: to => { went = to; } }, localStorage: { getItem: k => store.get(k) ?? null, setItem: (k, v) => store.set(k, v) } };
  vm.runInNewContext(source, ctx);
  return { L: ctx.window.KPLang, store, went };
}

test('Hebrew in Israel, English in every other country', () => {
  assert.equal(languageFor('IL'), 'he');
  assert.equal(languageFor('PS'), 'he');
  for (const c of ['US', 'GB', 'FR', 'CA', 'XX', 'T1']) assert.equal(languageFor(c), 'en', c);
  assert.equal(languageFor(null), 'he', 'a local run has no country');
});

test('the server marks its pages with the country and keeps one address per language', async () => {
  const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'kk-country-'));
  const { server, url } = await start({ port: 0, dataDir });
  const get = (p, country, headers = {}) => fetch(url + p, { redirect: 'manual', headers: { 'cf-ipcountry': country, ...headers } });
  const html = async (...args) => (await get(...args)).text();
  try {
    assert.match(await html('/', 'IL'), /<html data-default-lang="he" data-home-auto lang="he"/);
    const us = await html('/', 'US');
    assert.match(us, /<html data-default-lang="en" data-home-auto lang="en"/);
    assert.match(us, /<link rel="canonical" href="https:\/\/kavpop.com\/en">/);
    // A crawler from any country gets the same page, never a redirect.
    for (const lang of ['he', 'en', 'yi', 'fr']) for (const country of ['US', 'IL']) {
      const response = await get(`/${lang}`, country), body = await response.text();
      assert.equal(response.status, 200);
      assert.match(body, new RegExp(` lang="${lang}" dir="\\w+" data-home-lang="${lang}"`));
      assert.ok(body.includes(`<link rel="canonical" href="https://kavpop.com/${lang}">`));
      assert.doesNotMatch(body, /data-home-auto/);
    }
    assert.equal((await get('/he/', 'US')).headers.get('location'), '/he');
    assert.match(await html('/plans', 'US'), /data-default-lang="en"/);
    assert.match(await html('/login', 'IL'), /data-default-lang="he"/);
    // Never "not changed": the same file differs by country.
    const first = await get('/plans', 'IL');
    assert.equal(first.headers.get('etag'), null);
    const file = await get('/plans.html', 'IL');
    assert.equal((await get('/plans', 'US', { 'if-none-match': file.headers.get('etag') })).status, 200);
  } finally { await new Promise(done => { server.close(done); server.closeAllConnections?.(); }); fs.rmSync(dataDir, { recursive: true, force: true }); }
});

test('a new visitor starts in the language of their country, and nothing is saved for them', () => {
  assert.equal(open({ defaultLang: 'en' }).L.primary, 'en');
  assert.equal(open({ defaultLang: 'en' }).L.secondary, null);
  assert.equal(open({ defaultLang: 'he' }).L.primary, 'he');
  const home = open({ defaultLang: 'en', homeAuto: '', homeLang: 'en' });
  assert.equal(home.L.primary, 'en'); assert.equal(home.went, null); assert.equal(home.store.size, 0);
});

test('a chosen language is kept, also Hebrew outside Israel', () => {
  const { L, store } = open({ defaultLang: 'en' });
  L.setPrimary('he');
  assert.equal(open({ defaultLang: 'en' }, store).L.primary, 'he');
  assert.equal(open({ defaultLang: 'en', homeAuto: '', homeLang: 'en' }, store).went, '/he?a=1');
  // Opening a language's own page, from Google or a link, counts too.
  const visit = open({ defaultLang: 'en', homeLang: 'he' });
  assert.equal(visit.went, null);
  assert.equal(open({ defaultLang: 'en' }, visit.store).L.primary, 'he');
});

test('settings saved before this: only a real choice of Hebrew counts', () => {
  assert.equal(open({ defaultLang: 'en' }, new Map([[MAIN, 'he']])).L.primary, 'en', 'saved by just opening the old home page');
  assert.equal(open({ defaultLang: 'en' }, new Map([[MAIN, 'he'], [SECOND, 'en']])).L.primary, 'he');
  assert.equal(open({ defaultLang: 'he' }, new Map([[MAIN, 'fr']])).L.primary, 'fr');
});
