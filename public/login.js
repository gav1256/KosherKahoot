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
  // After the right password: step is what the server asked for next, and sent is what to send again with the code.
  let step = null, sent = null, backup = false;
  const T = window.TwoStep;
  const leave = () => { location.href = mode === 'site' && !next ? '/admin' : target; };
  function renderStep() {
    if (step.codes) { page.innerHTML = `${top()}<main><h1>${bi('כניסה', 'Sign in')}</h1><section class="card">${T.codes(step.codes)}</section></main>`; return; }
    if (step.step === 'email') {
      page.innerHTML = `${top()}<main><h1>${bi('אישור האימייל', 'Confirm your email')}</h1>
        <form class="card" id="f">${T.emailHelp(step.email)}${T.codeBox(false)}<div id="m"></div>
        <div class="actions" style="margin-top:8px"><button class="btn" type="submit">${pair('פתיחת החשבון', 'Open my account')}</button>${T.resendButton}<button class="btn alt" type="button" id="back">${pair('שינוי האימייל', 'Change the email')}</button></div></form></main>`;
      document.getElementById('code').focus();
      return;
    }
    const help = backup ? `<p>${bi('כתבו אחד מקודי הגיבוי ששמרתם.', 'Type one of the backup codes you saved.')}</p>`
      : step.step === 'setup' ? `<p>${bi('פעם ראשונה: סרקו את הקוד עם אפליקציית אימות בטלפון (Google Authenticator, Microsoft Authenticator וכדומה), ואז כתבו את 6 הספרות שהיא מציגה.', 'First time: scan this with an authenticator app on your phone (Google Authenticator, Microsoft Authenticator or similar), then type the 6 digits it shows.')}</p>
          <div class="ts-qr">${step.qr}</div><p class="hint">${bi('אי אפשר לסרוק? כתבו את המפתח הזה באפליקציה:', 'Cannot scan? Type this key in the app:')}</p><p class="ts-key" dir="ltr">${esc(step.secret.match(/.{1,4}/g).join(' '))}</p>`
      : step.step === 'code' ? `<p>${bi('פתחו את אפליקציית האימות בטלפון וכתבו את הקוד של KavPop.', 'Open the authenticator app on your phone and type the code for KavPop.')}</p>`
      : T.callHelp(step.numbers);
    page.innerHTML = `${top()}<main><h1>${bi('שלב שני', 'Second step')}</h1>
      <form class="card" id="f">${help}${T.codeBox(backup)}<div id="m"></div>
      <div class="actions" style="margin-top:8px"><button class="btn" type="submit">${pair('כניסה', 'Sign in')}</button>${step.step === 'setup' ? '' : `<button class="btn alt" type="button" id="backup">${backup ? pair('חזרה לקוד רגיל', 'Use the normal code') : pair('אין לי את הטלפון', 'I do not have my phone')}</button>`}</div></form>
      ${step.step === 'call' && backup ? `<p class="hint">${bi('אין לכם גם קוד גיבוי? כתבו לנו ל-support@kavpop.com.', 'No backup code either? Write to support@kavpop.com.')}</p>` : ''}</main>`;
    document.getElementById('code').focus();
  }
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
  page.addEventListener('click', event => {
    if (event.target.closest('#backup')) { backup = !backup; renderStep(); return; }
    if (event.target.closest('[data-ts-done]')) { leave(); return; }
    if (event.target.closest('#back')) { step = null; render(); document.getElementById('nm').value = sent.name; document.getElementById('em').value = sent.email; return; }
    const again = event.target.closest('[data-ts-resend]'); if (again) { T.resend(again, step.check, document.getElementById('m')); return; }
    const b = event.target.closest('[data-mode]'); if (b) { mode = b.dataset.mode; render(); } });
  page.addEventListener('submit', async event => {
    event.preventDefault();
    const v = id => document.getElementById(id)?.value ?? '';
    const m = document.getElementById('m');
    if (step) {
      const button = event.target.querySelector('[type=submit]'); button.disabled = true;
      try {
        const result = step.step === 'email' ? await api('/api/account/signup/verify', { check: step.check, code: v('code') }) : step.step === 'call' ? await api('/api/account/verify', { check: step.check, code: v('code') }) : await api('/api/login', { ...sent, code: v('code') });
        if (result.codes) { step = result; renderStep(); } else leave();
      } catch (error) { m.innerHTML = T.err(error); button.disabled = false; }
      return;
    }
    try {
      let result;
      if (mode === 'site') result = await api('/api/login', sent = { password: v('pw') });
      else result = await api(mode === 'signup' ? '/api/account/signup' : '/api/account/signin', sent = { email: v('em'), password: v('pw'), name: v('nm'), language: window.Site.L.primary });
      if (result.step) { step = result; renderStep(); } else leave();
    } catch (error) {
      const known = { 403: mode === 'site' ? ['הסיסמה לא נכונה', 'That password is not right'] : ['האימייל או הסיסמה לא נכונים', 'The email or password is not right'], 409: ['כבר יש חשבון עם האימייל הזה', 'There is already an account with this email'] }[error.status];
      m.innerHTML = known || ![422, 429].includes(error.status) ? `<div class="msg err">${known ? bi(...known) : esc(error.message)}</div>` : T.err(error);
    }
  });
})();
