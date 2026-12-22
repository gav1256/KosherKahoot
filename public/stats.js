'use strict';
// Site statistics without cookies (see /privacy). One small beacon per page view to our own server, and one per
// click on a button marked data-track="…" (optional data-track-label="…"). No cookies, no localStorage, no ids,
// no third-party scripts. The landing page of this tab (the referring site's host name and the utm_source /
// utm_medium / utm_campaign of the first page) is kept in sessionStorage, for this tab only, so a sign-up or a
// purchase can count for the campaign that brought the visit (window.KavStats.landing(), sent by site.js).
(() => {
  const BOT = /bot|crawl|spider|slurp|preview|headless|lighthouse/i;
  if (navigator.webdriver || BOT.test(navigator.userAgent || '')) { window.KavStats = { landing: () => null }; return; }
  const KEY = 'kavpop.landing';
  const params = new URLSearchParams(location.search);
  const utm = name => (params.get(`utm_${name}`) || '').trim().slice(0, 60);
  const referrerHost = (() => {
    try { const host = new URL(document.referrer).hostname; return host && host !== location.hostname ? host : ''; } catch { return ''; }
  })();
  let landing = null;
  try { landing = JSON.parse(sessionStorage.getItem(KEY) || 'null'); } catch { landing = null; }
  // A new landing page: the tab's first page, or a new arrival from another site or from an ad link.
  if (!landing || referrerHost || utm('source') || utm('medium') || utm('campaign')) {
    landing = { r: referrerHost, s: utm('source'), m: utm('medium'), c: utm('campaign') };
    try { sessionStorage.setItem(KEY, JSON.stringify(landing)); } catch { /* storage off: this page only */ }
  }
  const device = (() => {
    const coarse = window.matchMedia && matchMedia('(pointer: coarse)').matches;
    if (!coarse) return 'desktop';
    return Math.min(screen.width, screen.height) >= 600 ? 'tablet' : 'mobile';
  })();
  function send(body) {
    const data = JSON.stringify(body);
    try {
      if (navigator.sendBeacon && navigator.sendBeacon('/api/stats', data)) return;
      fetch('/api/stats', { method: 'POST', body: data, keepalive: true, credentials: 'same-origin' }).catch(() => {});
    } catch { /* never in the way */ }
  }
  send({ t: 'view', p: location.pathname, d: device, l: landing });
  document.addEventListener('click', event => {
    const el = event.target instanceof Element ? event.target.closest('[data-track], a[href^="tel:"]') : null;
    if (!el) return;
    const name = el.dataset.track || 'call_phone';
    send({ t: 'click', p: location.pathname, e: name, lb: el.dataset.trackLabel || '' });
  }, true);
  window.KavStats = { landing: () => landing };
})();
