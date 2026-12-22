'use strict';
// Two-step sign-in: the "call and type the code" and backup-code screens shared by the sign-in
// page and My games, and the My games card that turns it on or off.
window.TwoStep = (() => {
  const { esc, bi, pair, api } = window.Site;
  const err = error => {
    const known = { 403: ['הקוד לא נכון', 'That code is not right'], 410: ['עבר יותר מדי זמן. התחילו שוב.', 'This took too long. Start again.'], 429: ['יותר מדי ניסיונות. חכו קצת ונסו שוב.', 'Too many tries. Wait a while and try again.'] }[error.status];
    return `<div class="msg err" role="alert">${known ? bi(...known) : esc(error.message)}</div>`;
  };
  // One box for the 6-digit code; a backup code has letters, so it gets the full keyboard.
  const codeBox = backup => backup
    ? `<label for="code">${bi('קוד גיבוי', 'Backup code')}</label><input id="code" class="ts-code" dir="ltr" autocomplete="off" autocapitalize="characters" spellcheck="false" maxlength="20" required autofocus>`
    : `<label for="code">${bi('הקוד (6 ספרות)', 'The code (6 digits)')}</label><input id="code" class="ts-code" dir="ltr" inputmode="numeric" autocomplete="one-time-code" maxlength="7" required autofocus>`;
  const numbers = list => `<div class="ts-numbers">${list.map(n => `<a class="btn alt" dir="ltr" href="tel:${esc(n.number.replace(/[^\d+]/g, ''))}">${esc(n.number)}</a>`).join('')}</div>`;
  const callHelp = list => `<p>${bi('התקשרו לאחד המספרים האלה מהטלפון השמור בחשבון. תשמעו קוד; כתבו אותו כאן.', 'Call one of these numbers from the phone saved in your account. You will hear a code; type it here.')}</p>${numbers(list)}<p class="hint">${bi('המספר שלכם צריך להיות גלוי (לא חסוי). הקוד טוב ל-10 דקות.', 'Your number must not be hidden. The code works for 10 minutes.')}</p>`;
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
  return { err, codeBox, callHelp, codes, card };
})();
