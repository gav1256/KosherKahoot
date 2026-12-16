'use strict';
// Small helpers shared by the online pages.
window.Site = (() => {
  const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  // Language switch in the top bar (shared with the player page): Hebrew, Yiddish, French.
  // Yiddish replaces the Hebrew line and French the English line where a translation
  // exists; the other line stays.
  const LANG_KEY = 'partyline.player.language';
  let chosen = 'he'; try { chosen = localStorage.getItem(LANG_KEY) || 'he'; } catch { /* optional */ }
  // The home page has one address per language (/, /en, /yi, /fr): its language wins
  // there and is remembered for the other pages.
  const HOME_PATHS = { he: '/', en: '/en', yi: '/yi', fr: '/fr' };
  const homeLang = document.documentElement.dataset.homeLang;
  if (HOME_PATHS[homeLang]) { chosen = homeLang; try { localStorage.setItem(LANG_KEY, homeLang); } catch { /* optional */ } }
  const yiddish = chosen === 'yi', french = chosen === 'fr';
  // English and French home pages read left to right in that language only.
  const latinOnly = document.documentElement.dir === 'ltr' && (chosen === 'en' || french);
  const YI = {
    'הצטרפות למשחק': 'אריינגיין אין א שפיל', 'הקוד שעל המסך': 'דער קאד אויפן סקרין', 'לא מצאנו משחק עם הקוד הזה': 'מיר האבן נישט געפונען קיין שפיל מיט דעם קאד',
    'כניסה למשחק': 'גייט אריין', 'להנחות משחק': 'פירן א שפיל', 'המשחקים שלי': 'מיינע שפילן', 'פתיחת חשבון': 'עפנט א חשבון',
    'משחק כאורח, בלי הרשמה': 'שפילט אלס גאסט, אן רעגיסטרירן', 'המשחק שלי כאורח': 'מיין גאסט־שפיל', 'מחירים': 'פרייזן', 'יציאה': 'ארויסגיין', 'כניסה': 'אריינגיין',
    'משחק אורח נמחק אחרי יום. שמרו את השאלות כקובץ zip ופתחו אותו בפעם הבאה.': 'א גאסט־שפיל ווערט אויסגעמעקט נאך א טאג. היט אפ די פראגעס אלס zip און עפנט עס די קומענדיגע מאל.',
  };
  // French, keyed by the English text. Please have a native speaker review.
  const FR = {
    'Join a game': 'Rejoindre une partie', 'The code on the screen': 'Le code à l’écran', 'No game has this code': 'Aucune partie avec ce code',
    'Join': 'Entrer', 'Host a game': 'Animer une partie', 'My games': 'Mes parties', 'Create an account': 'Créer un compte',
    'Play as a guest, no sign-up': 'Jouer en invité, sans inscription', 'My guest game': 'Ma partie invité', 'Prices': 'Tarifs', 'Sign out': 'Déconnexion', 'Sign in': 'Connexion', 'My game': 'Ma partie', 'Terms': 'Conditions d’utilisation', 'Privacy': 'Confidentialité', 'Suggestions': 'Suggestions',
    'A guest game is deleted after a day. Save your questions as a zip file and open it next time.': 'Une partie invité est supprimée après un jour. Enregistrez vos questions en fichier zip et rouvrez-le la prochaine fois.',
  };
  const heOrYi = he => (yiddish && YI[he]) || he;
  const enOrFr = en => (french && FR[en]) || en;
  const enLang = en => french && FR[en] ? 'fr' : 'en';
  // Hebrew first and bigger, English underneath.
  const bi = (he, en, tag = 'span') => latinOnly && en ? `<${tag} class="bi"><span class="he" lang="${enLang(en)}" dir="ltr">${esc(enOrFr(en))}</span></${tag}>` : `<${tag} class="bi">${he ? `<span class="he" lang="${yiddish && YI[he] ? 'yi' : 'he'}">${esc(heOrYi(he))}</span>` : ''}${en ? `<span class="en" lang="${enLang(en)}">${esc(enOrFr(en))}</span>` : ''}</${tag}>`;
  // The two lines of a button or link: Hebrew (or Yiddish) and English (or French);
  // on the English and French home pages only the English (or French) line.
  const pair = (he, en) => latinOnly && en ? `<span lang="${enLang(en)}">${esc(enOrFr(en))}</span>` : `<span lang="${yiddish && YI[he] ? 'yi' : 'he'}">${esc(heOrYi(he))}</span><span class="en" lang="${enLang(en)}">${esc(enOrFr(en))}</span>`;
  // Language dropdown: Hebrew (with English), English, Yiddish, French. Away from the
  // home page, English shows the usual Hebrew + English pages.
  const LANG_NAMES = { he: ['עברית', 'English'], en: ['English', ''], yi: ['ייִדיש', ''], fr: ['Français', ''] };
  function languageSwitch() {
    const current = LANG_NAMES[chosen] ? chosen : 'he';
    return `<label class="lang-switch"><span class="visually-hidden">Language · שפה</span><select id="lang-switch" aria-label="Language · שפה">${Object.entries(LANG_NAMES).map(([k, [v, sub]]) => `<option value="${k}" lang="${k}" data-sub="${sub}" ${k === current ? 'selected' : ''}>${v}</option>`).join('')}</select></label>`;
  }
  document.addEventListener('change', event => {
    if (event.target.id !== 'lang-switch') return;
    const value = event.target.value;
    try { localStorage.setItem(LANG_KEY, value); } catch { /* optional */ }
    // On the home page, go to that language's own address; elsewhere just redraw.
    if (homeLang && HOME_PATHS[value]) location.href = `${HOME_PATHS[value]}${location.search}`; else location.reload();
  });
  async function api(path, body, method = body === undefined ? 'GET' : 'POST') {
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
    return `<footer class="site-foot"><a href="/terms">${latinOnly ? pair('', 'Terms') : `<span lang="he">${esc(heOrYi('תנאי שימוש'))}</span> · <span lang="en">Terms</span>`}</a><a href="/privacy">${latinOnly ? pair('', 'Privacy') : `<span lang="he">${esc(heOrYi('פרטיות'))}</span> · <span lang="en">Privacy</span>`}</a><a href="/suggest">${latinOnly ? pair('', 'Suggestions') : `<span lang="he">${esc(heOrYi('הצעות'))}</span> · <span lang="en">Suggestions</span>`}</a><a href="mailto:support@kavpop.com" dir="ltr">support@kavpop.com</a><span dir="ltr">© ${new Date().getFullYear()} KavPop!</span></footer>`;
  }
  // Short "you agree" line for sign-up and checkout.
  const agree = (he, en) => `<p class="hint agree"><span lang="he">${esc(he)} <a href="/terms">לתנאי השימוש</a> ו<a href="/privacy">למדיניות הפרטיות</a>.</span> <span class="en" lang="en" dir="ltr">${esc(en)} <a href="/terms">Terms of Service</a> and <a href="/privacy">Privacy Policy</a>.</span></p>`;
  if (['/', '/home', '/en', '/yi', '/fr', '/games', '/games/', '/plans', '/plans/', '/login', '/terms', '/privacy', '/suggest'].includes(location.pathname)) {
    document.addEventListener('DOMContentLoaded', () => { if (!document.querySelector('.site-foot')) document.body.insertAdjacentHTML('beforeend', footer()); });
  }
  const money = (amount, currency = 'ILS') => new Intl.NumberFormat('he-IL', { style: 'currency', currency, maximumFractionDigits: 2 }).format(amount);
  const navLink = (href, he, en) => `<a href="${esc(href)}"><span lang="he">${esc(he)}</span><span class="en" lang="en">${esc(en)}</span></a>`;
  // − / + buttons next to a zoom slider: step it and let the page react as if dragged.
  document.addEventListener('click', event => {
    const button = event.target.closest('.zstep'); if (!button) return;
    const range = button.parentElement.querySelector('input[type=range]'); if (!range) return;
    const next = Math.min(Number(range.max), Math.max(Number(range.min), Number(range.value) + Number(button.dataset.step)));
    range.value = next; range.dispatchEvent(new Event('input', { bubbles: true }));
  });
  return { esc, bi, pair, latinOnly, api, top, agree, logo, navLink, me, money, BRAND, heOrYi, enOrFr, enLang, yiddish, french };
})();
