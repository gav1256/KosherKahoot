'use strict';
// Prices: free, membership, and one-time passes for bigger games.
(async () => {
  const { esc, bi, top, me, money } = window.Site;
  const page = document.getElementById('page');
  const [{ pricing: p, forSale: sale, currencies }, m] = await Promise.all([window.Site.pricing(), me()]);
  const member = m.user?.member;
  const web = p.free.webPlayers;
  const cur = v => money(v, p.currency);
  const num = n => Number(n ?? 0).toLocaleString('en-US');
  const params = new URLSearchParams(location.search);
  // Launch offer: on until the end of promo.until (Israel time).
  const promo = p.promo?.until && Date.now() <= Date.parse(`${p.promo.until}T23:59:59+02:00`) ? p.promo : null;
  const promoEnd = promo ? new Date(`${promo.until}T12:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' }) : '';
  const promoEndHe = promo ? new Date(`${promo.until}T12:00:00Z`).toLocaleDateString('he-IL', { day: 'numeric', month: 'long', year: 'numeric' }) : '';
  page.innerHTML = `${top()}<main><h1>${bi('מחירים', 'Prices')}</h1>
    ${params.get('paid') === '0' ? `<div class="card msg err">${bi('התשלום לא הושלם. לא חויבתם.', 'The payment was not finished. You were not charged.')}</div>` : ''}
    ${params.get('paid') === 'pending' ? `<div class="card msg err">${bi('התשלום התקבל אבל עוד לא הופעל. נא לפנות למנהל האתר.', 'Your payment was received but is not on yet. Please contact the site admin.')}</div>` : ''}
    ${m.payments === 'sandbox' ? `<div class="card msg">${bi('מצב ניסיון: התשלומים לא אמיתיים.', 'Test mode: payments are not real.')}</div>` : ''}
    <div id="msg"></div>
    ${window.Site.currencySwitch(currencies, p.currency)}
    <div class="games">
      <section class="card game"><h2>${bi('חינם', 'Free')}</h2>
        <div class="meta">${bi(`עד ${web} שחקנים מהסמארטפון או מהדפדפן · אפשר גם כאורח`, `Up to ${web} players on smartphones or in a browser · guests too`, `ביז ${web} שפילער אויפן סמארטפאן אדער אין בראוזער · אויך אלס גאסט`, `Jusqu’à ${web} joueurs sur smartphone ou navigateur · invités aussi`)}</div>
        ${promo ? `<div class="meta"><b>${bi(`מבצע השקה עד ${promoEndHe}`, `Launch offer until ${promoEnd}`, `אריינפיר־אנבאט ביז ${promoEndHe}`, `Offre de lancement jusqu’au ${promoEnd}`)}</b></div>
        <div class="meta">${bi(`${num(promo.minutes)} דקות טלפון במתנה לכל חשבון (פעם אחת), עד ${promo.players} מתקשרים במשחק`, `${num(promo.minutes)} free phone minutes for each account (once), up to ${promo.players} callers in a game`, `${num(promo.minutes)} טעלעפאן־מינוטן אומזיסט פאר יעדן חשבון (איין מאל), ביז ${promo.players} רופער אין א שפיל`, `${num(promo.minutes)} minutes de téléphone offertes par compte (une fois), jusqu’à ${promo.players} appelants par partie`)}</div>` : ''}
        <div class="actions"><a class="btn alt" href="/" data-track="start_game" data-track-label="plans-free">${bi('להתחיל', 'Start')}</a></div></section>
      ${sale && !sale.member ? '' : `      <section class="card game"><h2>${bi('מנוי', 'Membership')} · ${cur(p.member.price)}</h2>
        <div class="meta">${bi(`${p.member.days} ימים · עד ${p.member.players} מתקשרים בכל משחק · ${num(p.member.minutes)} דקות טלפון · ${p.memberDiscountPercent}% הנחה על כרטיסים`, `${p.member.days} days · up to ${p.member.players} callers in every game · ${num(p.member.minutes)} phone minutes · ${p.memberDiscountPercent}% off passes`, `${p.member.days} טעג · ביז ${p.member.players} רופער אין יעדע שפיל · ${num(p.member.minutes)} טעלעפאן־מינוטן · ${p.memberDiscountPercent}% הנחה אויף בילעטן`, `${p.member.days} jours · jusqu’à ${p.member.players} appelants par partie · ${num(p.member.minutes)} minutes de téléphone · ${p.memberDiscountPercent} % de remise sur les pass`)}</div>
        <div class="actions">${m.user ? `<button class="btn" type="button" data-buy="member" data-track="buy" data-track-label="member">${bi(member ? 'הארכת המנוי' : 'הצטרפות', member ? 'Extend' : 'Join')}</button>` : `<a class="btn" href="/login?mode=signup&next=/plans" data-track="buy" data-track-label="member-signup">${bi('פתיחת חשבון', 'Create an account')}</a>`}</div></section>`}
      <section class="card game"><h2>${bi('משחק אחד עם טלפון', 'One game with phone')}</h2>
        <div class="meta">${bi(`כרטיס למשחק אחד, פעיל ${p.passDays} ימים, למשתתפים שמצטרפים בשיחת טלפון. בסמארטפון ובדפדפן תמיד חינם.`, `A pass for one game, for ${p.passDays} days, for players who join by phone call. Smartphones and browsers are always free.`, `א בילעט פאר איין שפיל, ${p.passDays} טעג, פאר שפילער וואס רופן אריין. סמארטפאן און בראוזער זענען אלעמאל אומזיסט.`, `Un pass pour une partie, pendant ${p.passDays} jours, pour les joueurs qui appellent par téléphone. Smartphones et navigateurs restent gratuits.`)}</div>
        <ol class="aq-answers">${p.passes.filter(x => !sale || sale.passIds.includes(x.id)).map(x => `<li>${bi(`עד ${x.players} מתקשרים · ${num(x.minutes)} דקות טלפון · ${cur(x.price)}${member ? ` · למנויים ${cur(x.price * (100 - p.memberDiscountPercent) / 100)}` : ''}`, `Up to ${x.players} callers · ${num(x.minutes)} phone minutes · ${cur(x.price)}${member ? ` · members ${cur(x.price * (100 - p.memberDiscountPercent) / 100)}` : ''}`, `ביז ${x.players} רופער · ${num(x.minutes)} טעלעפאן־מינוטן · ${cur(x.price)}${member ? ` · פאר אבאנענטן ${cur(x.price * (100 - p.memberDiscountPercent) / 100)}` : ''}`, `Jusqu’à ${x.players} appelants · ${num(x.minutes)} minutes de téléphone · ${cur(x.price)}${member ? ` · abonnés ${cur(x.price * (100 - p.memberDiscountPercent) / 100)}` : ''}`)}</li>`).join('')}</ol>
        <p class="hint">${bi('קונים את הכרטיס בדף "המשחקים שלי", ליד המשחק.', 'Buy the pass on "My games", next to the game.')}</p>
        <p class="hint">${bi(`דקות טלפון נספרות לכל מתקשר: 50 מתקשרים במשחק של 20 דקות = 1,000 דקות. שחקנים באתר לא נספרים. נגמרו? ${num(p.extra.minutes)} דקות נוספות ב-${cur(p.extra.price)}.`, `Phone minutes count per caller: 50 callers in a 20-minute game = 1,000 minutes. Web players don't count. Ran out? ${num(p.extra.minutes)} more minutes for ${cur(p.extra.price)}.`, `טעלעפאן־מינוטן ווערן גערעכנט פאר יעדן רופער: 50 רופער אין א שפיל פון 20 מינוט = 1,000 מינוט. שפילער אויפן זייטל ווערן נישט גערעכנט. אויסגעגאנגען? ${num(p.extra.minutes)} נאך מינוטן פאר ${cur(p.extra.price)}.`, `Les minutes de téléphone comptent par appelant : 50 appelants dans une partie de 20 minutes = 1 000 minutes. Les joueurs web ne comptent pas. Plus de minutes ? ${num(p.extra.minutes)} minutes de plus pour ${cur(p.extra.price)}.`)}</p>
        <div class="actions"><a class="btn alt" href="/games">${bi('המשחקים שלי', 'My games')}</a></div></section>
    </div>${window.Site.agree('pay')}</main>`;
  page.addEventListener('click', async event => {
    const pick = event.target.closest('[data-currency]');
    if (pick) { window.Site.setCurrency(pick.dataset.currency); location.reload(); return; }
    if (!event.target.closest('[data-buy]')) return;
    try { await window.Site.buy({ kind: 'member', currency: p.currency }); }
    catch (error) { document.getElementById('msg').innerHTML = `<div class="card msg err">${esc(error.message)}</div>`; }
  });
})();
