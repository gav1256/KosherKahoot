'use strict';
// KavPop! dropdowns: every <select> on the page is shown as a themed button with a
// list under it. The real <select> stays in the page (hidden), keeps its value and
// still fires "change", so page code works as before. An option can carry a second,
// smaller line in data-sub. Add data-native to a <select> to leave it alone.
(() => {
  let count = 0, open = null;
  const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const line = option => `<span class="kps-text"><span class="kps-main" ${option?.lang ? `lang="${esc(option.lang)}"` : ''}>${esc(option?.textContent.trim() || '—')}</span>${option?.dataset.sub ? `<span class="kps-sub">${esc(option.dataset.sub)}</span>` : ''}</span>`;

  function enhance(select) {
    if (select.dataset.kps || select.multiple || 'native' in select.dataset || Number(select.size) > 1) return;
    select.dataset.kps = String(++count);
    const wrap = document.createElement('span');
    wrap.className = 'kps';
    select.before(wrap); wrap.append(select);
    select.classList.add('kps-native'); select.tabIndex = -1; select.setAttribute('aria-hidden', 'true');
    const button = document.createElement('button');
    button.type = 'button'; button.className = 'kps-btn'; button.id = select.id ? `${select.id}-kps` : `kps-${count}`;
    button.setAttribute('aria-haspopup', 'listbox'); button.setAttribute('aria-expanded', 'false');
    const name = select.getAttribute('aria-label') || select.labels?.[0]?.textContent.trim();
    if (name) button.setAttribute('aria-label', name);
    const list = document.createElement('ul');
    list.className = 'kps-list'; list.id = `kps-list-${count}`; list.setAttribute('role', 'listbox'); list.hidden = true;
    button.setAttribute('aria-controls', list.id);
    wrap.append(button, list);
    // A <label> around or pointing at the select opens the list instead.
    select.labels?.forEach(label => label.addEventListener('click', event => { if (!wrap.contains(event.target)) { event.preventDefault(); button.focus(); } }));
    const sync = () => { button.innerHTML = line(select.selectedOptions[0]); button.disabled = select.disabled; };
    sync();
    select.addEventListener('change', sync);
    new MutationObserver(sync).observe(select, { childList: true, subtree: true, attributes: true, attributeFilter: ['disabled'] });
    const state = { select, wrap, button, list, sync, active: -1 };
    button.addEventListener('click', () => (open === state ? close() : show(state)));
    button.addEventListener('keydown', event => keys(state, event));
    list.addEventListener('mousedown', event => event.preventDefault());
    list.addEventListener('click', event => { const item = event.target.closest('li[data-i]'); if (item && !item.hasAttribute('aria-disabled')) choose(state, Number(item.dataset.i)); });
    list.addEventListener('mousemove', event => { const item = event.target.closest('li[data-i]'); if (item) mark(state, Number(item.dataset.i)); });
  }

  function show(state) {
    close();
    const { select, list, button, wrap } = state;
    list.innerHTML = [...select.options].map((option, i) => `<li role="option" id="${list.id}-${i}" data-i="${i}" aria-selected="${option.selected}" ${option.disabled ? 'aria-disabled="true"' : ''}>${line(option)}</li>`).join('');
    list.hidden = false; button.setAttribute('aria-expanded', 'true'); wrap.classList.add('open');
    // Open upward when there is no room below.
    const below = window.innerHeight - button.getBoundingClientRect().bottom;
    wrap.classList.toggle('up', below < Math.min(list.scrollHeight, 320) + 16 && button.getBoundingClientRect().top > below);
    open = state; mark(state, select.selectedIndex);
  }
  function close(focus = false) {
    if (!open) return;
    const state = open; open = null;
    state.list.hidden = true; state.button.setAttribute('aria-expanded', 'false'); state.button.removeAttribute('aria-activedescendant');
    state.wrap.classList.remove('open', 'up');
    if (focus) state.button.focus();
  }
  function mark(state, i) {
    const items = state.list.querySelectorAll('li'); if (!items.length) return;
    state.active = Math.max(0, Math.min(items.length - 1, i));
    items.forEach((item, n) => item.classList.toggle('active', n === state.active));
    const item = items[state.active];
    state.button.setAttribute('aria-activedescendant', item.id);
    item.scrollIntoView({ block: 'nearest' });
  }
  function choose(state, i) {
    const { select } = state;
    const changed = select.selectedIndex !== i;
    select.selectedIndex = i; state.sync(); close(true);
    if (changed) { select.dispatchEvent(new Event('input', { bubbles: true })); select.dispatchEvent(new Event('change', { bubbles: true })); }
  }
  function keys(state, event) {
    const isOpen = open === state, last = state.select.options.length - 1;
    if (['ArrowDown', 'ArrowUp'].includes(event.key)) {
      event.preventDefault();
      if (!isOpen) return show(state);
      let i = state.active;
      do { i += event.key === 'ArrowDown' ? 1 : -1; } while (i >= 0 && i <= last && state.select.options[i].disabled);
      if (i >= 0 && i <= last) mark(state, i);
    } else if (event.key === 'Home' || event.key === 'End') {
      if (isOpen) { event.preventDefault(); mark(state, event.key === 'Home' ? 0 : last); }
    } else if (event.key === 'Enter' || event.key === ' ') {
      if (isOpen) { event.preventDefault(); choose(state, state.active); }
    } else if (event.key === 'Escape') {
      if (isOpen) { event.preventDefault(); close(true); }
    } else if (event.key === 'Tab') close();
  }

  document.addEventListener('mousedown', event => { if (open && !open.wrap.contains(event.target)) close(); });
  window.addEventListener('resize', () => close());
  const scan = root => root.querySelectorAll?.('select').forEach(enhance);
  new MutationObserver(records => { for (const r of records) r.addedNodes.forEach(node => { if (node.nodeType !== 1) return; if (node.tagName === 'SELECT') enhance(node); else scan(node); }); })
    .observe(document.documentElement, { childList: true, subtree: true });
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => scan(document)); else scan(document);
  window.KavPopSelect = { refresh: () => scan(document) };
})();
