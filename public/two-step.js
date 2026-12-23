'use strict';
// Codes: the "call and type the code", backup-code and emailed-code screens shared by the sign-in page and
// My games, and the My games cards that turn two-step sign-in on or off and confirm the email address.
window.TwoStep = (() => {
  const { esc, bi, pair, api } = window.Site;
  const err = error => {
    const known = { 403: ['הקוד לא נכון', 'That code is not right'], 410: ['עבר יותר מדי זמן. התחילו שוב.', 'This took too long. Start again.'], 422: ['לא הצלחנו לשלוח אימייל לכתובת הזאת. בדקו אותה ונסו שוב.', 'We could not send an email to this address. Check it and try again.'], 429: ['יותר מדי ניסיונות. חכו קצת ונסו שוב.', 'Too many tries. Wait a while and try again.'], 503: ['לא הצלחנו לשלוח את האימייל עכשיו. נסו שוב מאוחר יותר.', 'We could not send the email right now. Try again later.'] }[error.status];
    return `<div class="msg err" role="alert">${known ? bi(...known) : esc(error.message)}</div>`;
  };
  // One box for the 6-digit code; a backup code has letters, so it gets the full keyboard.
  const codeBox = backup => backup
    ? `<label for="code">${bi('קוד גיבוי', 'Backup code')}</label><input id="code" class="ts-code" dir="ltr" autocomplete="off" autocapitalize="characters" spellcheck="false" maxlength="20" required autofocus>`
    : `<label for="code">${bi('הקוד (6 ספרות)', 'The code (6 digits)')}</label><input id="code" class="ts-code" dir="ltr" inputmode="numeric" autocomplete="one-time-code" maxlength="7" required autofocus>`;
  const numbers = list => `<div class="ts-numbers">${list.map(n => `<a class="btn alt" dir="ltr" href="tel:${esc(n.number.replace(/[^\d+]/g, ''))}">${esc(n.number)}</a>`).join('')}</div>`;
  const callHelp = list => `<p>${bi('התקשרו לאחד המספרים האלה מהטלפון השמור בחשבון. תשמעו קוד; כתבו אותו כאן.', 'Call one of these numbers from the phone saved in your account. You will hear a code; type it here.')}</p>${numbers(list)}<p class="hint">${bi('המספר שלכם צריך להיות גלוי (לא חסוי). הקוד טוב ל-10 דקות.', 'Your number must not be hidden. The code works for 10 minutes.')}</p>`;
  // The code sent by email. `email` is where it went; the button sends the same code again.
  const emailHelp = email => `<p>${bi('שלחנו קוד לאימייל הזה. כתבו אותו כאן.', 'We sent a code to this email address. Type it here.')}</p><p><b class="ts-email" dir="ltr">${esc(email)}</b></p><p class="hint">${bi('לא הגיע? בדקו גם בתיקיית הספאם. הקוד טוב ל-30 דקות.', 'Nothing there? Check the spam folder too. The code works for 30 minutes.')}</p>`;
  const resendButton = `<button class="btn alt" type="button" data-ts-resend>${pair('שליחה שוב', 'Send it again')}</button>`;
  async function resend(button, check, box) {
    button.disabled = true;
    try { await api('/api/account/email/resend', { check }); box.innerHTML = `<div class="msg ok" role="status">${bi('שלחנו שוב.', 'Sent again.')}</div>`; }
    catch (error) { box.innerHTML = err(error); }
    button.disabled = false;
  }
  const codes = list => `<h2>${bi('קודי גיבוי', 'Backup codes')}</h2><p>${bi('שמרו אותם במקום בטוח. כל קוד עובד פעם אחת, אם הטלפון לא אצלכם. הם לא יוצגו שוב.', 'Keep these somewhere safe. Each works once, if you do not have your phone. They will not be shown again.')}</p>
    <ul class="ts-codes" dir="ltr">${list.map(c => `<li>${esc(c)}</li>`).join('')}</ul>
    <div class="actions"><button class="btn ok" type="button" data-ts-download="${esc(list.join('\n'))}">${pair('הורדה כקובץ', 'Download')}</button><button class="btn alt" type="button" data-ts-copy="${esc(list.join('\n'))}">${pair('העתקה', 'Copy')}</button><button class="btn" type="button" data-ts-done>${pair('שמרתי אותם', 'I saved them')}</button></div>`;
  document.addEventListener('click', async event => {
    const d = event.target.closest('[data-ts-download]');
    if (d) {
      // A plain text file, made in the browser. \r\n and the BOM keep it readable in Windows Notepad.
      const text = ['KavPop! backup codes', 'https://kavpop.com', new Date().toLocaleDateString('en-CA'), '', ...d.dataset.tsDownload.split('\n'), '', ...window.Site.L.lines('כל קוד עובד פעם אחת. קודים חדשים מבטלים את אלה.', 'Each code works once. Making new codes cancels these.').map(x => x.text), ''].join('\r\n');
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob(['\ufeff', text], { type: 'text/plain;charset=utf-8' }));
      a.download = 'kavpop-backup-codes.txt';
      document.body.append(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 10000);
      return;
    }
    const b = event.target.closest('[data-ts-copy]'); if (!b) return;
    try { await navigator.clipboard.writeText(b.dataset.tsCopy); b.innerHTML = pair('הועתק', 'Copied'); } catch { /* select by hand */ }
  });

  const COUNTRIES = [['972', 'ישראל', 'Israel'], ['1', 'ארה״ב / קנדה', 'US / Canada'], ['44', 'בריטניה', 'UK'], ['33', 'צרפת', 'France'], ['', 'אחר (מתחילים ב-+)', 'Other (start with +)']];
  // The card on My games. `box` is an empty element; it redraws itself.
  async function card(box) {
    let status = await api('/api/account/two-step'), view = 'home', check = null, note = '';
    if (!status.available && !status.on) return;
    const password = `<label for="ts-pw">${bi('סיסמה', 'Password')}</label><input id="ts-pw" type="password" dir="ltr" autocomplete="current-password" required>`;
    const cancel = `<button class="btn alt" type="button" data-ts="home">${pair('ביטול', 'Cancel')}</button>`;
    function draw() {
      const title = `<h2>${bi('כניסה בשני שלבים', 'Two-step sign-in')}</h2>`;
      const body = view === 'codes' ? codes(check.codes)
        : view === 'on' ? `<form>${title}<label for="ts-dial">${bi('מדינה', 'Country')}</label><select id="ts-dial">${COUNTRIES.map(([d, he, en]) => `<option value="${d}">${esc(window.Site.tx(he, en))}${d ? ` \u2066+${d}\u2069` : ''}</option>`).join('')}</select>
            <label for="ts-phone">${bi('הטלפון שממנו תתקשרו', 'The phone you will call from')}</label><input id="ts-phone" type="tel" dir="ltr" autocomplete="tel" maxlength="24" required>${password}${note}
            <div class="actions"><button class="btn" type="submit">${pair('המשך', 'Continue')}</button>${cancel}</div></form>`
        : view === 'call' ? `<form>${title}<p><b dir="ltr">${esc(check.phone)}</b></p>${callHelp(check.numbers)}${codeBox(false)}${note}<div class="actions"><button class="btn" type="submit">${pair('הפעלה', 'Turn on')}</button>${cancel}</div></form>`
        : view === 'off' ? `<form>${title}${password}${note}<div class="actions"><button class="btn bad" type="submit">${pair('כיבוי', 'Turn off')}</button>${cancel}</div></form>`
        : status.on ? `${title}<p>${bi('פועלת. נכנסים עם סיסמה ושיחה מהטלפון השמור.', 'On. You sign in with your password and a call from your saved phone.')} <span dir="ltr">•••${esc(status.phoneEnd)}</span></p><p class="hint">${bi('קודי גיבוי שנשארו', 'Backup codes left')}<b>${status.codesLeft}</b></p><div class="actions">${status.available ? `<button class="btn alt" type="button" data-ts="on">${pair('טלפון או קודים חדשים', 'New phone or codes')}</button>` : ''}<button class="btn alt" type="button" data-ts="off">${pair('כיבוי', 'Turn off')}</button></div>`
        : `${title}<p>${bi('לא חובה. אחרי הסיסמה מתקשרים מהטלפון שלכם, שומעים קוד וכותבים אותו באתר.', 'Optional. After your password you call from your own phone, hear a code and type it on the site.')}</p><div class="actions"><button class="btn alt" type="button" data-ts="on">${pair('הפעלה', 'Turn on')}</button></div>`;
      box.innerHTML = `<section class="card two-step">${body}</section>`;
      box.querySelector('form input, form select')?.focus();
    }
    box.addEventListener('click', async event => {
      const b = event.target.closest('[data-ts],[data-ts-done]'); if (!b) return;
      note = ''; check = null; view = b.dataset.ts ?? 'home';
      draw();
    });
    box.addEventListener('submit', async event => {
      event.preventDefault();
      const v = id => box.querySelector(`#${id}`)?.value ?? '', button = event.target.querySelector('[type=submit]');
      button.disabled = true;
      try {
        if (view === 'on') { check = await api('/api/account/two-step/start', { dial: v('ts-dial'), phone: v('ts-phone'), password: v('ts-pw') }); view = 'call'; }
        else if (view === 'call') { check = await api('/api/account/two-step/confirm', { check: check.id, code: v('code') }); view = 'codes'; status = await api('/api/account/two-step'); }
        else { status = await api('/api/account/two-step/off', { password: v('ts-pw') }); view = 'home'; }
        note = ''; draw();
      } catch (error) {
        const shown = error.status === 403 && view !== 'call' ? `<div class="msg err" role="alert">${bi('הסיסמה לא נכונה', 'That password is not right')}</div>` : err(error);
        // Keep what was typed; only the message changes.
        event.target.querySelector('.msg')?.remove();
        event.target.querySelector('.actions').insertAdjacentHTML('beforebegin', shown);
        button.disabled = false;
      }
    });
    draw();
  }
  // The card on My games for an account whose email address was never confirmed.
  function emailCard(box, email) {
    let check = null;
    const title = `<h2>${bi('אישור האימייל', 'Confirm your email')}</h2>`;
    function draw() {
      box.innerHTML = `<section class="card two-step">${check
        ? `<form>${title}${emailHelp(email)}${codeBox(false)}<div data-msg></div><div class="actions"><button class="btn" type="submit">${pair('אישור', 'Confirm')}</button>${resendButton}</div></form>`
        : `${title}<p>${bi('נשלח לכם קוד, כדי לוודא שהאימייל הזה שלכם.', 'We will send you a code, to make sure this email address is yours.')}</p><p><b class="ts-email" dir="ltr">${esc(email)}</b></p><div data-msg></div><div class="actions"><button class="btn" type="button" data-ts-send>${pair('שלחו לי קוד', 'Send me a code')}</button></div>`}</section>`;
      box.querySelector('form input')?.focus();
    }
    const msg = () => box.querySelector('[data-msg]');
    box.addEventListener('click', async event => {
      const send = event.target.closest('[data-ts-send]'), again = event.target.closest('[data-ts-resend]');
      if (again) await resend(again, check, msg());
      if (!send) return;
      send.disabled = true;
      try { ({ check } = await api('/api/account/email/start', { language: window.Site.L.primary })); draw(); }
      catch (error) { msg().innerHTML = err(error); send.disabled = false; }
    });
    box.addEventListener('submit', async event => {
      event.preventDefault();
      const button = event.target.querySelector('[type=submit]'); button.disabled = true;
      try {
        await api('/api/account/email/confirm', { check, code: box.querySelector('#code').value });
        box.innerHTML = `<section class="card msg ok" role="status">${bi('תודה! האימייל אושר.', 'Thank you! Your email is confirmed.')}</section>`;
      } catch (error) {
        // Too late or too many wrong codes: back to the button that sends a new one.
        if (error.status === 410 || error.status === 429) { check = null; draw(); }
        msg().innerHTML = err(error); button.disabled = false;
      }
    });
    draw();
  }
  return { err, codeBox, callHelp, codes, card, emailHelp, resendButton, resend, emailCard };
})();
