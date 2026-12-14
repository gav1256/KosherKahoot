'use strict';
// Light or dark KavPop! theme, chosen before the page paints. Dark is the default.
(() => {
  let theme = 'dark';
  try { theme = localStorage.getItem('kavpop.theme') === 'light' ? 'light' : 'dark'; } catch { /* private mode */ }
  document.documentElement.dataset.theme = theme;
  window.KavPopTheme = {
    get: () => document.documentElement.dataset.theme,
    toggle() {
      const next = this.get() === 'light' ? 'dark' : 'light';
      document.documentElement.dataset.theme = next;
      try { localStorage.setItem('kavpop.theme', next); } catch { /* private mode */ }
      return next;
    },
    // A sun/moon switch. Any element with data-kp-theme toggles the theme.
    button(extra = '') {
      return `<button type="button" class="kp-theme ${extra}" data-kp-theme aria-label="Light or dark · בהיר או כהה" title="Light or dark · בהיר או כהה"><svg viewBox="0 0 24 24" aria-hidden="true"><path class="kp-moon" d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5Z"/><g class="kp-sun"><circle cx="12" cy="12" r="4.5"/><path d="M12 2v2.5M12 19.5V22M2 12h2.5M19.5 12H22M4.9 4.9l1.8 1.8M17.3 17.3l1.8 1.8M4.9 19.1l1.8-1.8M17.3 6.7l1.8-1.8"/></g></svg></button>`;
    }
  };
  document.addEventListener('click', event => {
    if (event.target.closest?.('[data-kp-theme]')) window.KavPopTheme.toggle();
  });
})();
