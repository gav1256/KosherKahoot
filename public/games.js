'use strict';
// My games: make a game, open its screens, change its characters, buy a pass.
(async () => {
  const { esc, bi, pair, plain, tx, L, api, top, me, money } = window.Site;
  const page = document.getElementById('page');
  const params = new URLSearchParams(location.search);
  // Text is (Hebrew, English[, Yiddish, French]); see lang.js.
  const btn = (href, t, cls = '', track = '') => `<a class="btn ${cls}" href="${esc(href)}"${track}>${pair(...t)}</a>`;
  // Site statistics: the main buttons send a click count (public/stats.js).
  const track = (event, label) => ` data-track="${event}" data-track-label="${esc(label)}"`;
  const button = (attrs, t, cls = '') => `<button type="button" class="btn ${cls}" ${attrs}>${pair(...t)}</button>`;
  const themes = { auto: ['לפי התאריך', 'By date'], hanukkah: ['חנוכה: יוונים מול חשמונאים', 'Hanukkah: Greeks vs Maccabees'], animals: ['חיות, בלי קבוצות', 'Animals, no teams'] };
  const num = n => Number(n ?? 0).toLocaleString('en-US');
  const day = d => new Date(d).toLocaleDateString(L.locale(L.primary));
  const planNames = { admin: ['ללא הגבלה', 'Unlimited'], free: ['חינם', 'Free'], promo: ['חינם · מבצע השקה', 'Free · launch offer'], member: ['מנוי', 'Member'], pass: ['כרטיס משחק', 'Game pass'] };
  // The quiz's two languages: the main one, and a second one or none.
  const langOpt = (k, selected) => `<option value="${k}" ${selected ? 'selected' : ''}>${esc(L.NAMES[k][0])}</option>`;
  const secondOpts = (first, current) => `<option value="none" ${current && current !== first && current !== 'none' ? '' : 'selected'}>${esc(tx('בלי', 'None'))}</option>${L.LANGS.filter(k => k !== first).map(k => langOpt(k, k === current)).join('')}`;
  let note = '';
  if (params.get('paid') === 'member') note = `<div class="card msg ok">${bi('תודה! המנוי פעיל.', 'Thank you! Your membership is on.')}</div>`;
  else if (params.get('paid') === 'minutes') note = `<div class="card msg ok">${bi('תודה! הדקות נוספו.', 'Thank you! The minutes were added.')}</div>`;
  else if (params.get('paid')) note = `<div class="card msg ok">${bi('תודה! הכרטיס למשחק פעיל.', 'Thank you! The game pass is on.')}</div>`;

  let currency; // the one the prices on the page are in
  async function render() {
    const [data, m, { pricing, forSale: sale, currencies }] = await Promise.all([api('/api/games'), me(), window.Site.pricing()]);
    currency = pricing.currency;
    const member = m.user?.member;
    const cards = data.games.map(g => {
      const base = `/g/${g.slug}`, plan = planNames[g.plan] ?? planNames.free;
      const passes = g.owner !== 'guest' && g.owner !== 'admin' && g.plan !== 'admin' && m.user
        ? `<details class="buy" data-slug="${esc(g.slug)}"><summary>${bi('עוד מתקשרים בטלפון', 'More phone callers')}</summary>${window.Site.currencySwitch(currencies, currency)}<div class="actions">${pricing.passes.filter(p => !sale || sale.passIds.includes(p.id)).map(p => { const price = money(member ? p.price * (100 - pricing.memberDiscountPercent) / 100 : p.price, pricing.currency); return button(`data-buy="${esc(p.id)}" data-slug="${esc(g.slug)}"${track('buy', `pass-${p.id}`)}`, [`עד ${p.players} מתקשרים · ${num(p.minutes)} דק׳ · ${price}`, `Up to ${p.players} callers · ${num(p.minutes)} min · ${price}`, `ביז ${p.players} רופער · ${num(p.minutes)} מינ׳ · ${price}`, `Jusqu’à ${p.players} appelants · ${num(p.minutes)} min · ${price}`], 'alt'); }).join('')}</div><p class="hint">${bi(`הכרטיס פעיל ${pricing.passDays} ימים${member ? ` · ${pricing.memberDiscountPercent}% הנחת מנוי` : ''}`, `The pass lasts ${pricing.passDays} days${member ? ` · ${pricing.memberDiscountPercent}% member discount` : ''}`, `דער בילעט גילט ${pricing.passDays} טעג${member ? ` · ${pricing.memberDiscountPercent}% הנחה פאר אבאנענטן` : ''}`, `Le pass dure ${pricing.passDays} jours${member ? ` · ${pricing.memberDiscountPercent} % de remise abonné` : ''}`)}</p>${g.phone && g.phoneMinutes !== null && (!sale?.minutesFor || sale.minutesFor.includes(g.plan)) ? `<div class="actions">${button(`data-buy="minutes" data-slug="${esc(g.slug)}"${track('buy', 'minutes')}`, [`${num(pricing.extra.minutes)} דקות טלפון נוספות · ${money(pricing.extra.price, pricing.currency)}`, `${num(pricing.extra.minutes)} more phone minutes · ${money(pricing.extra.price, pricing.currency)}`, `${num(pricing.extra.minutes)} נאך טעלעפאן־מינוטן · ${money(pricing.extra.price, pricing.currency)}`, `${num(pricing.extra.minutes)} minutes de téléphone en plus · ${money(pricing.extra.price, pricing.currency)}`], 'alt')}</div>` : ''}${window.Site.agree('pay')}</details>` : '';
      return `<section class="card game">
        <h2>${bi(g.titleHe, g.title)}</h2>
        <div class="meta">${bi(`${g.questionCount} שאלות · עד ${g.players} שחקנים · ${g.phone ? (g.phoneMinutes === null ? 'אפשר להתקשר' : `עד ${g.callers} מתקשרים, ${num(g.phoneMinutes)} דקות טלפון נשארו`) : 'רק באתר'} · ${plan[0]}${g.code ? ` · קוד ${g.code}` : ''}`, `${g.questionCount} questions · up to ${g.players} players · ${g.phone ? (g.phoneMinutes === null ? 'phone call-in' : `up to ${g.callers} callers, ${num(g.phoneMinutes)} phone minutes left`) : 'web only'} · ${plan[1]}${g.code ? ` · code ${g.code}` : ''}`,
          `${g.questionCount} פראגעס · ביז ${g.players} שפילער · ${g.phone ? (g.phoneMinutes === null ? 'מען קען אריינרופן' : `ביז ${g.callers} רופער, ${num(g.phoneMinutes)} טעלעפאן־מינוטן געבליבן`) : 'נאר אויפן זייטל'} · ${L.text('yi', plan[0], plan[1])}${g.code ? ` · קאד ${g.code}` : ''}`,
          `${g.questionCount} questions · jusqu’à ${g.players} joueurs · ${g.phone ? (g.phoneMinutes === null ? 'appel téléphonique possible' : `jusqu’à ${g.callers} appelants, ${num(g.phoneMinutes)} minutes de téléphone restantes`) : 'web seulement'} · ${L.text('fr', plan[0], plan[1])}${g.code ? ` · code ${g.code}` : ''}`)}${g.owner === 'guest' ? `<div class="hint">${bi('משחק אורח: נמחק אחרי יום בלי שימוש. שמרו את השאלות כקובץ zip במסך המנחה.', 'Guest game: deleted after a day unused. Save the questions as a zip on the host screen.')}</div>` : ''}${data.admin && g.ownerEmail ? `<div class="hint" dir="ltr">${esc(g.ownerEmail)}</div>` : ''}</div>
        <div class="actions">
          ${btn(`${base}/`, ['מסך המנחה', 'Host screen'], '', track('start_game', 'host-screen'))}
          ${btn(`${base}/board`, ['לוח למקרן', 'Projector board'], 'alt')}
          ${btn(`${base}/join`, ['קישור לשחקנים', 'Players link'], 'alt')}
          ${btn(`${base}/submit`, ['שליחת שאלות', 'Send questions'], 'alt')}
          ${btn(`/admin#${g.slug}`, g.pending ? [`${g.pending} שאלות ממתינות`, `${g.pending} waiting`, `${g.pending} ווארטן`, `${g.pending} en attente`] : ['שאלות שנשלחו', 'Sent questions'], g.pending ? 'ok' : 'alt')}
        </div>
        <label>${bi('דמויות', 'Characters')}<select data-theme="${esc(g.slug)}">${Object.entries(themes).map(([k, [he, en]]) => `<option value="${k}" ${g.theme === k ? 'selected' : ''} data-sub="${esc(L.secondary ? L.text(L.secondary, he, en) : '')}">${esc(tx(he, en))}</option>`).join('')}</select></label>
        ${passes}
        ${g.slug !== 'rosenthal' ? `<div class="actions">${button(`data-delete="${esc(g.slug)}"`, ['מחיקת המשחק', 'Delete game'], 'bad small')}</div>` : ''}
      </section>`;
    }).join('');
    const make = data.signedIn || data.admin ? `<form class="card" id="new"><h2>${bi('משחק חדש', 'New game')}</h2>
        <label for="nm">${bi('שם המשחק (בכל שפה)', 'Game name (any language)')}</label><input id="nm" dir="auto" maxlength="120" required> <div class="lang-pick"><label>${bi('השפה הראשית של החידון', 'Main quiz language')}<select id="ql1">${L.LANGS.map(k => langOpt(k, k === L.primary)).join('')}</select></label><label>${bi('שפה שנייה', 'Second language')}<select id="ql2">${secondOpts(L.primary, L.secondary)}</select></label></div><p class="hint">${bi('השאלות והתשובות נכתבות בשפות האלה. אפשר לשנות אחר כך בסדנת החידון.', 'Questions and answers are written in these languages. You can change them later in the quiz workshop.')}</p>
        <div class="actions" style="margin-top:8px"><button class="btn" type="submit"${track('start_game', 'create')}>${pair('יצירה', 'Create')}</button></div></form>`
      : `<section class="card">${bi('כדי לשמור משחקים, פתחו חשבון.', 'Make an account to keep your games.')}<div class="actions">${btn('/login?mode=signup', ['פתיחת חשבון', 'Create an account'])}${btn('/login', ['כניסה', 'Sign in'], 'alt')}</div></section>`;
    const status = m.user ? `<section class="card">${member
      ? bi(`מנוי פעיל עד ${day(m.user.memberUntil)}`, `Member until ${day(m.user.memberUntil)}`, `אבאנענט ביז ${day(m.user.memberUntil)}`, `Abonné jusqu’au ${day(m.user.memberUntil)}`)
      : bi('חשבון חינם', 'Free account')}<div class="actions">${btn('/plans', member || (sale && !sale.member) ? ['מחירים', 'Prices'] : ['הצטרפות למנוי', 'Become a member'], 'alt')}</div></section>` : '';
    page.innerHTML = `${top()}<main><h1>${bi('המשחקים שלי', 'My games')}</h1>${note}<div id="msg"></div>${status}<div class="games">${cards || `<div class="card">${bi('עדיין אין משחקים', 'No games yet')}</div>`}</div>${make}<div id="two-step"></div></main>`;
    if (m.user) window.TwoStep.card(document.getElementById('two-step')).catch(() => {});
  }
  const show = (error) => { document.getElementById('msg').innerHTML = `<div class="card msg err">${esc(error.message)}</div>`; scrollTo(0, 0); };
  page.addEventListener('submit', async event => {
    if (event.target.id !== 'new') return;
    event.preventDefault();
    try { const name = document.getElementById('nm').value.trim(); const first = document.getElementById('ql1').value, second = document.getElementById('ql2').value;
      const { slug } = await api('/api/games', { title: name, titleHe: name, languages: second === 'none' ? [first] : [first, second] }); location.href = `/g/${slug}/`; }
    catch (error) { show(error); }
  });
  page.addEventListener('change', async event => {
    if (event.target.id === 'ql1') { const two = document.getElementById('ql2'); two.innerHTML = secondOpts(event.target.value, two.value); return; }
    const slug = event.target.dataset.theme; if (!slug) return;
    try { await api(`/api/games/${slug}`, { theme: event.target.value }, 'PATCH'); } catch (error) { show(error); }
  });
  page.addEventListener('click', async event => {
    const pick = event.target.closest('[data-currency]');
    if (pick) {
      const slug = pick.closest('details')?.dataset.slug;
      window.Site.setCurrency(pick.dataset.currency);
      try { await render(); const box = page.querySelector(`details.buy[data-slug="${slug}"]`); if (box) { box.open = true; box.querySelector('[data-currency].on')?.focus(); } } catch (error) { show(error); }
      return;
    }
    const del = event.target.closest('[data-delete]'), buy = event.target.closest('[data-buy]');
    try {
      if (del && confirm(plain('למחוק את המשחק וכל השאלות שלו?', 'Delete this game and all its questions?'))) { await api(`/api/games/${del.dataset.delete}/delete`, {}); await render(); }
      if (buy) await window.Site.buy(buy.dataset.buy === 'minutes' ? { kind: 'minutes', slug: buy.dataset.slug, currency } : { kind: 'pass', slug: buy.dataset.slug, passId: buy.dataset.buy, currency });
    } catch (error) { show(error); }
  });
  try { await render(); } catch (error) { page.innerHTML = `${top()}<main><div class="card msg err">${esc(error.message)}</div></main>`; }
})();
