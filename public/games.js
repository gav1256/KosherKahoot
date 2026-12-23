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
  const planNames = { admin: ['ללא הגבלה', 'Unlimited'], free: ['חינם', 'Free'], promo: ['חינם · מבצע השקה', 'Free · launch offer'], member: ['מנוי', 'Member'], pass: ['כרטיס משחק', 'Game pass'], phones: ['תשלום לפי טלפון', 'Pay per phone'] };
  // The quiz's two languages: the main one, and a second one or none.
  const langOpt = (k, selected) => `<option value="${k}" ${selected ? 'selected' : ''}>${esc(L.NAMES[k][0])}</option>`;
  const secondOpts = (first, current) => `<option value="none" ${current && current !== first && current !== 'none' ? '' : 'selected'}>${esc(tx('בלי', 'None'))}</option>${L.LANGS.filter(k => k !== first).map(k => langOpt(k, k === current)).join('')}`;
  // Deleting the account: closed until opened, and it asks for the password.
  const deleteCard = `<details class="card" id="delete-account"><summary>${bi('מחיקת החשבון', 'Delete account')}</summary><form id="delete-form">
    <p>${bi('החשבון, המשחקים, השאלות והתמונות יימחקו לתמיד, וגם מנוי, כרטיסים ודקות טלפון שנשארו. אם פתוחים טלפונים במשחק, קודם מחויבים הטלפונים שהצטרפו. אי אפשר לבטל את המחיקה. רישומי תשלום נשמרים כנדרש בחוק.', 'Your account, games, questions and pictures are deleted for good, and so are any membership, passes and phone minutes you have left. If a game has phones open, the phones that joined are charged first. This cannot be undone. Payment records are kept as the law requires.')}</p>
    <label for="del-pw">${bi('סיסמה', 'Password')}</label><input id="del-pw" type="password" dir="ltr" autocomplete="current-password" required><div id="del-msg"></div>
    <div class="actions" style="margin-top:12px"><button class="btn bad" type="submit">${pair('מחיקת החשבון לתמיד', 'Delete my account for good')}</button></div></form></details>`;
  let note = '';
  if (params.get('paid') === 'member') note = `<div class="card msg ok">${bi('תודה! המנוי פעיל.', 'Thank you! Your membership is on.')}</div>`;
  else if (params.get('paid') === 'minutes') note = `<div class="card msg ok">${bi('תודה! הדקות נוספו.', 'Thank you! The minutes were added.')}</div>`;
  else if (params.get('paid') === 'phones') note = `<div class="card msg ok">${bi('הטלפונים פתוחים. עוד לא חויבתם.', 'The phones are open. You have not been charged yet.')}</div>`;
  else if (params.get('paid')) note = `<div class="card msg ok">${bi('תודה! הכרטיס למשחק פעיל.', 'Thank you! The game pass is on.')}</div>`;

  let pricing, currency; // the one the prices on the page are in
  // Phones open now: how many joined, what that costs so far, and the button that ends it.
  const holdBox = g => { const h = g.hold, sum = money(h.amount, h.currency);
    return `<p><b>${bi(`${h.phones} מתוך ${h.callers} טלפונים הצטרפו`, `${h.phones} of ${h.callers} phones joined`, `${h.phones} פון ${h.callers} טעלעפאנען זענען אריין`, `${h.phones} téléphones sur ${h.callers} ont rejoint`)}</b></p>
      <p>${h.free && h.phones ? bi('המשחק קטן, אז עד עכשיו זה חינם.', 'It is a small game, so it is free so far.') : h.phones && h.included >= h.phones ? bi('המנוי או הכרטיס מכסה את כולם, אז עד עכשיו אין מה לשלם.', 'Your membership or pass covers them all, so there is nothing to pay so far.') : bi(`לתשלום עד עכשיו: ${sum}`, `To pay so far: ${sum}`, `צו צאלן ביז יעצט: ${sum}`, `À payer pour l’instant : ${sum}`)}</p>
      <p class="hint">${h.settling ? bi('הטלפונים נסגרו והחיוב בדרך.', 'The phones are closed and the charge is on its way.') : bi(`נתפסו ${money(h.held, h.currency)} בכרטיס. החיוב נעשה לבד 12 שעות אחרי השיחה האחרונה, או לכל המאוחר ב-${day(h.until)}.`, `${money(h.held, h.currency)} is held on your card. You are charged automatically 12 hours after the last call, or on ${day(h.until)} at the latest.`, `${money(h.held, h.currency)} ווערט געהאלטן אויפן קארטל. עס ווערט גערעכנט אליין 12 שעה נאכן לעצטן רוף, אדער דעם ${day(h.until)} שפעטסטנס.`, `${money(h.held, h.currency)} sont bloqués sur votre carte. Le débit se fait automatiquement 12 heures après le dernier appel, ou le ${day(h.until)} au plus tard.`)}</p>
      <div class="actions">${button(`data-finish="${esc(g.slug)}"`, ['סיימנו, לסגור ולחייב', 'We are done: close and pay'])}</div>`; };
  async function render() {
    const [data, m, { pricing: fresh, currencies }] = await Promise.all([api('/api/games'), me(), window.Site.pricing()]);
    pricing = fresh; currency = pricing.currency;
    const member = m.user?.member;
    const cards = data.games.map(g => {
      const base = `/g/${g.slug}`, plan = planNames[g.plan] ?? planNames.free;
      const passes = g.owner !== 'guest' && g.owner !== 'admin' && g.plan !== 'admin' && m.user
        ? `<details class="buy" data-slug="${esc(g.slug)}" ${g.hold ? 'open' : ''}><summary>${bi('שיחות טלפון במשחק', 'Phone calls in this game')}</summary>${g.hold ? holdBox(g) : `${window.Site.currencySwitch(currencies, currency)}
          ${pricing.promo && g.under ? `<p>${bi(`עד שיש במשחק ${g.under} שחקנים, השיחות חינם. למשחק גדול יותר בוחרים כמה טלפונים יתקשרו.`, `Calls are free while the game has under ${g.under} players. For a bigger game, choose how many phones will call in.`, `רופן איז אומזיסט ווי לאנג די שפיל האט ווייניגער ווי ${g.under} שפילער. פאר א גרעסערע שפיל, קלייבט וויפיל טעלעפאנען וועלן אריינרופן.`, `Les appels sont gratuits tant que la partie a moins de ${g.under} joueurs. Pour une partie plus grande, choisissez combien de téléphones appelleront.`)}</p>` : ''}
          ${g.included ? `<p>${bi(`כבר כלולים אצלכם ${g.included} מתקשרים. למשחק גדול יותר בוחרים כמה טלפונים יתקשרו בסך הכול, ומשלמים רק על אלה שמעבר ל-${g.included}.`, `You already have ${g.included} callers included. For a bigger game, choose how many phones will call in altogether; you pay only for the ones over ${g.included}.`, `איר האט שוין ${g.included} רופער אריינגערעכנט. פאר א גרעסערע שפיל, קלייבט וויפיל טעלעפאנען וועלן אריינרופן אינגאנצן, און צאלט נאר פאר די איבער ${g.included}.`, `Vous avez déjà ${g.included} appelants inclus. Pour une partie plus grande, choisissez le nombre total de téléphones ; vous ne payez que ceux au-delà de ${g.included}.`)}</p>` : ''}
          ${g.included >= Math.max(...pricing.passes.map(x => x.players)) ? '' : `${window.Site.phonesPicker(pricing, 30, g.included)}
          <p class="hint">${bi(`משלמים רק על טלפונים שהצטרפו: ${money(pricing.phone.each, currency)} לטלפון, לפחות ${money(pricing.phone.min, currency)}. הסכום נתפס עכשיו בכרטיס ומחויב אחרי המשחק. פתוח ל-${pricing.phone.days} ימים, אז כדאי לעשות את זה סמוך למשחק.`, `You only pay for phones that join: ${money(pricing.phone.each, currency)} each, at least ${money(pricing.phone.min, currency)}. The amount is held on your card now and charged after the game. Open for ${pricing.phone.days} days, so do this close to the game.`, `מען צאלט נאר פאר טעלעפאנען וואס קומען אריין: ${money(pricing.phone.each, currency)} יעדער, ווייניגסטנס ${money(pricing.phone.min, currency)}. די סומע ווערט יעצט געהאלטן אויפן קארטל און גערעכנט נאך די שפיל. אפן פאר ${pricing.phone.days} טעג, טוט עס נאנט צו די שפיל.`, `Vous ne payez que les téléphones qui rejoignent : ${money(pricing.phone.each, currency)} chacun, au moins ${money(pricing.phone.min, currency)}. Le montant est bloqué maintenant sur votre carte et débité après la partie. Ouvert ${pricing.phone.days} jours : faites-le peu avant la partie.`)}</p>
          <div class="actions">${button(`data-buy="phones" data-slug="${esc(g.slug)}"${track('buy', 'phones')}`, ['פתיחת הטלפונים', 'Open the phones'])}</div>`}`}
          ${g.phone && g.phoneMinutes !== null && ['phones', 'pass', 'member'].includes(g.plan) ? `<div class="actions">${button(`data-buy="minutes" data-slug="${esc(g.slug)}"${track('buy', 'minutes')}`, [`${num(pricing.extra.minutes)} דקות טלפון נוספות · ${money(pricing.extra.price, currency)}`, `${num(pricing.extra.minutes)} more phone minutes · ${money(pricing.extra.price, currency)}`, `${num(pricing.extra.minutes)} נאך טעלעפאן־מינוטן · ${money(pricing.extra.price, currency)}`, `${num(pricing.extra.minutes)} minutes de téléphone en plus · ${money(pricing.extra.price, currency)}`], 'alt')}</div>` : ''}${window.Site.agree('pay')}</details>` : '';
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
      : bi('חשבון חינם', 'Free account')}<div class="actions">${btn('/plans', ['מחירים', 'Prices'], 'alt')}</div></section>` : '';
    page.innerHTML = `${top()}<main><h1>${bi('המשחקים שלי', 'My games')}</h1>${note}<div id="msg"></div>${status}<div id="confirm-email"></div><div class="games">${cards || `<div class="card">${bi('עדיין אין משחקים', 'No games yet')}</div>`}</div>${make}<div id="two-step"></div></main>`;
    if (m.user?.confirmEmail) window.TwoStep.emailCard(document.getElementById('confirm-email'), m.user.email);
    if (m.user) window.TwoStep.card(document.getElementById('two-step')).catch(() => {});
    if (m.user) document.getElementById('two-step').insertAdjacentHTML('afterend', deleteCard);
  }
  const show = (error) => { document.getElementById('msg').innerHTML = `<div class="card msg err">${esc(error.message)}</div>`; scrollTo(0, 0); };
  page.addEventListener('submit', async event => {
    if (event.target.id === 'delete-form') {
      event.preventDefault();
      const button = event.target.querySelector('[type=submit]'); button.disabled = true;
      try {
        await api('/api/account/delete', { password: document.getElementById('del-pw').value });
        page.innerHTML = `${top()}<main><section class="card msg ok">${bi('החשבון נמחק.', 'Your account was deleted.')}</section><div class="actions">${btn('/', ['לדף הבית', 'Home page'])}</div></main>`; scrollTo(0, 0);
      } catch (error) {
        const known = { 403: ['הסיסמה לא נכונה', 'That password is not right'], 429: ['יותר מדי ניסיונות. חכו קצת ונסו שוב.', 'Too many tries. Wait a while and try again.'] }[error.status];
        document.getElementById('del-msg').innerHTML = `<div class="msg err" role="alert">${known ? bi(...known) : esc(error.message)}</div>`; button.disabled = false;
      }
      return;
    }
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
  window.Site.bindPhones(page, () => pricing);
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
      const finish = event.target.closest('[data-finish]');
      if (finish && confirm(plain('לסגור את הטלפונים ולחייב עכשיו? השיחות שעדיין פתוחות יינתקו.', 'Close the phones and pay now? Calls still on the line will end.'))) {
        finish.disabled = true;
        const r = await api(`/api/games/${finish.dataset.finish}/finish-phones`, {}), sum = money(r.amount, r.currency);
        note = `<div class="card msg ok">${r.amount ? bi(`${r.phones} טלפונים הצטרפו. חויבתם ב-${sum}, והשאר השתחרר.`, `${r.phones} phones joined. You paid ${sum}, and the rest was released.`, `${r.phones} טעלעפאנען זענען אריין. איר האט באצאלט ${sum}, און די רעשט איז פריי.`, `${r.phones} téléphones ont rejoint. Vous avez payé ${sum}, le reste est débloqué.`) : bi('לא חויבתם. הסכום בכרטיס השתחרר.', 'You were not charged. The hold on your card was released.')}</div>`;
        await render(); scrollTo(0, 0);
      }
      if (buy) await window.Site.buy(buy.dataset.buy === 'minutes' ? { kind: 'minutes', slug: buy.dataset.slug, currency } : { kind: 'phones', slug: buy.dataset.slug, phones: Number(buy.closest('details').querySelector('[data-phones]').value), currency });
    } catch (error) { show(error); }
  });
  try { await render(); } catch (error) { page.innerHTML = `${top()}<main><div class="card msg err">${esc(error.message)}</div></main>`; }
})();
