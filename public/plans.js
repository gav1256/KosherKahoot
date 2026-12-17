'use strict';
// Prices: free, membership, and one-time passes for bigger games.
(async () => {
  const { esc, bi, api, top, me, money } = window.Site;
  const page = document.getElementById('page');
  const [{ pricing: p, forSale: sale }, m] = await Promise.all([api('/api/pricing'), me()]);
  const member = m.user?.member;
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
    <div class="games">
      <section class="card game"><h2>${bi('חינם', 'Free')}</h2>
        ${promo ? `<div class="meta"><b>${bi(`מבצע השקה עד ${promoEndHe}`, `Launch offer until ${promoEnd}`, `אריינפיר־אנבאט ביז ${promoEndHe}`, `Offre de lancement jusqu’au ${promoEnd}`)}</b></div>
        <div class="meta">${bi(`עד ${Math.max(p.free.players, promo.players)} שחקנים באתר · ${num(promo.minutes)} דקות טלפון במתנה לכל חשבון (פעם אחת) · אורחים: רק באתר`, `Up to ${Math.max(p.free.players, promo.players)} web players · ${num(promo.minutes)} free phone minutes for each account (once) · guests: web only`, `ביז ${Math.max(p.free.players, promo.players)} שפילער אויפן זייטל · ${num(promo.minutes)} טעלעפאן־מינוטן אומזיסט פאר יעדן חשבון (איין מאל) · געסט: נאר אויפן זייטל`, `Jusqu’à ${Math.max(p.free.players, promo.players)} joueurs web · ${num(promo.minutes)} minutes de téléphone offertes par compte (une fois) · invités : web seulement`)}</div>` : `<div class="meta">${bi(`עד ${p.free.players} שחקנים · רק באתר · אפשר גם כאורח`, `Up to ${p.free.players} players · web only · guests too`, `ביז ${p.free.players} שפילער · נאר אויפן זייטל · אויך אלס גאסט`, `Jusqu’à ${p.free.players} joueurs · web seulement · invités aussi`)}</div>`}
        <div class="actions"><a class="btn alt" href="/" data-track="start_game" data-track-label="plans-free">${bi('להתחיל', 'Start')}</a></div></section>
      ${sale && !sale.member ? '' : `      <section class="card game"><h2>${bi('מנוי', 'Membership')} · ${cur(p.member.price)}</h2>
        <div class="meta">${bi(`${p.member.days} ימים · עד ${p.member.players} שחקנים בכל משחק · ${num(p.member.minutes)} דקות טלפון · ${p.memberDiscountPercent}% הנחה על משחקים גדולים`, `${p.member.days} days · up to ${p.member.players} players in every game · ${num(p.member.minutes)} phone minutes · ${p.memberDiscountPercent}% off big games`, `${p.member.days} טעג · ביז ${p.member.players} שפילער אין יעדע שפיל · ${num(p.member.minutes)} טעלעפאן־מינוטן · ${p.memberDiscountPercent}% הנחה אויף גרויסע שפילן`, `${p.member.days} jours · jusqu’à ${p.member.players} joueurs par partie · ${num(p.member.minutes)} minutes de téléphone · ${p.memberDiscountPercent} % de remise sur les grandes parties`)}</div>
        <div class="actions">${m.user ? `<button class="btn" type="button" data-buy="member" data-track="buy" data-track-label="member">${bi(member ? 'הארכת המנוי' : 'הצטרפות', member ? 'Extend' : 'Join')}</button>` : `<a class="btn" href="/login?mode=signup&next=/plans" data-track="buy" data-track-label="member-signup">${bi('פתיחת חשבון', 'Create an account')}</a>`}</div></section>`}
      <section class="card game"><h2>${bi('משחק גדול חד-פעמי', 'One big game')}</h2>
        <div class="meta">${bi(`כרטיס למשחק אחד, פעיל ${p.passDays} ימים, עם טלפון`, `A pass for one game, for ${p.passDays} days, with phone call-in`, `א בילעט פאר איין שפיל, ${p.passDays} טעג, מיט טעלעפאן`, `Un pass pour une partie, pendant ${p.passDays} jours, avec appel téléphonique`)}</div>
        <ol class="aq-answers">${p.passes.filter(x => !sale || sale.passIds.includes(x.id)).map(x => `<li>${bi(`עד ${x.players} שחקנים · ${num(x.minutes)} דקות טלפון · ${cur(x.price)}${member ? ` · למנויים ${cur(x.price * (100 - p.memberDiscountPercent) / 100)}` : ''}`, `Up to ${x.players} players · ${num(x.minutes)} phone minutes · ${cur(x.price)}${member ? ` · members ${cur(x.price * (100 - p.memberDiscountPercent) / 100)}` : ''}`, `ביז ${x.players} שפילער · ${num(x.minutes)} טעלעפאן־מינוטן · ${cur(x.price)}${member ? ` · פאר אבאנענטן ${cur(x.price * (100 - p.memberDiscountPercent) / 100)}` : ''}`, `Jusqu’à ${x.players} joueurs · ${num(x.minutes)} minutes de téléphone · ${cur(x.price)}${member ? ` · abonnés ${cur(x.price * (100 - p.memberDiscountPercent) / 100)}` : ''}`)}</li>`).join('')}</ol>
        <p class="hint">${bi('קונים את הכרטיס בדף "המשחקים שלי", ליד המשחק.', 'Buy the pass on "My games", next to the game.')}</p>
        <p class="hint">${bi(`דקות טלפון נספרות לכל מתקשר: 50 מתקשרים במשחק של 20 דקות = 1,000 דקות. שחקנים באתר לא נספרים. נגמרו? ${num(p.extra.minutes)} דקות נוספות ב-${cur(p.extra.price)}.`, `Phone minutes count per caller: 50 callers in a 20-minute game = 1,000 minutes. Web players don't count. Ran out? ${num(p.extra.minutes)} more minutes for ${cur(p.extra.price)}.`, `טעלעפאן־מינוטן ווערן גערעכנט פאר יעדן רופער: 50 רופער אין א שפיל פון 20 מינוט = 1,000 מינוט. שפילער אויפן זייטל ווערן נישט גערעכנט. אויסגעגאנגען? ${num(p.extra.minutes)} נאך מינוטן פאר ${cur(p.extra.price)}.`, `Les minutes de téléphone comptent par appelant : 50 appelants dans une partie de 20 minutes = 1 000 minutes. Les joueurs web ne comptent pas. Plus de minutes ? ${num(p.extra.minutes)} minutes de plus pour ${cur(p.extra.price)}.`)}</p>
        <div class="actions"><a class="btn alt" href="/games">${bi('המשחקים שלי', 'My games')}</a></div></section>
    </div>${window.Site.agree('pay')}</main>`;
  page.addEventListener('click', async event => {
    if (!event.target.closest('[data-buy]')) return;
    try { await window.Site.buy({ kind: 'member' }); }
    catch (error) { document.getElementById('msg').innerHTML = `<div class="card msg err">${esc(error.message)}</div>`; }
  });
})();
