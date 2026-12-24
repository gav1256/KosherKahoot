'use strict';
// Small helpers shared by the online pages.
window.Site = (() => {
  const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  // Languages: the main one (big line, page direction) and an optional second one
  // (small line under it), from lang.js. Text is given as (Hebrew, English[, Yiddish,
  // French]); see lang.js for the Yiddish and French dictionaries.
  const L = window.KPLang;
  const tx = (he, en, yi, fr) => L.text(L.primary, he, en, yi, fr);
  const span = (line, cls = '') => `<span${cls ? ` class="${cls}"` : ''} lang="${line.lang}" dir="${line.dir}">${esc(line.text)}</span>`;
  // A heading or label: the main line bigger, the second line small under it.
  const bi = (he, en, yi, fr, tag = 'span') => { const [a, b] = L.lines(he, en, yi, fr); return `<${tag} class="bi">${a ? span(a, 'he') : ''}${b ? span(b, 'en') : ''}</${tag}>`; };
  // The lines of a button or link.
  const pair = (he, en, yi, fr) => { const [a, b] = L.lines(he, en, yi, fr); return `${a ? span(a) : ''}${b ? span(b, 'en') : ''}`; };
  // Plain text for an alert or a title: the main line, then " · " and the second.
  const plain = (he, en, yi, fr) => L.lines(he, en, yi, fr).map(x => x.text).join(' · ');
  // Kept for older callers.
  const heOrYi = he => L.text(L.primary === 'yi' ? 'yi' : 'he', he, '');
  const enOrFr = en => L.text(L.primary === 'fr' ? 'fr' : 'en', '', en);
  const enLang = () => L.primary === 'fr' ? 'fr' : 'en';
  const yiddish = L.primary === 'yi', french = L.primary === 'fr';
  // Two dropdowns in the top bar: main language, and second language (or none).
  function languageSwitch() {
    const opt = (k, on) => `<option value="${k}" lang="${k}" data-sub="${k === 'en' ? '' : L.NAMES[k][1]}" ${on ? 'selected' : ''}>${L.NAMES[k][0]}</option>`;
    const label = (he, en) => esc(plain(he, en));
    // The visible label: the main language's line, then the second language's line under it.
    const shown = (he, en) => L.lines(he, en).map(x => span(x)).join('');
    return `<label class="lang-switch"><span class="lang-label">${shown('שפה ראשית', 'Main language')}</span><select id="lang-switch" aria-label="${label('שפה ראשית', 'Main language')}">${L.LANGS.map(k => opt(k, k === L.primary)).join('')}</select></label>`
      + `<label class="lang-switch"><span class="lang-label">${shown('שפה שנייה', 'Second language')}</span><select id="lang-switch-2" aria-label="${label('שפה שנייה', 'Second language')}"><option value="none" ${L.secondary ? '' : 'selected'}>${esc(tx('בלי', 'None'))}</option>${L.LANGS.filter(k => k !== L.primary).map(k => opt(k, k === L.secondary)).join('')}</select></label>`;
  }
  document.addEventListener('change', event => {
    if (event.target.id === 'lang-switch') {
      const value = event.target.value;
      L.setPrimary(value);
      // On the home page, go to that language's own address; elsewhere just redraw.
      if (L.homeLang && L.HOME_PATHS[value]) location.href = `${L.HOME_PATHS[value]}${location.search}`; else location.reload();
    } else if (event.target.id === 'lang-switch-2') { L.setSecondary(event.target.value); location.reload(); }
  });
  async function api(path, body, method = body === undefined ? 'GET' : 'POST') {
    // A sign-up or a purchase carries the tab's landing page (public/stats.js), so it counts for its campaign.
    if (['/api/account/signup', '/api/account/signup/verify', '/api/buy'].includes(path) && body && typeof body === 'object' && window.KavStats) body = { ...body, landing: window.KavStats.landing() };
    const response = await fetch(path, { method, cache: 'no-store', headers: body === undefined ? {} : { 'Content-Type': 'application/json' }, body: body === undefined ? undefined : JSON.stringify(body) });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) { const error = new Error(data.error || `Error ${response.status}`); error.status = response.status; throw error; }
    return data;
  }
  // The site's name (one place to change it).
  const BRAND = { he: 'קו פופ!', en: 'KavPop!' };
  // KavPop! wordmark: קו פופ! on top, KavPop! under it; the ! is teal like the logo.
  const logo = (size = '') => `<span class="kp-logo ${size}"><span class="kp-he" lang="he">קו <b>פופ<i>!</i></b></span><span class="kp-en" lang="en"><bdi>Kav<b>Pop<i>!</i></b></bdi></span></span>`;
  function top(links = '') {
    return `<header class="top"><a class="brand kp-brand" href="/" aria-label="${BRAND.en}"><img class="kp-icon" src="/favicon.svg" alt="">${logo('kp-small')}</a><nav>${links}${languageSwitch()}${window.KavPopTheme ? window.KavPopTheme.button() : ''}<span id="acct"></span></nav></header>`;
  }
  // Fills the account corner of the top bar: sign in, or the signed-in email and sign out.
  let mePromise = null;
  const me = () => (mePromise ??= api('/api/me').catch(() => ({})));
  async function account() {
    const box = document.getElementById('acct'); if (!box) return;
    const m = await me();
    const link = (href, he, en) => `<a href="${esc(href)}">${pair(he, en)}</a>`;
    box.innerHTML = m.user || m.admin
      ? `${link('/games', 'המשחקים שלי', 'My games')}<button type="button" id="signout">${pair('יציאה', 'Sign out')}</button>`
      : `${m.guest ? link('/games', 'המשחק שלי', 'My game') : ''}${link('/login', 'כניסה', 'Sign in')}`;
    document.getElementById('signout')?.addEventListener('click', async () => { await api('/api/logout', {}); location.href = '/'; });
  }
  new MutationObserver(() => { const box = document.getElementById('acct'); if (box && !box.dataset.done) { box.dataset.done = '1'; account(); } }).observe(document.documentElement, { childList: true, subtree: true });
  // Footer with the terms, privacy and support links on the public pages (not on game screens).
  function footer() {
    const link = (href, he, en) => `<a href="${href}">${L.lines(he, en).map(x => span(x)).join(' · ')}</a>`;
    return `<footer class="site-foot">${link('/terms', 'תנאי שימוש', 'Terms')}${link('/privacy', 'פרטיות', 'Privacy')}${link('/suggest', 'הצעות', 'Suggestions').replace('<a ', '<a data-track="suggest" data-track-label="footer" ')}<a href="mailto:support@kavpop.com" dir="ltr">support@kavpop.com</a><span dir="ltr">© ${new Date().getFullYear()} Kav LLC</span>${link('https://callkav.com', 'גם שלנו', 'Also by us: CallKav')}</footer>`;
  }
  // Short "you agree" line for sign-up ('signup') and checkout ('pay').
  const AGREE = {
    he: { pay: 'בתשלום אתם מסכימים', signup: 'בפתיחת חשבון אתם מסכימים', terms: 'לתנאי השימוש', and: 'ו', privacy: 'למדיניות הפרטיות' },
    en: { pay: 'By paying you agree to the', signup: 'By creating an account you agree to the', terms: 'Terms of Service', and: ' and ', privacy: 'Privacy Policy' },
    yi: { pay: 'מיטן צאלן זענט איר מסכים צו די', signup: 'מיטן עפענען א חשבון זענט איר מסכים צו די', terms: 'באנוץ־תנאים', and: ' און צו דער ', privacy: 'פריוואטקייט־פאליסי' },
    fr: { pay: 'En payant, vous acceptez les', signup: 'En créant un compte, vous acceptez les', terms: 'Conditions d’utilisation', and: ' et la ', privacy: 'Politique de confidentialité' },
  };
  const agree = kind => {
    kind = kind === 'signup' || /חשבון|account/.test(kind) ? 'signup' : 'pay';
    const one = (lang, cls) => { const t = AGREE[lang]; return `<span${cls} lang="${lang}" dir="${L.dir(lang)}">${esc(t[kind])} <a href="/terms">${esc(t.terms)}</a>${esc(t.and)}<a href="/privacy">${esc(t.privacy)}</a>.</span>`; };
    return `<p class="hint agree">${one(L.primary, '')}${L.secondary ? ` ${one(L.secondary, ' class="en"')}` : ''}</p>`;
  };
  if (['/', '/home', '/he', '/en', '/yi', '/fr', '/games', '/games/', '/plans', '/plans/', '/login', '/terms', '/privacy', '/suggest'].includes(location.pathname)) {
    document.addEventListener('DOMContentLoaded', () => { if (!document.querySelector('.site-foot')) document.body.insertAdjacentHTML('beforeend', footer()); });
  }
  // Prices come in the visitor's own currency (by country); the switch on the prices page
  // and next to the passes picks another, remembered in this browser.
  const CURRENCY_KEY = 'kp-currency', SIGNS = { ILS: '₪', USD: '$', GBP: '£' };
  const pricing = () => { let c = null; try { c = localStorage.getItem(CURRENCY_KEY); } catch { /* storage blocked */ } return api(`/api/pricing${c ? `?currency=${encodeURIComponent(c)}` : ''}`); };
  const setCurrency = c => { try { localStorage.setItem(CURRENCY_KEY, c); } catch { /* storage blocked */ } };
  const currencySwitch = (currencies, current) => currencies?.length > 1 ? `<div class="tabs seg currency" role="group" aria-label="${esc(plain('מטבע', 'Currency'))}">${currencies.map(c => `<button type="button" data-currency="${esc(c)}" class="${c === current ? 'on' : ''}" aria-pressed="${c === current}"><span dir="ltr">${esc(`${SIGNS[c] ?? ''} ${c}`.trim())}</span></button>`).join('')}</div>` : '';
  // The same sum as phonesPrice in cloud/plans.mjs, to show the price while choosing; the server sets the real one.
  const phonesPrice = (p, count, included = 0) => {
    const phones = Math.max(0, count - included);
    if (!phones) return 0;
    const cap = [...p.passes].sort((a, b) => a.players - b.players).find(x => x.players >= phones && x.price > 0)?.price ?? Infinity;
    return Math.round(Math.min(cap, Math.max(p.phone.min, phones * p.phone.each)) * 100) / 100;
  };
  // included: callers a membership or pass already covers, not paid for again.
  // "How many phones?": a slider with the most the host would pay. bindPhones() keeps the price in step.
  const phonesLine = (p, n, included = 0) => { const price = money(phonesPrice(p, n, included), p.currency); return bi(`עד ${n} טלפונים: לכל היותר ${price}`, `Up to ${n} phones: ${price} at most`, `ביז ${n} טעלעפאנען: העכסטנס ${price}`, `Jusqu’à ${n} téléphones : ${price} au maximum`); };
  const phonesPicker = (p, value = 30, included = 0) => { const max = Math.max(...p.passes.map(x => x.players)); value = Math.min(max, value + included); return `<label class="phones-pick">${bi('כמה טלפונים יתקשרו?', 'How many phones will call in?')}<input type="range" min="${included + 1}" max="${max}" value="${value}" data-phones="${included}"><output class="phones-price">${phonesLine(p, value, included)}</output></label>`; };
  const bindPhones = (root, price) => root.addEventListener('input', event => { if (event.target.matches('[data-phones]')) event.target.closest('.phones-pick').querySelector('.phones-price').innerHTML = phonesLine(price(), Number(event.target.value), Number(event.target.dataset.phones)); });
  // Isolated left to right (U+2066 … U+2069), so "₪25" reads the same inside a Hebrew line and an English one.
  const money = (amount, currency = 'ILS') => `\u2066${new Intl.NumberFormat(L.primary === 'fr' ? 'fr-FR' : 'en-US', { style: 'currency', currency, currencyDisplay: 'narrowSymbol', trailingZeroDisplay: 'stripIfInteger' }).format(amount)}\u2069`;
  const navLink = (href, he, en, yi, fr) => `<a href="${esc(href)}">${pair(he, en, yi, fr)}</a>`;
  // − / + buttons next to a zoom slider: step it and let the page react as if dragged.
  document.addEventListener('click', event => {
    const button = event.target.closest('.zstep'); if (!button) return;
    const range = button.parentElement.querySelector('input[type=range]'); if (!range) return;
    const next = Math.min(Number(range.max), Math.max(Number(range.min), Number(range.value) + Number(button.dataset.step)));
    range.value = next; range.dispatchEvent(new Event('input', { bubbles: true }));
  });
  // Buying: when there is more than one way to pay (card through Stripe, PayPal), ask
  // which; then go to that payment page. Resolves only if the buyer closes the choice.
  const PAY_NAMES = { stripe: ['כרטיס אשראי', 'Card · Apple Pay · Google Pay'], paypal: ['PayPal', ''] };
  function choosePay(ways) {
    if (ways.length < 2) return Promise.resolve(ways[0]?.id);
    return new Promise(resolve => {
      const box = document.createElement('div');
      box.className = 'pay-choose';
      box.innerHTML = `<div class="card" role="dialog" aria-modal="true" aria-labelledby="pay-choose-h"><h2 id="pay-choose-h">${bi('איך לשלם?', 'How would you like to pay?')}</h2>
        <div class="actions">${ways.map((w, i) => `<button class="btn ${i ? 'alt' : ''}" type="button" data-pay="${esc(w.id)}">${bi(...(PAY_NAMES[w.id] ?? [w.id, w.id]))}${w.mode === 'live' ? '' : ' <small>(test)</small>'}</button>`).join('')}</div>
        <button class="btn small alt" type="button" data-pay="">${bi('ביטול', 'Cancel')}</button></div>`;
      const done = id => { box.remove(); resolve(id || null); };
      box.addEventListener('click', event => { const b = event.target.closest('[data-pay]'); if (b) done(b.dataset.pay); else if (event.target === box) done(null); });
      box.addEventListener('keydown', event => { if (event.key === 'Escape') done(null); });
      document.body.append(box);
      box.querySelector('[data-pay]').focus();
    });
  }
  async function buy(item) {
    const m = await me();
    // Only Stripe can hold an amount and charge for the phones that joined.
    const provider = await choosePay((m.pay ?? []).filter(w => item.kind !== 'phones' || w.id === 'stripe'));
    if (provider === null) return;
    const { url } = await api('/api/buy', provider ? { ...item, provider } : item);
    location.href = url;
  }
  return { esc, bi, pair, plain, tx, L, api, top, agree, logo, navLink, me, money, phonesPrice, phonesPicker, bindPhones, pricing, setCurrency, currencySwitch, buy, BRAND, heOrYi, enOrFr, enLang, yiddish, french };
})();
