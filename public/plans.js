'use strict';
// Prices: what is free, and paying per phone (a slider shows the most a game can cost), and membership.
(async () => {
  const { esc, bi, top, me, money, phonesPicker } = window.Site;
  const page = document.getElementById('page');
  const [{ pricing: p, currencies }, m] = await Promise.all([window.Site.pricing(), me()]);
  const web = p.free.webPlayers, most = Math.max(...p.passes.map(x => x.price));
  const cur = v => money(v, p.currency);
  const num = n => Number(n ?? 0).toLocaleString('en-US');
  const params = new URLSearchParams(location.search);
  // Launch offer: on until the end of promo.until (Israel time).
  const promo = p.promo?.until && Date.now() <= Date.parse(`${p.promo.until}T23:59:59+02:00`) ? p.promo : null;
  const promoEnd = promo ? new Date(`${promo.until}T12:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' }) : '';
  const promoEndHe = promo ? new Date(`${promo.until}T12:00:00Z`).toLocaleDateString('he-IL', { day: 'numeric', month: 'long', year: 'numeric' }) : '';
  const promoEndFr = promo ? new Date(`${promo.until}T12:00:00Z`).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' }) : '';
  page.innerHTML = `${top()}<main><h1>${bi('מחירים', 'Prices')}</h1>
    ${params.get('paid') === '0' ? `<div class="card msg err">${bi('התשלום לא הושלם. לא חויבתם.', 'The payment was not finished. You were not charged.')}</div>` : ''}
    ${params.get('paid') === 'pending' ? `<div class="card msg err">${bi('התשלום התקבל אבל עוד לא הופעל. נא לפנות למנהל האתר.', 'Your payment was received but is not on yet. Please contact the site admin.')}</div>` : ''}
    ${m.payments === 'sandbox' ? `<div class="card msg">${bi('מצב ניסיון: התשלומים לא אמיתיים.', 'Test mode: payments are not real.')}</div>` : ''}
    <div id="msg"></div>
    ${window.Site.currencySwitch(currencies, p.currency)}
    <section class="card lead"><h2>${bi(`משחקים חינם עם עד ${web} סמארטפונים`, `Play free with up to ${web} smartphones`, `שפילט אומזיסט מיט ביז ${web} סמארטפאנען`, `Jouez gratuitement avec jusqu’à ${web} smartphones`)}</h2>
      <p>${promo
        ? bi(`אין סמארטפון? מצטרפים בשיחת טלפון. חינם במשחקים של פחות מ-${promo.under} שחקנים, ומעבר לזה ${cur(p.phone.each)} לטלפון. משלמים רק על טלפונים שהצטרפו, ולעולם לא יותר מ-${cur(most)}.`, `No smartphone? Join by phone call. Free for games under ${promo.under} players, then ${cur(p.phone.each)} per phone. You only pay for phones that join, and never more than ${cur(most)}.`, `נישט קיין סמארטפאן? רופט אריין מיטן טעלעפאן. אומזיסט פאר שפילן מיט ווייניגער ווי ${promo.under} שפילער, און דערנאך ${cur(p.phone.each)} פאר א טעלעפאן. מען צאלט נאר פאר טעלעפאנען וואס קומען אריין, און קיינמאל נישט מער ווי ${cur(most)}.`, `Pas de smartphone ? Rejoignez par un appel. Gratuit pour les parties de moins de ${promo.under} joueurs, puis ${cur(p.phone.each)} par téléphone. Vous ne payez que les téléphones qui rejoignent, jamais plus de ${cur(most)}.`)
        : bi(`אין סמארטפון? מצטרפים בשיחת טלפון ב-${cur(p.phone.each)} לטלפון. משלמים רק על טלפונים שהצטרפו, ולעולם לא יותר מ-${cur(most)}.`, `No smartphone? Join by phone call for ${cur(p.phone.each)} per phone. You only pay for phones that join, and never more than ${cur(most)}.`, `נישט קיין סמארטפאן? רופט אריין מיטן טעלעפאן פאר ${cur(p.phone.each)} א טעלעפאן. מען צאלט נאר פאר טעלעפאנען וואס קומען אריין, און קיינמאל נישט מער ווי ${cur(most)}.`, `Pas de smartphone ? Rejoignez par un appel pour ${cur(p.phone.each)} par téléphone. Vous ne payez que les téléphones qui rejoignent, jamais plus de ${cur(most)}.`)}</p>
      <p class="hint">${bi(`המחיר המינימלי למשחק בתשלום הוא ${cur(p.phone.min)}.`, `A paid game costs at least ${cur(p.phone.min)}.`, `א באצאלטע שפיל קאסט ווייניגסטנס ${cur(p.phone.min)}.`, `Une partie payante coûte au moins ${cur(p.phone.min)}.`)}</p></section>
    <div class="games plans">
      <section class="card game"><h2>${bi('חינם', 'Free')}</h2>
        <div class="meta">${bi(`עד ${web} שחקנים מהסמארטפון או מהדפדפן · אפשר גם כאורח`, `Up to ${web} players on smartphones or in a browser · guests too`, `ביז ${web} שפילער אויפן סמארטפאן אדער אין בראוזער · אויך אלס גאסט`, `Jusqu’à ${web} joueurs sur smartphone ou navigateur · invités aussi`)}</div>
        ${promo ? `<div class="meta">${bi(`שיחות טלפון חינם במשחקים של פחות מ-${promo.under} שחקנים, עם חשבון חינם, עד ${num(promo.dayMinutes)} דקות ביום. מבצע השקה עד ${promoEndHe}, כל עוד נשארו דקות חינם באותו חודש.`, `Free phone calls in games under ${promo.under} players, with a free account, up to ${num(promo.dayMinutes)} minutes a day. Launch offer until ${promoEnd}, while the month's free minutes last.`, `אומזיסטע טעלעפאן־רופן אין שפילן מיט ווייניגער ווי ${promo.under} שפילער, מיט א פרייען חשבון, ביז ${num(promo.dayMinutes)} מינוט א טאג. אריינפיר־אנבאט ביז ${promoEndHe}, ווי לאנג עס זענען דא פרייע מינוטן אין יענעם חודש.`, `Appels gratuits dans les parties de moins de ${promo.under} joueurs, avec un compte gratuit, jusqu’à ${num(promo.dayMinutes)} minutes par jour. Offre de lancement jusqu’au ${promoEndFr}, dans la limite des minutes gratuites du mois.`)}</div>` : ''}
        <div class="actions"><a class="btn alt" href="/" data-track="start_game" data-track-label="plans-free">${bi('להתחיל', 'Start')}</a></div></section>
      <section class="card game per-phone"><h2>${bi('תשלום לפי טלפון', 'Pay per phone')}</h2>
        ${phonesPicker(p)}
        <ol class="steps"><li>${bi('בוחרים בדף "המשחקים שלי" כמה טלפונים יתקשרו.', 'On "My games", choose how many phones will call in.')}</li>
        <li>${bi('הסכום הגבוה ביותר נתפס בכרטיס, אבל עוד לא מחויב.', 'The most you could pay is held on your card, not charged.')}</li>
        <li>${bi('אחרי המשחק מחויבים רק על הטלפונים שהצטרפו. השאר משתחרר.', 'After the game you pay only for the phones that joined. The rest is released.')}</li></ol>
        <p class="hint">${bi(`כל טלפון שבחרתם מוסיף ${num(p.phone.minutes)} דקות שיחה, משותפות לכל המתקשרים. נגמרו? ${num(p.extra.minutes)} דקות נוספות ב-${cur(p.extra.price)}.`, `Each phone you choose adds ${num(p.phone.minutes)} call minutes, shared by all callers. Ran out? ${num(p.extra.minutes)} more minutes for ${cur(p.extra.price)}.`, `יעדער טעלעפאן וואס איר קלייבט גיט צו ${num(p.phone.minutes)} מינוט, צוזאמען פאר אלע רופער. אויסגעגאנגען? ${num(p.extra.minutes)} נאך מינוטן פאר ${cur(p.extra.price)}.`, `Chaque téléphone choisi ajoute ${num(p.phone.minutes)} minutes d’appel, partagées entre tous. Plus de minutes ? ${num(p.extra.minutes)} minutes de plus pour ${cur(p.extra.price)}.`)}</p>
        <div class="actions">${m.user ? `<a class="btn" href="/games" data-track="buy" data-track-label="phones">${bi('המשחקים שלי', 'My games')}</a>` : `<a class="btn" href="/login?mode=signup&next=/games" data-track="buy" data-track-label="phones-signup">${bi('פתיחת חשבון', 'Create an account')}</a>`}</div></section>
      <section class="card game"><h2>${bi('מנוי', 'Membership')}</h2><p class="price">${cur(p.member.price)}</p>
        <div class="meta">${bi(`למי שמנחה הרבה: ${p.member.days} ימים, ${num(p.member.minutes)} דקות טלפון ועד ${p.member.players} מתקשרים בכל משחק. תשלום חד-פעמי, בלי חידוש אוטומטי.`, `For hosts who play often: ${p.member.days} days, ${num(p.member.minutes)} phone minutes and up to ${p.member.players} callers in every game. One payment, no automatic renewal.`, `פאר די וואס פירן אסאך שפילן: ${p.member.days} טעג, ${num(p.member.minutes)} טעלעפאן־מינוטן און ביז ${p.member.players} רופער אין יעדע שפיל. איין צאלונג, עס באנייט זיך נישט אליין.`, `Pour ceux qui animent souvent : ${p.member.days} jours, ${num(p.member.minutes)} minutes de téléphone et jusqu’à ${p.member.players} appelants par partie. Un seul paiement, sans renouvellement automatique.`)}</div>
        <div class="actions">${m.user ? `<button class="btn" type="button" data-buy="member" data-track="buy" data-track-label="member">${bi(m.user.member ? 'הארכת המנוי' : 'הצטרפות', m.user.member ? 'Extend' : 'Join')}</button>` : `<a class="btn" href="/login?mode=signup&next=/plans" data-track="buy" data-track-label="member-signup">${bi('פתיחת חשבון', 'Create an account')}</a>`}</div></section>
    </div>${window.Site.agree('pay')}</main>`;
  window.Site.bindPhones(page, () => p);
  page.addEventListener('click', async event => {
    const pick = event.target.closest('[data-currency]');
    if (pick) { window.Site.setCurrency(pick.dataset.currency); location.reload(); return; }
    if (!event.target.closest('[data-buy]')) return;
    try { await window.Site.buy({ kind: 'member', currency: p.currency }); }
    catch (error) { document.getElementById('msg').innerHTML = `<div class="card msg err">${esc(error.message)}</div>`; scrollTo(0, 0); }
  });
})();
