'use strict';
// My games: make a game, open its screens, change its characters, buy a pass.
(async () => {
  const { esc, bi, api, top, me, money } = window.Site;
  const page = document.getElementById('page');
  const params = new URLSearchParams(location.search);
  const btn = (href, he, en, cls = '') => `<a class="btn ${cls}" href="${esc(href)}"><span lang="he">${esc(he)}</span><span class="en" lang="en">${esc(en)}</span></a>`;
  const button = (attrs, he, en, cls = '') => `<button type="button" class="btn ${cls}" ${attrs}><span lang="he">${esc(he)}</span><span class="en" lang="en">${esc(en)}</span></button>`;
  const themes = { auto: ['לפי התאריך', 'By date'], hanukkah: ['חנוכה: יוונים מול חשמונאים', 'Hanukkah: Greeks vs Maccabees'], animals: ['חיות, בלי קבוצות', 'Animals, no teams'] };
  const num = n => Number(n ?? 0).toLocaleString('en-US');
  const planNames = { admin: ['ללא הגבלה', 'Unlimited'], free: ['חינם', 'Free'], promo: ['חינם · מבצע השקה', 'Free · launch offer'], member: ['מנוי', 'Member'], pass: ['כרטיס משחק', 'Game pass'] };
  let note = '';
  if (params.get('paid') === 'member') note = `<div class="card msg ok">${bi('תודה! המנוי פעיל.', 'Thank you! Your membership is on.')}</div>`;
  else if (params.get('paid') === 'minutes') note = `<div class="card msg ok">${bi('תודה! הדקות נוספו.', 'Thank you! The minutes were added.')}</div>`;
  else if (params.get('paid')) note = `<div class="card msg ok">${bi('תודה! הכרטיס למשחק פעיל.', 'Thank you! The game pass is on.')}</div>`;

  async function render() {
    const [data, m, { pricing }] = await Promise.all([api('/api/games'), me(), api('/api/pricing')]);
    const member = m.user?.member;
    const cards = data.games.map(g => {
      const base = `/g/${g.slug}`, plan = planNames[g.plan] ?? planNames.free;
      const passes = g.owner !== 'guest' && g.owner !== 'admin' && g.plan !== 'admin' && m.user
        ? `<details class="buy"><summary>${bi('עוד שחקנים וטלפון', 'More players and phone')}</summary><div class="actions">${pricing.passes.map(p => button(`data-buy="${esc(p.id)}" data-slug="${esc(g.slug)}"`, `עד ${p.players} שחקנים · ${num(p.minutes)} דק׳ · ${money(member ? p.price * (100 - pricing.memberDiscountPercent) / 100 : p.price, pricing.currency)}`, `Up to ${p.players} · ${num(p.minutes)} min · ${money(member ? p.price * (100 - pricing.memberDiscountPercent) / 100 : p.price, pricing.currency)}`, 'alt')).join('')}</div><p class="hint">${bi(`הכרטיס פעיל ${pricing.passDays} ימים${member ? ` · ${pricing.memberDiscountPercent}% הנחת מנוי` : ''}`, `The pass lasts ${pricing.passDays} days${member ? ` · ${pricing.memberDiscountPercent}% member discount` : ''}`)}</p>${g.phone && g.phoneMinutes !== null ? `<div class="actions">${button(`data-buy="minutes" data-slug="${esc(g.slug)}"`, `${num(pricing.extra.minutes)} דקות טלפון נוספות · ${money(pricing.extra.price, pricing.currency)}`, `${num(pricing.extra.minutes)} more phone minutes · ${money(pricing.extra.price, pricing.currency)}`, 'alt')}</div>` : ''}${window.Site.agree('בתשלום אתם מסכימים', 'By paying you agree to the')}</details>` : '';
      return `<section class="card game">
        <h2>${bi(g.titleHe, g.title)}</h2>
        <div class="meta">${bi(`${g.questionCount} שאלות · עד ${g.players} שחקנים · ${g.phone ? (g.phoneMinutes === null ? 'אפשר להתקשר' : `${num(g.phoneMinutes)} דקות טלפון נשארו`) : 'רק באתר'} · ${plan[0]}${g.code ? ` · קוד ${g.code}` : ''}`, `${g.questionCount} questions · up to ${g.players} players · ${g.phone ? (g.phoneMinutes === null ? 'phone call-in' : `${num(g.phoneMinutes)} phone minutes left`) : 'web only'} · ${plan[1]}${g.code ? ` · code ${g.code}` : ''}`)}${g.owner === 'guest' ? `<div class="hint">${bi('משחק אורח: נמחק אחרי יום בלי שימוש. שמרו את השאלות כקובץ zip במסך המנחה.', 'Guest game: deleted after a day unused. Save the questions as a zip on the host screen.')}</div>` : ''}${data.admin && g.ownerEmail ? `<div class="hint" dir="ltr">${esc(g.ownerEmail)}</div>` : ''}</div>
        <div class="actions">
          ${btn(`${base}/`, 'מסך המנחה', 'Host screen')}
          ${btn(`${base}/board`, 'לוח למקרן', 'Projector board', 'alt')}
          ${btn(`${base}/join`, 'קישור לשחקנים', 'Players link', 'alt')}
          ${btn(`${base}/submit`, 'שליחת שאלות', 'Send questions', 'alt')}
          ${btn(`/admin#${g.slug}`, g.pending ? `${g.pending} שאלות ממתינות` : 'שאלות שנשלחו', g.pending ? `${g.pending} waiting` : 'Sent questions', g.pending ? 'ok' : 'alt')}
        </div>
        <label>${bi('דמויות', 'Characters')}<select data-theme="${esc(g.slug)}">${Object.entries(themes).map(([k, [he, en]]) => `<option value="${k}" ${g.theme === k ? 'selected' : ''} data-sub="${esc(Site.french ? he : en)}">${esc(Site.french ? en : he)}</option>`).join('')}</select></label>
        ${passes}
        ${g.slug !== 'rosenthal' ? `<div class="actions">${button(`data-delete="${esc(g.slug)}"`, 'מחיקת המשחק', 'Delete game', 'bad small')}</div>` : ''}
      </section>`;
    }).join('');
    const make = data.signedIn || data.admin ? `<form class="card" id="new"><h2>${bi('משחק חדש', 'New game')}</h2>
        <label for="nh">${bi('שם בעברית', 'Name in Hebrew')}</label><input id="nh" lang="he" dir="rtl" maxlength="120">
        <label for="ne">${bi('שם באנגלית', 'Name in English')}</label><input id="ne" lang="en" dir="ltr" maxlength="120">
        <div class="actions" style="margin-top:8px"><button class="btn" type="submit"><span lang="he">יצירה</span><span class="en" lang="en">Create</span></button></div></form>`
      : `<section class="card">${bi('כדי לשמור משחקים, פתחו חשבון.', 'Make an account to keep your games.')}<div class="actions">${btn('/login?mode=signup', 'פתיחת חשבון', 'Create an account')}${btn('/login', 'כניסה', 'Sign in', 'alt')}</div></section>`;
    const status = m.user ? `<section class="card">${member
      ? bi(`מנוי פעיל עד ${new Date(m.user.memberUntil).toLocaleDateString('he-IL')}`, `Member until ${new Date(m.user.memberUntil).toLocaleDateString('en-GB')}`)
      : bi('חשבון חינם', 'Free account')}<div class="actions">${btn('/plans', member ? 'מחירים' : 'הצטרפות למנוי', member ? 'Prices' : 'Become a member', 'alt')}</div></section>` : '';
    page.innerHTML = `${top()}<main><h1>${bi('המשחקים שלי', 'My games')}</h1>${note}<div id="msg"></div>${status}<div class="games">${cards || `<div class="card">${bi('עדיין אין משחקים', 'No games yet')}</div>`}</div>${make}</main>`;
  }
  const show = (error) => { document.getElementById('msg').innerHTML = `<div class="card msg err">${esc(error.message)}</div>`; scrollTo(0, 0); };
  page.addEventListener('submit', async event => {
    if (event.target.id !== 'new') return;
    event.preventDefault();
    try { const { slug } = await api('/api/games', { title: document.getElementById('ne').value, titleHe: document.getElementById('nh').value }); location.href = `/g/${slug}/`; }
    catch (error) { show(error); }
  });
  page.addEventListener('change', async event => {
    const slug = event.target.dataset.theme; if (!slug) return;
    try { await api(`/api/games/${slug}`, { theme: event.target.value }, 'PATCH'); } catch (error) { show(error); }
  });
  page.addEventListener('click', async event => {
    const del = event.target.closest('[data-delete]'), buy = event.target.closest('[data-buy]');
    try {
      if (del && confirm('למחוק את המשחק וכל השאלות שלו? · Delete this game and all its questions?')) { await api(`/api/games/${del.dataset.delete}/delete`, {}); await render(); }
      if (buy) await window.Site.buy(buy.dataset.buy === 'minutes' ? { kind: 'minutes', slug: buy.dataset.slug } : { kind: 'pass', slug: buy.dataset.slug, passId: buy.dataset.buy });
    } catch (error) { show(error); }
  });
  try { await render(); } catch (error) { page.innerHTML = `${top()}<main><div class="card msg err">${esc(error.message)}</div></main>`; }
})();
