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
  function top(links = '') {
    return `<header class="top"><a class="brand" href="/"><span class="he" lang="he">חנוכה של רוזנטל</span><span class="en" lang="en">Rosenthal Channukah</span></a><nav>${links}</nav></header>`;
  }
  const navLink = (href, he, en) => `<a href="${esc(href)}"><span lang="he">${esc(he)}</span><span class="en" lang="en">${esc(en)}</span></a>`;
  // − / + buttons next to a zoom slider: step it and let the page react as if dragged.
  document.addEventListener('click', event => {
    const button = event.target.closest('.zstep'); if (!button) return;
    const range = button.parentElement.querySelector('input[type=range]'); if (!range) return;
    const next = Math.min(Number(range.max), Math.max(Number(range.min), Number(range.value) + Number(button.dataset.step)));
    range.value = next; range.dispatchEvent(new Event('input', { bubbles: true }));
  });
  return { esc, bi, api, top, navLink };
})();
