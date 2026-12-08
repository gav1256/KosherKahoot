'use strict';
// Admin: review the questions people sent and approve them into each game.
(async () => {
  const { esc, bi, api, top, navLink } = window.Site;
  const page = document.getElementById('page');
  let games = [], subs = [], current = location.hash.slice(1), status = 'pending', editing = null, note = '';
  const statusNames = { pending: ['ממתינות', 'Waiting'], approved: ['אושרו', 'Approved'], rejected: ['נדחו', 'Rejected'] };
  const button = (action, id, he, en, cls = '') => `<button class="btn small ${cls}" type="button" data-action="${action}" data-id="${esc(id)}"><span lang="he">${esc(he)}</span><span class="en" lang="en">${esc(en)}</span></button>`;

  // Show whichever language is there; when only English exists, it gets the big line.
  const text = (he, en) => he ? bi(he, en) : `<span class="bi"><span class="he" lang="en" dir="ltr">${esc(en)}</span></span>`;
  // The picture settings being edited (zoom and the spot it starts on); null when there is no picture.
  let editPic = null;
  const pictureOf = () => editPic ? { ...editPic } : {};
  async function load() {
    games = (await api('/api/games')).games;
    if (!games.some(g => g.slug === current) && current !== 'new') current = games[0]?.slug ?? 'new';
    subs = current === 'new' ? [] : (await api(`/api/admin/submissions?slug=${encodeURIComponent(current)}&status=${status}`)).submissions;
  }
  function question(s) {
    const q = s.question;
    if (editing === s.id) return editForm(s);
    const when = new Date(s.createdAt).toLocaleString('he-IL', { day: 'numeric', month: 'numeric', hour: '2-digit', minute: '2-digit' });
    return `<article class="card aq" id="s-${esc(s.id)}">
      <div class="aq-meta"><span class="badge ${s.status}">${bi(...statusNames[s.status])}</span><span>${esc(s.author || 'ללא שם · no name')}</span><span>${esc(when)}</span><span>${q.seconds} שניות · ${q.seconds}s</span>${q.translated && s.status === 'pending' ? `<span class="badge tr">${bi('תורגם אוטומטית – כדאי לבדוק', 'Auto-translated, check it')}</span>` : ''}</div>
      <div class="aq-q">${text(q.textHe, q.text)}</div>
      ${q.image ? picture(q) : ''}
      <ol class="aq-answers">${q.answers.map((a, i) => `<li class="${i === q.correctIndex ? 'right' : ''}"><span class="aq-mark">${i === q.correctIndex ? '✓' : i + 1}</span>${text(q.answersHe[i], a)}</li>`).join('')}</ol>
      <div class="aq-actions">
        ${s.status !== 'approved' ? button('approve', s.id, 'אישור', 'Approve', 'ok wide') : ''}
        ${button('edit', s.id, 'עריכה', 'Edit', 'alt')}
        ${s.status === 'pending' ? button('reject', s.id, 'דחייה', 'Reject', 'bad') : ''}
        ${s.status !== 'pending' ? button('delete', s.id, 'מחיקה', 'Delete', 'bad') : ''}
      </div></article>`;
  }
  // Picture questions: what the board shows first, and the whole picture.
  const picture = q => `<div class="sp-frames aq-pic">
      <figure><figcaption>${bi('מה רואים בהתחלה', 'What shows first')} · ${q.zoom}×</figcaption><div class="sp-frame"><img src="${esc(q.image)}" alt="" style="transform-origin:${q.focusX}% ${q.focusY}%;transform:scale(${q.zoom})"></div></figure>
      <figure><figcaption>${bi('התמונה המלאה', 'Whole picture')}</figcaption><div class="sp-frame"><img src="${esc(q.image)}" alt=""></div></figure>
    </div>`;
  function editPicture() {
    const p = editPic;
    return `<div class="sp" id="epic">
      <p class="hint">${bi('לחצו על התמונה כדי לבחור מה רואים קודם, וכוונו את ההגדלה.', 'Tap the picture to choose what shows first, and set the zoom.')}</p>
      <div class="sp-frames">
        <figure><figcaption>${bi('לחצו לבחירת נקודה', 'Tap to choose the spot')}</figcaption><div class="sp-frame sp-full" id="epic-full"><img src="${esc(p.image)}" alt=""><span class="sp-dot" style="left:${p.focusX}%;top:${p.focusY}%"></span></div></figure>
        <figure><figcaption>${bi('מה רואים בהתחלה', 'What shows first')}</figcaption><div class="sp-frame"><img id="epic-start" src="${esc(p.image)}" alt="" style="transform-origin:${p.focusX}% ${p.focusY}%;transform:scale(${p.zoom})"></div></figure>
      </div>
      <div class="sp-zoom"><span class="sp-zoom-label">${bi('כמה מוגדל בהתחלה', 'Starting zoom')}</span><div class="sp-zoom-row"><button type="button" class="zstep" data-step="-0.5" aria-label="Zoom out">−</button><input type="range" id="epic-zoom" min="1" max="10" step="0.5" value="${p.zoom}" aria-label="Starting zoom"><button type="button" class="zstep" data-step="0.5" aria-label="Zoom in">+</button><output>${p.zoom}×</output></div></div>
      <button type="button" class="sq-remove" data-action="remove-pic" data-id=""><span lang="he">הסרת התמונה</span><span lang="en">Remove picture</span></button>
    </div>`;
  }
  function updateEditPicture() {
    const box = document.getElementById('epic'); if (!box || !editPic) return;
    box.querySelector('.sp-dot').style.left = `${editPic.focusX}%`; box.querySelector('.sp-dot').style.top = `${editPic.focusY}%`;
    const start = document.getElementById('epic-start'); start.style.transformOrigin = `${editPic.focusX}% ${editPic.focusY}%`; start.style.transform = `scale(${editPic.zoom})`;
    box.querySelector('output').textContent = `${editPic.zoom}×`;
  }
  page.addEventListener('pointerdown', event => {
    const full = event.target.closest('#epic-full'); if (!full || !editPic) return;
    const r = full.getBoundingClientRect();
    editPic.focusX = Math.round(Math.min(100, Math.max(0, (event.clientX - r.left) / r.width * 100)));
    editPic.focusY = Math.round(Math.min(100, Math.max(0, (event.clientY - r.top) / r.height * 100)));
    updateEditPicture();
  });
  page.addEventListener('input', event => { if (event.target.id === 'epic-zoom' && editPic) { editPic.zoom = Number(event.target.value); updateEditPicture(); } });
  function editForm(s) {
    const q = s.question, rows = [0, 1, 2, 3].map(i => `<div class="sa">
      <label class="ok-pick" title="התשובה הנכונה · Correct answer"><input type="radio" name="ec" value="${i}" ${i === q.correctIndex ? 'checked' : ''}><span>✓</span></label>
      <input lang="he" dir="rtl" id="eh${i}" maxlength="300" placeholder="תשובה ${i + 1}" value="${esc(q.answersHe[i] ?? '')}">
      <input lang="en" dir="ltr" id="ee${i}" maxlength="300" placeholder="Answer ${i + 1}" value="${esc(q.answers[i] ?? '')}"></div>`).join('');
    return `<article class="card aq editing">
      <div class="sq-text"><textarea lang="he" dir="rtl" id="eqh" rows="2" placeholder="השאלה">${esc(q.textHe)}</textarea><textarea lang="en" dir="ltr" id="eqe" rows="2" placeholder="Question in English">${esc(q.text)}</textarea></div>
      ${editPic ? editPicture() : ''}
      <div class="sq-label">${bi('תשובות · סמנו ✓ ליד הנכונה', 'Answers · tap ✓ next to the correct one')}</div>${rows}
      <div class="sq-foot"><label class="sec">${bi('שניות', 'Seconds')}<input id="esec" type="number" min="5" max="300" value="${q.seconds}" style="width:90px"></label></div>
      ${s.status === 'approved' ? `<p class="hint">${bi('השינוי יעודכן גם במשחק.', 'The change is saved in the game too.')}</p>` : ''}
      <div class="aq-actions">${s.status === 'approved'
        ? button('update', s.id, 'שמירת השינויים', 'Save changes', 'ok wide')
        : button('approve-edited', s.id, 'שמירה ואישור', 'Save and approve', 'ok wide') + button('save', s.id, 'שמירה בלי לאשר', 'Save only', 'alt')}${button('cancel', s.id, 'ביטול', 'Cancel', 'alt')}</div></article>`;
  }
  function links(g) {
    const origin = location.origin, row = (he, en, path) => `<div class="al"><span class="al-name">${bi(he, en)}</span><a class="al-url" href="${esc(path)}" target="_blank" dir="ltr">${esc(origin.replace(/^https?:\/\//, '') + path)}</a><button class="btn small alt" type="button" data-copy="${esc(origin + path)}"><span lang="he">העתקה</span><span class="en" lang="en">Copy</span></button></div>`;
    return `<details class="card alinks"${subs.length ? '' : ' open'}><summary>${bi('קישורים למשחק', 'Game links')}<span class="hint">${g.questionCount} שאלות במשחק · ${g.questionCount} questions in the game</span></summary>
      ${row('שליחת שאלות', 'Send questions', `/g/${g.slug}/submit`)}
      ${row('הצטרפות שחקנים', 'Players join', `/g/${g.slug}/join`)}
      ${row('מסך המנחה', 'Host screen', `/g/${g.slug}/`)}
      ${row('לוח למקרן', 'Projector board', `/g/${g.slug}/board`)}
    </details>${g.samples ? `<div class="card samples"><span>${bi(`במשחק יש עוד ${g.samples} שאלות לדוגמה (לחם, טבעות, דבש, כינור, אוקיינוס).`, `The game still has ${g.samples} sample questions (bread, rings, honey, violin, ocean).`)}</span>${button('remove-samples', g.slug, 'הסרת שאלות הדוגמה', 'Remove sample questions', 'bad')}</div>` : ''}`;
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
    const tabs = games.map(x => `<button type="button" data-tab="${esc(x.slug)}" class="${x.slug === current ? 'on' : ''}">${bi(x.titleHe || x.title, x.titleHe ? x.title : '')}${x.pending ? `<span class="count">${x.pending}</span>` : ''}</button>`).join('') + `<button type="button" data-tab="new" class="${current === 'new' ? 'on' : ''}">${bi('+ משחק חדש', 'New game')}</button>`;
    const filters = Object.entries(statusNames).map(([key, [he, en]]) => `<button type="button" data-status="${key}" class="${key === status ? 'on' : ''}">${bi(he, en)}${key === 'pending' && g?.pending ? `<span class="count">${g.pending}</span>` : ''}</button>`).join('');
    const empty = `<div class="card empty">${bi(status === 'pending' ? 'אין שאלות שממתינות לאישור' : 'אין כאן שאלות', status === 'pending' ? 'No questions waiting' : 'No questions here')}</div>`;
    const body = current === 'new' ? newGame() : `${links(g)}<div class="tabs seg">${filters}</div>${subs.length ? subs.map(question).join('') : empty}`;
    page.innerHTML = `${top(navLink('/', 'כל המשחקים', 'All games') + '<button type="button" id="logout"><span lang="he">יציאה</span><span class="en" lang="en">Sign out</span></button>')}<main class="admin-page"><h1>${bi('ניהול שאלות', 'Question admin')}</h1>${note}${games.length > 0 ? `<div class="tabs">${tabs}</div>` : ''}${body}</main>`;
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
    if (action === 'remove-pic') { editPic = null; document.getElementById('epic')?.remove(); return; }
    if (action === 'edit') { editing = id; const q = subs.find(x => x.id === id)?.question; editPic = q?.image ? { image: q.image, zoom: q.zoom ?? 3, focusX: q.focusX ?? 50, focusY: q.focusY ?? 50 } : null; render(); return; }
    if (action === 'cancel') { editing = null; render(); return; }
    if (action === 'delete' && !confirm('למחוק? · Delete?')) return;
    if (action === 'remove-samples') {
      if (!confirm('להסיר את שאלות הדוגמה מהמשחק? · Remove the sample questions from the game?')) return;
      el.disabled = true;
      try { const r = await api(`/api/admin/games/${encodeURIComponent(id)}/remove-samples`, {}); note = `<div class="card msg ok">${bi(`שאלות הדוגמה הוסרו. במשחק יש עכשיו ${r.questionCount} שאלות.`, `Sample questions removed. The game now has ${r.questionCount} questions.`)}</div>`; }
      catch (error) { note = `<div class="card msg err">${esc(error.message)}</div>`; }
      await refresh(); return;
    }
    el.disabled = true; note = '';
    try {
      let body = {};
      if (['approve-edited', 'save', 'update'].includes(action)) {
        const v = x => document.getElementById(x).value;
        body = { question: { text: v('eqe'), textHe: v('eqh'), answers: [0, 1, 2, 3].map(i => v(`ee${i}`)), answersHe: [0, 1, 2, 3].map(i => v(`eh${i}`)), correctIndex: Number(document.querySelector('input[name=ec]:checked')?.value ?? -1), seconds: Number(v('esec')), ...pictureOf() } };
      }
      const result = await api(`/api/admin/submissions/${id}/${action === 'approve-edited' ? 'approve' : action}`, body);
      editing = null;
      if (result.saved) note = `<div class="card msg ok">${bi('השינויים נשמרו. השאלה עדיין ממתינה.', 'Saved. The question is still waiting.')}</div>`;
      if (result.updated) note = `<div class="card msg ok">${bi('השאלה עודכנה במשחק.', 'The question was updated in the game.')}</div>`;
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
