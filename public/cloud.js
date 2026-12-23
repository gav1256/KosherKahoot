'use strict';
// Online (Cloudflare) helper for the host, board and phone pages.
// Pages live under /g/<game>/, so API calls get that prefix, and live state
// arrives over one websocket instead of a request every second.
// Does nothing in the Windows version, where pages are not under /g/.
(() => {
  const match = /^\/g\/([a-z0-9-]+)(?:\/|$)/.exec(location.pathname);
  if (!match) return;
  const base = `/g/${match[1]}`;
  const rest = location.pathname.slice(base.length).replace(/\/$/, '');
  const view = rest === '/join' ? 'player' : rest === '/board' ? 'board' : 'host';
  window.KK_CLOUD = { base, slug: match[1], view };
  document.documentElement.classList.add('kp');
  // Online pages use the KavPop! colour copies of the classic stylesheets.
  for (const link of document.querySelectorAll('link[rel=stylesheet]')) {
    const name = new URL(link.href).pathname;
    if (name === '/styles.css' || name === '/player.css') link.href = '/kp' + name;
  }
  if (view === 'board') document.documentElement.dataset.theme = 'dark';
  // Light / dark switch in the corner (the board is a TV screen and stays dark).
  if (view !== 'board' && window.KavPopTheme) addEventListener('DOMContentLoaded', () => document.body.insertAdjacentHTML('beforeend', window.KavPopTheme.button('kp-theme-float')));
  const prefix = url => typeof url === 'string' && /^\/(api|board|join)(\/|\?|$)/.test(url) ? base + url : url;
  const realFetch = window.fetch.bind(window);

  let socket = null, open = false, latest = null, latestAt = 0, token = '', retry = 500, pinger = null;
  // A slow reply must not replace a newer state that came over the websocket meanwhile.
  const newer = message => !(latest?.body?.serverNow > message.body?.serverNow);
  const send = value => { if (open) try { socket.send(JSON.stringify(value)); } catch { /* reconnects */ } };
  function connect() {
    if (socket) return;
    socket = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}${base}/api/ws?view=${view}`);
    socket.onopen = () => { open = true; retry = 500; if (view === 'player' && token) send({ type: 'auth', token }); };
    socket.onmessage = event => {
      let message; try { message = JSON.parse(event.data); } catch { return; }
      if (message?.type !== 'state') return;
      if (view === 'player' && message.token !== token) return;
      if (newer(message)) { latest = message; latestAt = Date.now(); }
    };
    socket.onclose = () => {
      socket = null; open = false; latest = null;
      setTimeout(connect, retry); retry = Math.min(retry * 2, 8000);
    };
  }
  // A quiet line still gets a fresh state every few seconds.
  pinger = setInterval(() => { if (open && (view !== 'player' || token)) send({ type: 'ping' }); }, 4000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden && !socket) connect(); });
  connect();

  const header = (headers, name) => {
    if (!headers) return '';
    if (headers instanceof Headers) return headers.get(name) || '';
    const key = Object.keys(headers).find(k => k.toLowerCase() === name.toLowerCase());
    return key ? headers[key] : '';
  };
  window.fetch = (input, init = {}) => {
    if (typeof input === 'string') {
      const isState = view === 'player' ? input === '/api/web/state' : input.startsWith('/api/state');
      if (isState && view === 'player') {
        const auth = header(init.headers, 'Authorization').replace(/^Bearer /i, '');
        if (auth !== token) { token = auth; latest = null; if (token) send({ type: 'auth', token }); }
      }
      if (isState && open && latest && Date.now() - latestAt < 15000) {
        const body = { ...latest.body };
        // Keep the clock right: the saved state is a little older than now.
        if (Number.isFinite(body.serverNow)) body.serverNow += Date.now() - latestAt;
        return Promise.resolve(new Response(JSON.stringify(body), { status: latest.status, headers: { 'Content-Type': 'application/json' } }));
      }
      const method = (init.method || 'GET').toUpperCase();
      const result = realFetch(prefix(input), init);
      if (method === 'GET') return result;
      // After a change, use the new state that came with the reply; without one, read
      // the next state straight from the server once.
      const auth = token;
      return result.then(async response => {
        const body = view === 'player' && response.ok ? await response.clone().json().catch(() => null) : null;
        const next = body?.state && auth === token ? { type: 'state', token: auth, status: 200, body: body.state } : null;
        if (!next) latest = null;
        else if (newer(next)) { latest = next; latestAt = Date.now(); }
        return response;
      }, error => { latest = null; throw error; });
    }
    return realFetch(input, init);
  };

  // Links and pictures written into the page (board link, QR code, downloads).
  const fix = node => {
    if (node.nodeType !== 1) return;
    for (const el of [node, ...node.querySelectorAll('a[href], img[src]')]) {
      if (el.tagName === 'A') { const href = el.getAttribute('href'); const next = prefix(href); if (next !== href) el.setAttribute('href', next); }
      if (el.tagName === 'IMG') { const src = el.getAttribute('src'); const next = /^\/api\//.test(src || '') ? base + src : src; if (next !== src) el.setAttribute('src', next); }
    }
  };
  new MutationObserver(records => {
    for (const record of records) {
      if (record.type === 'attributes') fix(record.target);
      else record.addedNodes.forEach(fix);
    }
  }).observe(document.documentElement, { subtree: true, childList: true, attributes: true, attributeFilter: ['href', 'src'] });
  document.addEventListener('DOMContentLoaded', () => fix(document.body));
})();
