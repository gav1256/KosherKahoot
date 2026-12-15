'use strict';
// Admin: review the questions people sent and approve them into each game.
(async () => {
  const { esc, bi, api, top, navLink } = window.Site;
  const page = document.getElementById('page');
  let games = [], subs = [], current = location.hash.slice(1), status = 'pending', editing = null, note = '';
  const statusNames = { pending: ['ממתינות', 'Waiting'], approved: ['אושרו', 'Approved'], rejected: ['נדחו', 'Rejected'] };
  const button = (action, id, he, en, cls = '') => `<button class="btn small ${cls}" type="button" data-action="${action}" data-id="${esc(id)}"><span lang="he">${esc(he)}</span><span class="en" lang="en">${esc(en)}</span></button>`;

  async function load() {
    games = (await api('/api/games')).games;
    if (!games.some(g => g.slug === current) && current !== 'new') current = games[0]?.slug ?? 'new';
    subs = current === 'new' ? [] : (await api(`/api/admin/submissions?slug=${encodeURIComponent(current)}&status=${status}`)).submissions;
  }
  function question(s) {
    const q = s.question;
    if (editing === s.id) return editForm(s);
    return `<div class="sub" id="s-${esc(s.id)}">
      <div class="row"><span class="badge ${s.status}">${bi(...statusNames[s.status])}</span><span class="hint">${esc(s.author || 'ללא שם · no name')} · ${esc(new Date(s.createdAt).toLocaleString('he-IL'))} · ${q.seconds}s</span></div>
      <div class="q">${bi(q.textHe, q.text)}</div>
      <ol>${q.answers.map((a, i) => `<li class="${i === q.correctIndex ? 'right' : ''}">${bi(q.answersHe[i], a)}</li>`).join('')}</ol>
      <div class="row">
        ${s.status !== 'approved' ? button('approve', s.id, 'אישור והוספה למשחק', 'Approve into game', 'ok') : ''}
        ${s.status !== 'approved' ? button('edit', s.id, 'עריכה', 'Edit', 'alt') : ''}
        ${s.status === 'pending' ? button('reject', s.id, 'דחייה', 'Reject', 'bad') : ''}
        ${s.status !== 'pending' ? button('delete', s.id, 'מחיקה', 'Delete', 'bad') : ''}
      </div></div>`;
  }
  function editForm(s) {
    const q = s.question, rows = [0, 1, 2, 3].map(i => `<div class="answer">
      <label class="pick"><input type="radio" name="ec" value="${i}" ${i === q.correctIndex ? 'checked' : ''}><span class="num">${i + 1}</span></label>
      <input lang="he" dir="rtl" id="eh${i}" maxlength="300" value="${esc(q.answersHe[i] ?? '')}">
      <input lang="en" dir="ltr" id="ee${i}" maxlength="300" value="${esc(q.answers[i] ?? '')}"></div>`).join('');
    return `<div class="sub"><div class="pair"><textarea lang="he" dir="rtl" id="eqh">${esc(q.textHe)}</textarea><textarea lang="en" dir="ltr" id="eqe">${esc(q.text)}</textarea></div>${rows}
      <label for="esec">${bi('שניות', 'Seconds')}</label><input id="esec" type="number" min="5" max="300" value="${q.seconds}">
      <div class="row" style="margin-top:6px">${button('approve-edited', s.id, 'שמירה ואישור', 'Save and approve', 'ok')}${button('cancel', s.id, 'ביטול', 'Cancel', 'alt')}</div></div>`;
  }
  function links(g) {
    const origin = location.origin, row = (he, en, path) => `<label>${bi(he, en)}</label><div class="linkbox"><input readonly value="${esc(origin + path)}"><button class="btn small alt" type="button" data-copy="${esc(origin + path)}"><span lang="he">העתקה</span><span class="en" lang="en">Copy</span></button></div>`;
    return `<section class="card"><h2>${bi(g.titleHe, g.title)}</h2>
      <div class="meta">${bi(`${g.questionCount} שאלות במשחק`, `${g.questionCount} questions in the game`)}</div>
      ${row('קישור לשליחת שאלות', 'Question submission link', `/g/${g.slug}/submit`)}
      ${row('קישור לשחקנים', 'Player join link', `/g/${g.slug}/join`)}
      ${row('מסך המנחה (סיסמה)', 'Host screen (password)', `/g/${g.slug}/`)}
      ${row('לוח למקרן (סיסמה)', 'Projector board (password)', `/g/${g.slug}/board`)}
    </section>`;
  }
  function newGame() {
    return `<form class="card" id="new"><h2>${bi('משחק חדש', 'New game')}</h2>
      <div class="pair"><div><label for="nh">${bi('שם בעברית', 'Hebrew name')}</label><input id="nh" lang="he" dir="rtl" maxlength="120"></div>
      <div><label for="ne">${bi('שם באנגלית', 'English name')}</label><input id="ne" lang="en" dir="ltr" maxlength="120"></div></div>
      <label for="ns">${bi('שם לקישור (אותיות באנגלית, מספרים ומקפים)', 'Link name (English letters, numbers, dashes)')}</label><input id="ns" dir="ltr" maxlength="40" pattern="[a-z0-9-]+" placeholder="purim-2027" required>
      <p class="hint">${bi('המשחק מתחיל עם 5 שאלות לדוגמה. אפשר למחוק אותן במסך המנחה.', 'The game starts with 5 sample questions. Remove them on the host screen.')}</p>
      <div class="actions"><button class="btn" type="submit"><span lang="he">יצירת משחק</span><span class="en" lang="en">Create game</span></button></div></form>`;
  }
  function render() {
    const g = games.find(x => x.slug === current);
    const tabs = games.map(x => `<button type="button" data-tab="${esc(x.slug)}" class="${x.slug === current ? 'on' : ''}">${bi(`${x.titleHe || x.title}${x.pending ? ` (${x.pending})` : ''}`, x.titleHe ? x.title : '')}</button>`).join('') + `<button type="button" data-tab="new" class="${current === 'new' ? 'on' : ''}">${bi('+ משחק חדש', 'New game')}</button>`;
    const filters = Object.entries(statusNames).map(([key, [he, en]]) => `<button type="button" data-status="${key}" class="${key === status ? 'on' : ''}">${bi(he, en)}</button>`).join('');
    const body = current === 'new' ? newGame() : `${links(g)}<div class="tabs">${filters}</div><section class="card">${subs.length ? subs.map(question).join('') : bi('אין כאן שאלות', 'No questions here')}</section>`;
    page.innerHTML = `${top(navLink('/', 'כל המשחקים', 'All games') + '<button type="button" id="logout"><span lang="he">יציאה</span><span class="en" lang="en">Sign out</span></button>')}<main><h1>${bi('ניהול שאלות', 'Question admin')}</h1>${note}<div class="tabs">${tabs}</div>${body}</main>`;
  }
  async function refresh() {
    try { await load(); }
    catch (error) { if (error.status === 401) { location.href = '/login?next=/admin'; return; } note = `<div class="card msg err">${esc(error.message)}</div>`; }
    render();
  }
  page.addEventListener('click', async event => {
    const el = event.target.closest('button'); if (!el) return;
    if (el.id === 'logout') { await api('/api/logout', {}); location.href = '/'; return; }
    if (el.dataset.copy) { try { await navigator.clipboard.writeText(el.dataset.copy); el.querySelector('[lang=he]').textContent = 'הועתק'; } catch { /* select manually */ } return; }
    if (el.dataset.tab) { current = el.dataset.tab; location.hash = current; editing = null; note = ''; await refresh(); return; }
    if (el.dataset.status) { status = el.dataset.status; editing = null; await refresh(); return; }
    const { action, id } = el.dataset; if (!action) return;
    if (action === 'edit') { editing = id; render(); return; }
    if (action === 'cancel') { editing = null; render(); return; }
    if (action === 'delete' && !confirm('למחוק? · Delete?')) return;
    el.disabled = true; note = '';
    try {
      let body = {};
      if (action === 'approve-edited') {
        const v = x => document.getElementById(x).value;
        body = { question: { text: v('eqe'), textHe: v('eqh'), answers: [0, 1, 2, 3].map(i => v(`ee${i}`)), answersHe: [0, 1, 2, 3].map(i => v(`eh${i}`)), correctIndex: Number(document.querySelector('input[name=ec]:checked')?.value ?? -1), seconds: Number(v('esec')) } };
      }
      const result = await api(`/api/admin/submissions/${id}/${action === 'approve-edited' ? 'approve' : action}`, body);
      editing = null;
      if (result.questionCount) note = `<div class="card msg ok">${bi(`השאלה נוספה. במשחק יש עכשיו ${result.questionCount} שאלות.`, `Added. The game now has ${result.questionCount} questions.`)}</div>`;
    } catch (error) { note = `<div class="card msg err">${esc(error.message)}</div>`; }
    await refresh();
  });
  page.addEventListener('submit', async event => {
    if (event.target.id !== 'new') return;
    event.preventDefault();
    const v = x => document.getElementById(x).value.trim();
    try { const { slug } = await api('/api/admin/games', { slug: v('ns'), title: v('ne'), titleHe: v('nh') }); current = slug; location.hash = slug; note = `<div class="card msg ok">${bi('המשחק נוצר', 'Game created')}</div>`; }
    catch (error) { note = `<div class="card msg err">${esc(error.message)}</div>`; }
    await refresh();
  });
  await refresh();
})();
