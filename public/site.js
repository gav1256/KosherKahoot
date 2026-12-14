'use strict';
// Small helpers shared by the online pages.
window.Site = (() => {
  const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  // Yiddish: chosen with the top-bar switch (shared with the player page). The
  // Hebrew line is swapped for Yiddish where a translation exists; English stays.
  const LANG_KEY = 'partyline.player.language';
  let yiddish = false; try { yiddish = localStorage.getItem(LANG_KEY) === 'yi'; } catch { /* optional */ }
  const YI = {
    'הצטרפות למשחק': 'אריינגיין אין א שפיל', 'הקוד שעל המסך': 'דער קאד אויפן סקרין', 'לא מצאנו משחק עם הקוד הזה': 'מיר האבן נישט געפונען קיין שפיל מיט דעם קאד',
    'כניסה למשחק': 'גייט אריין', 'להנחות משחק': 'פירן א שפיל', 'המשחקים שלי': 'מיינע שפילן', 'פתיחת חשבון': 'עפנט א חשבון',
    'משחק כאורח, בלי הרשמה': 'שפילט אלס גאסט, אן רעגיסטרירן', 'המשחק שלי כאורח': 'מיין גאסט־שפיל', 'מחירים': 'פרייזן', 'יציאה': 'ארויסגיין', 'כניסה': 'אריינגיין',
    'משחק אורח נמחק אחרי יום. שמרו את השאלות כקובץ zip ופתחו אותו בפעם הבאה.': 'א גאסט־שפיל ווערט אויסגעמעקט נאך א טאג. היט אפ די פראגעס אלס zip און עפנט עס די קומענדיגע מאל.',
  };
  const heOrYi = he => (yiddish && YI[he]) || he;
  // Hebrew first and bigger, English underneath.
  const bi = (he, en, tag = 'span') => `<${tag} class="bi">${he ? `<span class="he" lang="${yiddish && YI[he] ? 'yi' : 'he'}">${esc(heOrYi(he))}</span>` : ''}${en ? `<span class="en" lang="en">${esc(en)}</span>` : ''}</${tag}>`;
  function languageSwitch() {
    return `<button type="button" class="lang-switch" id="lang-switch" lang="${yiddish ? 'he' : 'yi'}">${yiddish ? 'עברית' : 'יידיש'}</button>`;
  }
  document.addEventListener('click', event => {
    if (event.target.closest?.('#lang-switch')) { try { localStorage.setItem(LANG_KEY, yiddish ? 'he' : 'yi'); } catch { /* optional */ } location.reload(); }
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
    const link = (href, he, en) => `<a href="${esc(href)}"><span lang="he">${esc(heOrYi(he))}</span><span class="en" lang="en">${esc(en)}</span></a>`;
    box.innerHTML = m.user || m.admin
      ? `${link('/games', 'המשחקים שלי', 'My games')}<button type="button" id="signout"><span lang="he">${heOrYi('יציאה')}</span><span class="en" lang="en">Sign out</span></button>`
      : `${m.guest ? link('/games', 'המשחק שלי', 'My game') : ''}${link('/login', 'כניסה', 'Sign in')}`;
    document.getElementById('signout')?.addEventListener('click', async () => { await api('/api/logout', {}); location.href = '/'; });
  }
  new MutationObserver(() => { const box = document.getElementById('acct'); if (box && !box.dataset.done) { box.dataset.done = '1'; account(); } }).observe(document.documentElement, { childList: true, subtree: true });
  const money = (amount, currency = 'ILS') => new Intl.NumberFormat('he-IL', { style: 'currency', currency, maximumFractionDigits: 2 }).format(amount);
  const navLink = (href, he, en) => `<a href="${esc(href)}"><span lang="he">${esc(he)}</span><span class="en" lang="en">${esc(en)}</span></a>`;
  // − / + buttons next to a zoom slider: step it and let the page react as if dragged.
  document.addEventListener('click', event => {
    const button = event.target.closest('.zstep'); if (!button) return;
    const range = button.parentElement.querySelector('input[type=range]'); if (!range) return;
    const next = Math.min(Number(range.max), Math.max(Number(range.min), Number(range.value) + Number(button.dataset.step)));
    range.value = next; range.dispatchEvent(new Event('input', { bubbles: true }));
  });
  return { esc, bi, api, top, logo, navLink, me, money, BRAND, heOrYi, yiddish };
})();
