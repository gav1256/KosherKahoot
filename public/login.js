'use strict';
// Sign in, make an account, or use the site password.
(() => {
  const { esc, bi, pair, api, top } = window.Site;
  const page = document.getElementById('page');
  const params = new URLSearchParams(location.search);
  const next = params.get('next');
  // The admin tab that was opened comes along as this page's hash (browsers keep it on a redirect).
  const hash = next && /^#[\w-]+$/.test(location.hash) ? location.hash : '';
  const target = next && /^\/(?!\/)[\w\-/]*$/.test(next) ? next + hash : '/games';
  let mode = ['signup', 'site'].includes(params.get('mode')) ? params.get('mode') : next === '/admin' && /^#(_|new$)/.test(hash) ? 'site' : 'signin';
  const tab = (key, he, en) => `<button type="button" data-mode="${key}" class="${mode === key ? 'on' : ''}">${bi(he, en)}</button>`;
  function render() {
    const fields = mode === 'site'
      ? `<label for="pw">${bi('סיסמת האתר', 'Site password')}</label><input id="pw" type="password" inputmode="numeric" autocomplete="current-password" required autofocus>`
      : `${mode === 'signup' ? `<label for="nm">${bi('שם', 'Name')}</label><input id="nm" autocomplete="name" maxlength="60">` : ''}
         <label for="em">${bi('אימייל', 'Email')}</label><input id="em" type="email" dir="ltr" autocomplete="email" required autofocus>
         <label for="pw">${bi('סיסמה', 'Password')}</label><input id="pw" type="password" dir="ltr" autocomplete="${mode === 'signup' ? 'new-password' : 'current-password'}" minlength="${mode === 'signup' ? 6 : 1}" required>
         ${mode === 'signup' ? `<p class="hint">${bi('לפחות 6 תווים', 'At least 6 characters')}</p>${window.Site.agree('signup')}` : ''}`;
    const label = { signin: ['כניסה', 'Sign in'], signup: ['פתיחת חשבון', 'Create an account'], site: ['כניסה', 'Sign in'] }[mode];
    page.innerHTML = `${top()}<main><h1>${bi('כניסה', 'Sign in')}</h1>
      <div class="tabs seg">${tab('signin', 'יש לי חשבון', 'I have an account')}${tab('signup', 'חשבון חדש', 'New account')}${tab('site', 'סיסמת האתר', 'Site password')}</div>
      <form class="card" id="f">${fields}<div id="m"></div>
      <div class="actions" style="margin-top:8px"><button class="btn" type="submit">${pair(...label)}</button></div></form>
      <p class="hint">${bi('שכחתם סיסמה? מנהל האתר יכול לקבוע לכם סיסמה חדשה.', 'Forgot your password? The site admin can set a new one for you.')}</p></main>`;
  }
  render();
  page.addEventListener('click', event => { const b = event.target.closest('[data-mode]'); if (b) { mode = b.dataset.mode; render(); } });
  page.addEventListener('submit', async event => {
    event.preventDefault();
    const v = id => document.getElementById(id)?.value ?? '';
    const m = document.getElementById('m');
    try {
      if (mode === 'site') await api('/api/login', { password: v('pw') });
      else await api(mode === 'signup' ? '/api/account/signup' : '/api/account/signin', { email: v('em'), password: v('pw'), name: v('nm') });
      location.href = mode === 'site' && !next ? '/admin' : target;
    } catch (error) {
      const known = { 403: mode === 'site' ? ['הסיסמה לא נכונה', 'That password is not right'] : ['האימייל או הסיסמה לא נכונים', 'The email or password is not right'], 409: ['כבר יש חשבון עם האימייל הזה', 'There is already an account with this email'] }[error.status];
      m.innerHTML = `<div class="msg err">${known ? bi(...known) : esc(error.message)}</div>`;
    }
  });
})();
