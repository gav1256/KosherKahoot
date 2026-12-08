'use strict';
// Choose your game: every game made so far, with its links.
(async () => {
  const { esc, bi, api, top, navLink } = window.Site;
  const page = document.getElementById('page');
  const btn = (href, he, en, cls = '') => `<a class="btn ${cls}" href="${esc(href)}"><span lang="he">${esc(he)}</span><span class="en" lang="en">${esc(en)}</span></a>`;
  async function render() {
    let data;
    try { data = await api('/api/games'); }
    catch (error) { page.innerHTML = `${top()}<main><div class="card msg err">${esc(error.message)}</div></main>`; return; }
    const cards = data.games.map(g => {
      const base = `/g/${g.slug}`;
      const live = g.phase !== 'idle' && g.phase !== 'finished';
      return `<section class="card game">
        <h2>${bi(g.titleHe, g.title)}</h2>
        <div class="meta">${bi(`${g.questionCount} שאלות · ${g.gamesPlayed} משחקים שוחקו${live ? ' · משחק פתוח עכשיו' : ''}${g.phone ? ' · אפשר גם להתקשר' : ''}`, `${g.questionCount} questions · ${g.gamesPlayed} games played${live ? ' · game open now' : ''}${g.phone ? ' · phone call-in too' : ''}`)}</div>
        <div class="actions">
          ${btn(`${base}/join`, 'שחקו בטלפון', 'Play on your phone')}
          ${btn(`${base}/submit`, 'שלחו שאלה', 'Send a question', 'alt')}
          ${btn(`${base}/`, 'מסך המנחה', 'Host screen', 'alt')}
          ${btn(`${base}/board`, 'לוח למקרן', 'Projector board', 'alt')}
          ${data.admin && g.pending ? btn(`/admin#${g.slug}`, `${g.pending} שאלות ממתינות`, `${g.pending} waiting`, 'ok') : ''}
        </div>
      </section>`;
    }).join('');
    page.innerHTML = `${top(navLink('/admin', 'ניהול', 'Admin'))}<main><h1>${bi('בחרו משחק', 'Choose your game')}</h1><div class="games">${cards || `<div class="card">${bi('עדיין אין משחקים', 'No games yet')}</div>`}</div></main>`;
  }
  await render();
})();
