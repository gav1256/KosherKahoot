'use strict';
// Suggestions page: the shared top bar, and the form that sends a note to the site owner's dashboard.
(() => {
  const { esc, bi, pair, plain, top } = window.Site;
  document.getElementById('page').innerHTML = top();
  const kinds = [['suggestion', 'הצעה', 'Suggestion'], ['bug', 'תקלה', 'Bug'], ['question', 'שאלה', 'Question'], ['feedback', 'משוב', 'Feedback']];
  document.getElementById('suggest').innerHTML = `<section class="card">
      <h1>${bi('הצעות ומשוב', 'Suggestions')}</h1>
      <p>${bi('רעיון לשיפור, תקלה שמצאתם או שאלה? כתבו לנו כאן.', 'An idea, a bug you found or a question? Write to us here.')}</p>
      <form id="suggest-form">
        <p><label>${bi('סוג', 'Kind')}
          <select name="kind">${kinds.map(([value, he, en]) => `<option value="${value}">${esc(plain(he, en))}</option>`).join('')}</select></label></p>
        <p><label>${bi('ההודעה', 'Message')}
          <textarea name="text" rows="5" maxlength="1000" required style="width:100%"></textarea></label></p>
        <p><label>${bi('שם (לא חובה)', 'Name (optional)')}
          <input name="name" maxlength="60" autocomplete="given-name"></label></p>
        <p class="hint">${bi('אל תכתבו כאן פרטים אישיים כמו טלפון או אימייל.', "Please don't include a phone number or email.")}</p>
        <p><button type="submit" class="btn" data-track="suggest" data-track-label="send">${pair('שליחה', 'Send')}</button></p>
        <p id="suggest-result" role="status"></p>
      </form>
    </section>`;
  const form = document.getElementById('suggest-form'), result = document.getElementById('suggest-result');
  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    const data = Object.fromEntries(new FormData(form));
    const button = form.querySelector('button');
    button.disabled = true;
    try {
      const response = await fetch('/api/feedback', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) });
      const body = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(body.error || plain('לא הצלחנו לשלוח. נסו שוב.', 'Could not send. Please try again.'));
      form.reset();
      result.textContent = plain('תודה! ההודעה נשלחה.', 'Thank you, it was sent.');
    } catch (error) {
      result.textContent = error.message;
    } finally {
      button.disabled = false;
    }
  });
})();
