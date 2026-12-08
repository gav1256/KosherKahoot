'use strict';
// Small helpers shared by the online pages.
window.Site = (() => {
  const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  // Hebrew first and bigger, English underneath.
  const bi = (he, en, tag = 'span') => `<${tag} class="bi">${he ? `<span class="he" lang="he">${esc(he)}</span>` : ''}${en ? `<span class="en" lang="en">${esc(en)}</span>` : ''}</${tag}>`;
  async function api(path, body, method = body === undefined ? 'GET' : 'POST') {
    const response = await fetch(path, { method, cache: 'no-store', headers: body === undefined ? {} : { 'Content-Type': 'application/json' }, body: body === undefined ? undefined : JSON.stringify(body) });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) { const error = new Error(data.error || `Error ${response.status}`); error.status = response.status; throw error; }
    return data;
  }
  // The site's name (one place to change it).
  const BRAND = { he: 'חידון פארטי', en: 'Party Quiz' };
  function top(links = '') {
    return `<header class="top"><a class="brand" href="/"><span class="he" lang="he">${BRAND.he}</span><span class="en" lang="en">${BRAND.en}</span></a><nav>${links}<span id="acct"></span></nav></header>`;
  }
  // Fills the account corner of the top bar: sign in, or the signed-in email and sign out.
  let mePromise = null;
  const me = () => (mePromise ??= api('/api/me').catch(() => ({})));
  async function account() {
    const box = document.getElementById('acct'); if (!box) return;
    const m = await me();
    const link = (href, he, en) => `<a href="${esc(href)}"><span lang="he">${esc(he)}</span><span class="en" lang="en">${esc(en)}</span></a>`;
    box.innerHTML = m.user || m.admin
      ? `${link('/games', 'המשחקים שלי', 'My games')}<button type="button" id="signout"><span lang="he">יציאה</span><span class="en" lang="en">Sign out</span></button>`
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
  return { esc, bi, api, top, navLink, me, money, BRAND };
})();
