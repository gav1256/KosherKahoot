'use strict';
// Host and admin sign-in.
(() => {
  const { esc, bi, api, top } = window.Site;
  const page = document.getElementById('page');
  const next = new URLSearchParams(location.search).get('next');
  const target = next && /^\/(?!\/)[\w\-/]*$/.test(next) ? next : '/admin';
  page.innerHTML = `${top()}<main><h1>${bi('כניסת מנחה', 'Host sign-in')}</h1><form class="card" id="f">
    <label for="pw">${bi('סיסמה', 'Password')}</label>
    <input id="pw" type="password" inputmode="numeric" autocomplete="current-password" required autofocus>
    <div id="m"></div>
    <div class="actions" style="margin-top:8px"><button class="btn" type="submit"><span lang="he">כניסה</span><span class="en" lang="en">Sign in</span></button></div>
  </form></main>`;
  document.getElementById('f').addEventListener('submit', async event => {
    event.preventDefault();
    const m = document.getElementById('m');
    try { await api('/api/login', { password: document.getElementById('pw').value }); location.href = target; }
    catch (error) { m.innerHTML = `<div class="msg err">${error.status === 403 ? bi('הסיסמה לא נכונה', 'That password is not right') : esc(error.message)}</div>`; }
  });
})();
