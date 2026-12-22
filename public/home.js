'use strict';
// Home: join a game with its code, play as a guest, or sign in.
(async () => {
  const { esc, bi, pair, api, top, logo, me } = window.Site;
  const page = document.getElementById('page');
  const params = new URLSearchParams(location.search);
  const btn = (attrs, he, en, cls = '') => `<${attrs.startsWith('href') ? 'a' : 'button'} class="btn ${cls}" ${attrs}>${pair(he, en)}</${attrs.startsWith('href') ? 'a' : 'button'}>`;
  const m = await me();
  const signedIn = Boolean(m.user || m.admin);
  page.innerHTML = `${top()}<main class="home">
    <div class="kp-hero" aria-label="KavPop!"><img class="kp-mascot" src="/mascot.webp" alt="">${logo('kp-big')}</div>
    <form class="card code-card" id="join">
      <h1>${bi('הצטרפות למשחק', 'Join a game')}</h1>
      <label for="code">${bi('הקוד שעל המסך', 'The code on the screen')}</label>
      <input id="code" class="code-input" inputmode="numeric" autocomplete="off" pattern="[0-9]*" maxlength="8" dir="ltr" value="${esc((params.get('code') ?? '').replace(/\D/g, ''))}" placeholder="123456" required autofocus>
      <div id="jm">${params.get('missing') ? `<div class="msg err">${bi('לא מצאנו משחק עם הקוד הזה', 'No game has this code')}</div>` : ''}</div>
      <div class="actions">${btn('type="submit" data-track="join_game" data-track-label="home"', 'כניסה למשחק', 'Join', 'wide')}</div>
    </form>
    <section class="card">
      <h2>${bi('להנחות משחק', 'Host a game')}</h2>
      <div class="actions">
        ${signedIn ? btn('href="/games"', 'המשחקים שלי', 'My games') : btn('href="/login?mode=signup" data-track="start_game" data-track-label="signup"', 'פתיחת חשבון', 'Create an account')}
        ${btn('type="button" id="guest" data-track="start_game" data-track-label="guest"', m.guest ? 'המשחק שלי כאורח' : 'משחק כאורח, בלי הרשמה', m.guest ? 'My guest game' : 'Play as a guest, no sign-up', 'alt')}
        ${btn('href="/plans" data-track="plans" data-track-label="home"', 'מחירים', 'Prices', 'alt')}
      </div>
      <p class="hint">${bi('משחק אורח נמחק אחרי יום. שמרו את השאלות כקובץ zip ופתחו אותו בפעם הבאה.', 'A guest game is deleted after a day. Save your questions as a zip file and open it next time.')}</p>
      <div id="gm"></div>
    </section>
  </main>`;
  document.getElementById('join').addEventListener('submit', async event => {
    event.preventDefault();
    const code = document.getElementById('code').value.replace(/\D/g, '');
    try { const { slug } = await api(`/api/code/${code}`); location.href = `/g/${slug}/join`; }
    catch { document.getElementById('jm').innerHTML = `<div class="msg err">${bi('לא מצאנו משחק עם הקוד הזה', 'No game has this code')}</div>`; }
  });
  document.getElementById('guest').addEventListener('click', async () => {
    if (m.guest) { location.href = `/g/${m.guest}/`; return; }
    try { const { slug } = await api('/api/guest', {}); location.href = `/g/${slug}/`; }
    catch (error) { document.getElementById('gm').innerHTML = `<div class="msg err">${esc(error.message)}</div>`; }
  });
})();
