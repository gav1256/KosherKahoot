'use strict';
// Suggestions page: the shared top bar, and the form that sends a note to the site owner's dashboard.
document.getElementById('page').innerHTML = window.Site.top();
const form = document.getElementById('suggest-form'), result = document.getElementById('suggest-result');
form.addEventListener('submit', async (event) => {
  event.preventDefault();
  const data = Object.fromEntries(new FormData(form));
  const button = form.querySelector('button');
  button.disabled = true;
  try {
    const response = await fetch('/api/feedback', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) });
    const body = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(body.error || 'Could not send. Please try again.');
    form.reset();
    result.textContent = 'תודה! ההודעה נשלחה. · Thank you, it was sent.';
  } catch (error) {
    result.textContent = error.message;
  } finally {
    button.disabled = false;
  }
});
