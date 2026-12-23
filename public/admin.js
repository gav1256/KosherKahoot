'use strict';
// Admin: review the questions people sent and approve them into each game.
(async () => {
  const { esc, bi, api, top, navLink, money } = window.Site;
  let isAdmin = false, extra = {};
  const special = { _users: ['חשבונות', 'Accounts'], _prices: ['מחירים', 'Prices'], _phone: ['קו הטלפון', 'Phone line'], _money: ['כספים', 'Money'], _tax: ['מיסים', 'Taxes'], _security: ['אבטחה', 'Security'] };
  const page = document.getElementById('page');
  let games = [], subs = [], current = location.hash.slice(1), status = 'pending', editing = null, note = '';
  // A question can have more than one right answer (correctIndexes); older ones have only correctIndex.
  const isRight = (q, i) => (Array.isArray(q.correctIndexes) && q.correctIndexes.length ? q.correctIndexes : [q.correctIndex]).includes(i);
  const statusNames = { pending: ['ממתינות', 'Waiting'], approved: ['אושרו', 'Approved'], rejected: ['נדחו', 'Rejected'] };
  const button = (action, id, he, en, cls = '') => `<button class="btn small ${cls}" type="button" data-action="${action}" data-id="${esc(id)}"><span lang="he">${esc(he)}</span><span class="en" lang="en">${esc(en)}</span></button>`;

  // Show whichever language is there; when only English exists, it gets the big line.
  const text = (he, en) => he ? bi(he, en) : `<span class="bi"><span class="he" lang="en" dir="ltr">${esc(en)}</span></span>`;
  // Yiddish and French text of a sent question, shown under the Hebrew and English when there is any.
  const otherText = (yi, fr) => [[yi, 'yi', 'rtl'], [fr, 'fr', 'ltr']].filter(([t]) => t).map(([t, l, d]) => `<div class="aq-extra" lang="${l}" dir="${d}">${esc(t)}</div>`).join('');
  // The languages a question has boxes for: Hebrew and English always, Yiddish and French when sent.
  const extraLangs = q => [['yi', 'textYi', 'answersYi', 'rtl'], ['fr', 'textFr', 'answersFr', 'ltr']].filter(([, t, a]) => q[t] !== undefined || q[a] !== undefined);
  // The picture settings being edited (zoom and the spot it starts on); null when there is no picture.
  let editPic = null;
  const pictureOf = () => editPic ? { ...editPic } : {};
  // Signed out: go and sign in, then come back to the tab that was opened. Admin tabs need the site password.
  const adminTab = tab => tab === 'new' || Boolean(special[tab]);
  function signIn(tab) { location.replace(`/login?next=/admin${adminTab(tab) ? '&mode=site' : ''}${tab ? `#${tab}` : ''}`); }
  // Returns false when the page is leaving for the sign-in page.
  async function load() {
    const data = await api('/api/games');
    games = data.games; isAdmin = data.admin;
    // An old guest cookie still opens this page, so an empty list here can just mean "signed out".
    if (!isAdmin && (adminTab(current) || (!data.signedIn && !games.length))) { signIn(current); return false; }
    const ok = games.some(g => g.slug === current) || (isAdmin && (current === 'new' || special[current]));
    if (!ok) current = games[0]?.slug ?? (isAdmin ? 'new' : '');
    subs = []; extra = {};
    if (current === '_users') [extra.users, extra.pricing] = await Promise.all([api('/api/admin/users').then(r => r.users), api('/api/pricing').then(r => r.pricing)]);
    else if (current === '_prices') ({ pricing: extra.pricing, promoUsedMinutes: extra.promoUsedMinutes } = await api('/api/admin/pricing'));
    else if (current === '_money') await window.AdminMoney.load();
    else if (current === '_tax') await window.AdminTax.load();
    else if (current === '_security') extra.security = await api('/api/admin/two-step');
    else if (current === '_phone') extra.line = await api('/api/admin/phone-line').catch(error => ({ error: error.message }));
    else if (current && current !== 'new') subs = (await api(`/api/admin/submissions?slug=${encodeURIComponent(current)}&status=${status}`)).submissions;
  }
  function question(s) {
    const q = s.question;
    if (editing === s.id) return editForm(s);
    const when = new Date(s.createdAt).toLocaleString('he-IL', { day: 'numeric', month: 'numeric', hour: '2-digit', minute: '2-digit' });
    return `<article class="card aq" id="s-${esc(s.id)}">
      <div class="aq-meta"><span class="badge ${s.status}">${bi(...statusNames[s.status])}</span><span>${esc(s.author || 'ללא שם · no name')}</span><span>${esc(when)}</span><span>${q.seconds} שניות · ${q.seconds}s</span>${q.translated && s.status === 'pending' ? `<span class="badge tr">${bi('תורגם אוטומטית – כדאי לבדוק', 'Auto-translated, check it')}</span>` : ''}</div>
      <div class="aq-q">${q.textHe || q.text ? text(q.textHe, q.text) : ''}${otherText(q.textYi, q.textFr)}</div>
      ${q.image ? picture(q) : ''}
      <ol class="aq-answers">${q.answers.map((a, i) => `<li class="${isRight(q, i) ? 'right' : ''}"><span class="aq-mark">${isRight(q, i) ? '✓' : i + 1}</span>${q.answersHe[i] || a ? text(q.answersHe[i], a) : ''}${otherText(q.answersYi?.[i], q.answersFr?.[i])}</li>`).join('')}</ol>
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
      <label class="ok-pick" title="התשובה הנכונה · Correct answer"><input type="checkbox" name="ec" value="${i}" ${isRight(q, i) ? 'checked' : ''}><span>✓</span></label>
      <input lang="he" dir="rtl" id="eh${i}" maxlength="300" placeholder="תשובה ${i + 1}" value="${esc(q.answersHe[i] ?? '')}">
      <input lang="en" dir="ltr" id="ee${i}" maxlength="300" placeholder="Answer ${i + 1}" value="${esc(q.answers[i] ?? '')}">${extraLangs(q).map(([l, , a, d]) => `<input lang="${l}" dir="${d}" id="e${l}${i}" maxlength="300" placeholder="${l} ${i + 1}" value="${esc(q[a]?.[i] ?? '')}">`).join('')}</div>`).join('');
    return `<article class="card aq editing">
      <div class="sq-text"><textarea lang="he" dir="rtl" id="eqh" rows="2" placeholder="השאלה">${esc(q.textHe)}</textarea><textarea lang="en" dir="ltr" id="eqe" rows="2" placeholder="Question in English">${esc(q.text)}</textarea>${extraLangs(q).map(([l, t, , d]) => `<textarea lang="${l}" dir="${d}" id="eq${l}" rows="2">${esc(q[t] ?? '')}</textarea>`).join('')}</div>
      ${editPic ? editPicture() : ''}
      <div class="sq-label">${bi('תשובות · סמנו ✓ ליד כל תשובה נכונה', 'Answers · tap ✓ next to every correct one')}</div>${rows}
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
  // ----- site admin pages -----
  const day = t => t ? new Date(t).toLocaleDateString('he-IL') : '—';
  function usersPage() {
    return `<div class="card"><h2>${bi('חשבונות', 'Accounts')}</h2>${extra.users.length ? extra.users.map(u => `<div class="user-row"><div><strong dir="ltr">${esc(u.email)}</strong>${u.name ? ` · ${esc(u.name)}` : ''}</div>
      <div class="hint">${esc(`${u.games} משחקים · ${u.memberUntil > Date.now() ? `מנוי עד ${day(u.memberUntil)} · ${u.phoneMinutes ?? 0} דקות` : 'חינם'}${u.isAdmin ? ' · מנהל' : ''}${u.twoStep ? ' · כניסה בשני שלבים' : ''}${u.emailConfirmed ? ' · האימייל אושר' : ' · האימייל לא אושר'}${u.notCustomer ? ' · לא ברשימת הלקוחות' : ''}`)} · ${esc(`${u.games} games · ${u.memberUntil > Date.now() ? `member · ${u.phoneMinutes ?? 0} min` : 'free'}${u.emailConfirmed ? ' · email confirmed' : ' · email not confirmed'}${u.notCustomer ? ' · not in the customer list' : ''}`)}</div>
      <div class="actions">${button('member30', u.id, '+30 ימי מנוי', '+30 member days', 'small ok')}${u.memberUntil > Date.now() ? button('member0', u.id, 'ביטול מנוי', 'End membership', 'small bad') : ''}${button('setpass', u.id, 'סיסמה חדשה', 'New password', 'small alt')}${u.twoStep ? button('twostep0', u.id, 'כיבוי כניסה בשני שלבים', 'Turn off two-step sign-in', 'small alt') : ''}${u.notCustomer ? button('customer1', u.id, 'החזרה לרשימת הלקוחות', 'Put back in customer list', 'small alt') : button('customer0', u.id, 'חשבון שלי: לא לקוח', 'My own account: not a customer', 'small alt')}${u.isAdmin ? '' : button('deluser', u.id, 'מחיקת החשבון', 'Delete account', 'small bad')}</div></div>`).join('') : bi('עדיין אין חשבונות', 'No accounts yet')}</div>`;
  }
  function pricesPage() {
    const p = extra.pricing, n = (id, v, step = '1') => `<input id="${id}" type="number" min="0" step="${step}" value="${esc(v)}" style="width:110px" dir="ltr">`;
    // One price box for each currency: <id> in shekels, <id>-USD, <id>-GBP.
    const price = (id, ils, other) => [['', '₪', ils], ...Object.keys(p.prices).map(c => [`-${c}`, { USD: '$', GBP: '£' }[c] ?? c, other(c)])].map(([suffix, sign, v]) => `<label>${bi(`מחיר ${sign}`, `Price ${sign}`)} ${n(`${id}${suffix}`, v, '0.01')}</label>`).join(' ');
    return `<form class="card" id="prices"><h2>${bi('מחירים ומגבלות', 'Prices and limits')}</h2>
      <p class="hint">${bi('בישראל רואים מחירים בשקלים, בבריטניה בפאונד ובכל שאר העולם בדולר. אפשר להחליף מטבע בדף המחירים. מטבע שחסר בו מחיר לא מוצג.', 'Israel sees shekels, the UK pounds, and everyone else dollars. Visitors can switch on the prices page. A currency with a missing price is not offered.')}</p>
      <h3>${bi('חינם', 'Free')}</h3><label>${bi('שחקנים באתר, בכל משחק', 'Web players, in every game')} ${n('pfree', p.free.webPlayers)}</label>
      <h3>${bi('מבצע השקה (חינם)', 'Launch offer (free)')}</h3><label>${bi('עד תאריך (ריק = כבוי)', 'Until (empty = off)')} <input id="ppu" type="date" value="${esc(p.promo?.until ?? '')}" style="width:180px" dir="ltr"></label> <label>${bi('שיחות חינם במשחקים מתחת ל־(שחקנים)', 'Free calls in games under (players)')} ${n('ppp', p.promo.under)}</label> <label>${bi('דקות חינם לחשבון ביום', 'Free minutes per account per day')} ${n('ppm', p.promo.dayMinutes)}</label> <label>${bi('תקרת דקות חינם בחודש', 'Free phone minutes cap per month')} ${n('ppc', p.promo?.monthlyCap ?? 15000)}</label>
      ${extra.promoUsedMinutes != null ? `<p class="hint">${bi(`החודש נוצלו ${extra.promoUsedMinutes} דקות חינם`, `Free minutes used this month: ${extra.promoUsedMinutes}`)}</p>` : ''}
      <h3>${bi('תשלום לפי טלפון', 'Pay per phone')}</h3><div class="row">${price('pfe', p.phone.each, c => p.prices[c].phone.each)} ${bi('לכל טלפון שהצטרף', 'for each phone that joined')}</div><div class="row">${price('pfm', p.phone.min, c => p.prices[c].phone.min)} ${bi('מינימום למשחק', 'minimum for a game')}</div><label>${bi('דקות לכל טלפון', 'Minutes per phone')} ${n('pfn', p.phone.minutes)}</label> <label>${bi('ימים פתוח (עד 5)', 'Days open (up to 5)')} ${n('pfd', p.phone.days)}</label>
      <h3>${bi('מנוי', 'Membership')}</h3>${price('pmp', p.member.price, c => p.prices[c].member)} <label>${bi('ימים', 'Days')} ${n('pmd', p.member.days)}</label> <label>${bi('מתקשרים', 'Callers')} ${n('pmn', p.member.players)}</label> <label>${bi('דקות טלפון', 'Phone minutes')} ${n('pmm', p.member.minutes)}</label>
      <h3>${bi('המחיר הגבוה ביותר לפי מספר טלפונים', 'The most a game costs, by number of phones')}</h3><p class="hint">${bi('הימים והדקות הם לכרטיסים שנותנים ביד.', 'The days and minutes are for passes you give by hand.')}</p><label>${bi('ימים', 'Days')} ${n('pdays', p.passDays)}</label>
      ${p.passes.map((x, i) => `<div class="row"><label>${bi('מתקשרים', 'Callers')} ${n(`pp${i}`, x.players)}</label> ${price(`pr${i}`, x.price, c => p.prices[c].passes[x.id])} <label>${bi('דקות טלפון', 'Phone minutes')} ${n(`pm${i}`, x.minutes)}</label></div>`).join('')}
      <h3>${bi('דקות נוספות למשחק', 'Extra minutes for a game')}</h3><label>${bi('דקות', 'Minutes')} ${n('pxm', p.extra.minutes)}</label> ${price('pxp', p.extra.price, c => p.prices[c].extra)}
      <p class="hint">${bi('דקות נספרות לכל מתקשר, מעוגלות לדקה שלמה.', 'Minutes count per caller, rounded up to whole minutes.')}</p>
      <div class="actions"><button class="btn" type="submit">${bi('שמירה', 'Save')}</button></div></form>`;
  }
  function securityPage() {
    const s = extra.security; if (!s) return ''; // still loading
    if (extra.newCodes) return `<div class="card">${window.TwoStep.codes(extra.newCodes)}</div>`;
    return `<form class="card" id="security"><h2>${bi('כניסת מנהל בשני שלבים', 'Two-step admin sign-in')}</h2>
      ${s.off ? `<div class="msg err">${bi('השלב השני כבוי זמנית (ADMIN_2FA_OFF). אפסו, מחקו את ההגדרה ב-Cloudflare והיכנסו שוב.', 'The second step is switched off for now (ADMIN_2FA_OFF). Reset it, delete that setting in Cloudflare and sign in again.')}</div>` : ''}
      <p>${s.on ? bi(`פועלת. נשארו ${s.codesLeft} קודי גיבוי.`, `On. ${s.codesLeft} backup codes left.`) : bi('עוד לא הוגדרה. תוגדר בכניסה הבאה.', 'Not set up yet. It is set up at the next sign-in.')}</p>
      ${s.on ? `${s.off ? '' : window.TwoStep.codeBox(true).replace(bi('קוד גיבוי', 'Backup code'), bi('קוד מהאפליקציה או קוד גיבוי', 'Code from the app, or a backup code')).replace(' autofocus', '')}
      <div class="actions" style="margin-top:8px">${s.off ? '' : `<button class="btn" type="submit" value="codes">${bi('קודי גיבוי חדשים', 'New backup codes')}</button>`}<button class="btn alt" type="submit" value="reset">${bi('הגדרה מחדש (טלפון חדש)', 'Set up again (new phone)')}</button></div>` : ''}</form>`;
  }
  function phonePage() {
    const l = extra.line;
    if (l.error) return `<div class="card msg err">${esc(l.error)}</div>`;
    return `<div class="card"><h2>${bi('קו הטלפון המשותף', 'Shared phone line')}</h2>
      <p class="phone-big" dir="ltr">${esc(l.number || '—')}</p>
      <p>${l.online ? bi('השיחות מגיעות לאתר. מתקשרים מקישים את קוד המשחק.', 'Calls come to this website. Callers type the game code.') : l.pc ? bi('השיחות הולכות למחשב (התוכנה המקומית).', 'Calls go to the PC (the local program).') : bi('השיחות לא מגיעות לאתר כרגע.', 'Calls are not coming to this website now.')}</p>
      <div class="actions">${button('line-online', '', 'להעביר את השיחות לאתר', 'Send calls to this website', l.online ? 'alt' : 'ok')}${button('line-pc', '', 'להחזיר את המספר למחשב', 'Give the number back to the PC', 'alt')}</div></div>`;
  }
  function render() {
    const g = games.find(x => x.slug === current);
    // The site admin sees every game on "My games"; here only the site's own games (and the open one).
    const tabs = games.filter(x => !isAdmin || x.owner === 'admin' || x.slug === current).map(x => `<button type="button" data-tab="${esc(x.slug)}" class="${x.slug === current ? 'on' : ''}">${bi(x.titleHe || x.title, x.titleHe ? x.title : '')}${x.pending ? `<span class="count">${x.pending}</span>` : ''}</button>`).join('') + (isAdmin ? `<button type="button" data-tab="new" class="${current === 'new' ? 'on' : ''}">${bi('+ משחק חדש', 'New game')}</button>` + Object.entries(special).map(([k, [he, en]]) => `<button type="button" data-tab="${k}" class="${current === k ? 'on' : ''}">${bi(he, en)}</button>`).join('') : '');
    const filters = Object.entries(statusNames).map(([key, [he, en]]) => `<button type="button" data-status="${key}" class="${key === status ? 'on' : ''}">${bi(he, en)}${key === 'pending' && g?.pending ? `<span class="count">${g.pending}</span>` : ''}</button>`).join('');
    const empty = `<div class="card empty">${bi(status === 'pending' ? 'אין שאלות שממתינות לאישור' : 'אין כאן שאלות', status === 'pending' ? 'No questions waiting' : 'No questions here')}</div>`;
    const body = current === 'new' ? newGame() : current === '_users' ? usersPage() : current === '_prices' ? pricesPage() : current === '_security' ? securityPage() : current === '_phone' ? phonePage() : current === '_money' ? window.AdminMoney.render() : current === '_tax' ? window.AdminTax.render() : !g ? `<div class="card empty">${bi('אין לכם עדיין משחקים', 'You have no games yet')}</div>` : `${links(g)}<div class="tabs seg">${filters}</div>${subs.length ? subs.map(question).join('') : empty}`;
    page.innerHTML = `${top()}<main class="admin-page"><h1>${bi(isAdmin ? 'ניהול' : 'שאלות שנשלחו', isAdmin ? 'Admin' : 'Sent questions')}</h1>${note}${tabs ? `<div class="tabs">${tabs}</div>` : ''}${body}</main>`;
    if (current === '_money') window.AdminMoney.bindTips(page);
  }
  async function refresh() {
    try { if (await load() === false) return; }
    catch (error) { if (error.status === 401) { signIn(current); return; } note = `<div class="card msg err">${esc(error.message)}</div>`; }
    render();
  }
  page.addEventListener('click', async event => {
    const el = event.target.closest('button'); if (!el) return;
    if (el.dataset.money && await window.AdminMoney.onClick(el, render)) return;
    if (el.dataset.tax && await window.AdminTax.onClick(el, render)) return;
    if ('tsDone' in el.dataset) { extra.newCodes = null; await refresh(); return; }
    if (el.id === 'logout') { await api('/api/logout', {}); location.href = '/'; return; }
    if (el.dataset.copy) { try { await navigator.clipboard.writeText(el.dataset.copy); el.querySelector('[lang=he]').textContent = 'הועתק'; } catch { /* select manually */ } return; }
    if (el.dataset.tab) { current = el.dataset.tab; location.hash = current; editing = null; note = ''; await refresh(); return; }
    if (el.dataset.status) { status = el.dataset.status; editing = null; await refresh(); return; }
    const { action, id } = el.dataset; if (!action) return;
    if (action === 'remove-pic') { editPic = null; document.getElementById('epic')?.remove(); return; }
    if (action === 'edit') { editing = id; const q = subs.find(x => x.id === id)?.question; editPic = q?.image ? { image: q.image, zoom: q.zoom ?? 3, focusX: q.focusX ?? 50, focusY: q.focusY ?? 50 } : null; render(); return; }
    if (action === 'cancel') { editing = null; render(); return; }
    if (['member30', 'member0', 'setpass', 'twostep0', 'customer0', 'customer1', 'deluser', 'line-online', 'line-pc'].includes(action)) {
      try {
        if (action === 'member30') await api(`/api/admin/users/${id}`, { addPhoneMinutes: extra.pricing?.member?.minutes ?? 0, memberDays: 30 });
        if (action === 'member0' && confirm('לבטל את המנוי? · End the membership?')) await api(`/api/admin/users/${id}`, { memberDays: 0 });
        if (action === 'twostep0' && confirm('לכבות את הכניסה בשני שלבים בחשבון הזה? · Turn off two-step sign-in for this account?')) await api(`/api/admin/users/${id}`, { twoStep: false });
        if (action === 'customer0' || action === 'customer1') await api(`/api/admin/users/${id}`, { notCustomer: action === 'customer0' });
        if (action === 'deluser') {
          // Cannot be undone, so the email address has to be typed.
          const email = extra.users.find(u => u.id === id)?.email, typed = prompt(`למחיקת החשבון וכל המשחקים שלו לתמיד, כתבו את האימייל שלו · To delete this account and all its games for good, type its email address:\n${email}`);
          if (typed !== null) {
            if (typed.trim().toLowerCase() !== email) throw new Error('האימייל לא תואם, החשבון לא נמחק · The email does not match. Nothing was deleted.');
            await api(`/api/admin/users/${id}/delete`, {}); note = `<div class="card msg ok">${bi('החשבון נמחק', 'Account deleted')}</div>`;
          }
        }
        if (action === 'setpass') { const pw = prompt('סיסמה חדשה (לפחות 6 תווים) · New password (6+ characters)'); if (pw) { await api(`/api/admin/users/${id}`, { password: pw }); note = `<div class="card msg ok">${bi('הסיסמה נקבעה', 'Password set')}</div>`; } }
        if (action === 'line-online' || action === 'line-pc') { el.disabled = true; await api('/api/admin/phone-line', { target: action === 'line-online' ? 'online' : 'pc' }); }
      } catch (error) { note = `<div class="card msg err">${esc(error.message)}</div>`; }
      await refresh(); return;
    }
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
        body = { question: { text: v('eqe'), textHe: v('eqh'), answers: [0, 1, 2, 3].map(i => v(`ee${i}`)), answersHe: [0, 1, 2, 3].map(i => v(`eh${i}`)), correctIndexes: [...document.querySelectorAll('input[name=ec]:checked')].map(box => Number(box.value)), seconds: Number(v('esec')), ...pictureOf() } };
        for (const l of ['yi', 'fr']) if (document.getElementById(`eq${l}`)) Object.assign(body.question, { [l === 'yi' ? 'textYi' : 'textFr']: v(`eq${l}`), [l === 'yi' ? 'answersYi' : 'answersFr']: [0, 1, 2, 3].map(i => v(`e${l}${i}`)) });
      }
      const result = await api(`/api/admin/submissions/${id}/${action === 'approve-edited' ? 'approve' : action}`, body);
      editing = null;
      if (result.saved) note = `<div class="card msg ok">${bi('השינויים נשמרו. השאלה עדיין ממתינה.', 'Saved. The question is still waiting.')}</div>`;
      if (result.updated) note = `<div class="card msg ok">${bi('השאלה עודכנה במשחק.', 'The question was updated in the game.')}</div>`;
      if (result.questionCount) note = `<div class="card msg ok">${bi(`השאלה נוספה. במשחק יש עכשיו ${result.questionCount} שאלות.`, `Added. The game now has ${result.questionCount} questions.`)}</div>`;
    } catch (error) { note = `<div class="card msg err">${esc(error.message)}</div>`; }
    await refresh();
  });
  page.addEventListener('change', event => { void window.AdminMoney.onChange(event, render); void window.AdminTax.onChange(event, render); });
  page.addEventListener('submit', async event => {
    if (await window.AdminMoney.onSubmit(event, render)) return;
    if (await window.AdminTax.onSubmit(event, render)) return;
    if (event.target.id === 'prices') {
      event.preventDefault();
      const v = id => document.getElementById(id).value, p = extra.pricing;
      try {
        await api('/api/admin/pricing', { prices: Object.fromEntries(Object.keys(p.prices).map(c => [c, { member: v(`pmp-${c}`), phone: { each: v(`pfe-${c}`), min: v(`pfm-${c}`) }, extra: v(`pxp-${c}`), passes: Object.fromEntries(p.passes.map((x, i) => [x.id, v(`pr${i}-${c}`)])) }])), free: { webPlayers: v('pfree') }, promo: { until: v('ppu'), under: v('ppp'), dayMinutes: v('ppm'), monthlyCap: v('ppc') }, phone: { each: v('pfe'), min: v('pfm'), minutes: v('pfn'), days: v('pfd') }, member: { price: v('pmp'), days: v('pmd'), players: v('pmn'), minutes: v('pmm') }, extra: { minutes: v('pxm'), price: v('pxp') }, passDays: v('pdays'), passes: p.passes.map((x, i) => ({ id: x.id, players: v(`pp${i}`), price: v(`pr${i}`), minutes: v(`pm${i}`) })) }, 'PUT');
        note = `<div class="card msg ok">${bi('המחירים נשמרו', 'Prices saved')}</div>`;
      } catch (error) { note = `<div class="card msg err">${esc(error.message)}</div>`; }
      await refresh(); return;
    }
    if (event.target.id === 'security') {
      event.preventDefault();
      const action = event.submitter?.value ?? 'codes';
      if (action === 'reset' && !confirm('להגדיר מחדש? תצאו מכל המכשירים ותסרקו קוד חדש בכניסה. · Set up again? You will be signed out everywhere and scan a new code when you sign in.')) return;
      try {
        const result = await api('/api/admin/two-step', { action, code: document.getElementById('code')?.value });
        if (action === 'reset') { signIn('_security'); return; }
        note = ''; extra.newCodes = result.codes; render(); return;
      } catch (error) { note = `<div class="card msg err">${esc(error.message)}</div>`; }
      await refresh(); return;
    }
    if (event.target.id !== 'new') return;
    event.preventDefault();
    const v = x => document.getElementById(x).value.trim();
    try { const { slug } = await api('/api/admin/games', { slug: v('ns'), title: v('ne'), titleHe: v('nh') }); current = slug; location.hash = slug; note = `<div class="card msg ok">${bi('המשחק נוצר', 'Game created')}</div>`; }
    catch (error) { note = `<div class="card msg err">${esc(error.message)}</div>`; }
    await refresh();
  });
  window.addEventListener('hashchange', async () => { const next = location.hash.slice(1); if (next && next !== current) { current = next; editing = null; note = ''; await refresh(); } });
  await refresh();
})();
