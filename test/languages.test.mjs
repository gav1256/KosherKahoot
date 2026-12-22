import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const read = f => readFileSync(new URL(`../public/${f}`, import.meta.url), 'utf8');
function loadLang() {
  const store = new Map();
  const ctx = { window: {}, document: { documentElement: { dataset: {} } }, location: { replace() {} }, localStorage: { getItem: k => store.get(k) ?? null, setItem: (k, v) => store.set(k, v) } };
  vm.runInNewContext(read('lang.js'), ctx);
  return ctx.window.KPLang;
}

test('every fixed Hebrew/English pair on the public pages has Yiddish and French', () => {
  const L = loadLang(), missing = [];
  // Calls like bi('עברית', 'English') or pair(...) or btn(href, ['עברית', 'English']).
  const pairRe = /'((?:[^'\\]|\\.)*[֐-׿](?:[^'\\]|\\.)*)',\s*(['"])((?:(?!\2)[^\\]|\\.)*)\2\s*[\])]/g;
  for (const f of ['site.js', 'home.js', 'games.js', 'plans.js', 'login.js', 'two-step.js', 'submit.js', 'suggest.js']) {
    for (const [, he, , en] of read(f).matchAll(pairRe)) {
      if (!L.YI[he]) missing.push(`${f} yi: ${he}`);
      if (en && !L.FR[en.replace(/\\'/g, "'")]) missing.push(`${f} fr: ${en}`);
    }
  }
  assert.deepEqual(missing, []);
});

test('main and second language lines', () => {
  const L = loadLang();
  assert.equal(L.primary, 'he'); assert.equal(L.secondary, 'en');
  assert.deepEqual([...L.lines('מחירים', 'Prices').map(x => x.text)], ['מחירים', 'Prices']);
  assert.equal(L.text('yi', 'מחירים', 'Prices'), 'פרייזן');
  assert.equal(L.text('fr', 'מחירים', 'Prices'), 'Tarifs');
  assert.equal(L.text('yi', 'שם משחק', 'Game name'), 'שם משחק', 'user text falls back to Hebrew');
});

test('the host screens have Yiddish and French for every line, with the same placeholders', () => {
  const ctx = { globalThis: {} }; ctx.globalThis = ctx;
  vm.runInNewContext(read('i18n-more.js') + read('i18n.js'), ctx);
  const he = read('i18n.js').match(/const he = \{([\s\S]*?)\n  \};/)[1];
  const keys = Object.keys(vm.runInNewContext(`({${he}})`));
  const { yi, fr } = ctx.PartyLineI18nMore;
  const ph = s => (s.match(/\{\w+\}/g) || []).sort().join();
  for (const k of keys) { assert.ok(yi[k] && fr[k], k); assert.equal(ph(yi[k]), ph(k)); assert.equal(ph(fr[k]), ph(k)); }
  assert.equal(ctx.PartyLineI18n.translate('fr', 'Next question'), 'Question suivante');
});
