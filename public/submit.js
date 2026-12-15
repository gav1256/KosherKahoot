'use strict';
// Send a question for one game. The host approves it on the admin page.
(async () => {
  const { esc, bi, api, top, navLink } = window.Site;
  const page = document.getElementById('page');
  const slug = /^\/g\/([a-z0-9-]+)/.exec(location.pathname)?.[1];
  let game = null;
  try { game = (await api('/api/games')).games.find(g => g.slug === slug); } catch { /* shown below */ }
  if (!game) { page.innerHTML = `${top(navLink('/', 'כל המשחקים', 'All games'))}<main><div class="card msg err">${bi('המשחק לא נמצא', 'Game not found')}</div></main>`; return; }
  const answerRow = i => `<div class="answer">
    <label class="pick"><input type="radio" name="correct" value="${i}" ${i === 0 ? 'checked' : ''}><span class="num">${i + 1}</span><span>נכון<br><span lang="en">correct</span></span></label>
    <input lang="he" dir="rtl" id="ah${i}" maxlength="300" placeholder="תשובה ${i + 1}">
    <input lang="en" dir="ltr" id="ae${i}" maxlength="300" placeholder="Answer ${i + 1}">
  </div>`;
  function form(message = '') {
    page.innerHTML = `${top(navLink('/', 'כל המשחקים', 'All games'))}<main>
    <h1>${bi(`שלחו שאלה · ${game.titleHe || game.title}`, `Send a question · ${game.title || game.titleHe}`)}</h1>
    ${message}
    <form class="card" id="f">
      <label for="author">${bi('השם שלכם (לא חובה)', 'Your name (optional)')}</label>
      <input id="author" maxlength="60" autocomplete="name">
      <label>${bi('השאלה', 'The question')}</label>
      <div class="pair"><textarea lang="he" dir="rtl" id="qh" maxlength="2000" placeholder="השאלה בעברית"></textarea><textarea lang="en" dir="ltr" id="qe" maxlength="2000" placeholder="Question in English"></textarea></div>
      <p class="hint">${bi('אפשר למלא עברית, אנגלית או את שתיהן. בין 1 ל־4 תשובות. סמנו את התשובה הנכונה.', 'Hebrew, English or both. 1 to 4 answers. Mark the correct one.')}</p>
      <label>${bi('תשובות', 'Answers')}</label>
      ${[0, 1, 2, 3].map(answerRow).join('')}
      <label for="sec">${bi('שניות לענות', 'Seconds to answer')}</label>
      <select id="sec">${[10, 15, 20, 30, 45, 60].map(s => `<option ${s === 20 ? 'selected' : ''}>${s}</option>`).join('')}</select>
      <div id="m"></div>
      <div class="actions" style="margin-top:8px"><button class="btn" type="submit" id="send"><span lang="he">שליחה</span><span class="en" lang="en">Send question</span></button></div>
    </form></main>`;
    document.getElementById('f').addEventListener('submit', send);
  }
  async function send(event) {
    event.preventDefault();
    const v = id => document.getElementById(id).value;
    const input = {
      author: v('author'), text: v('qe'), textHe: v('qh'),
      answers: [0, 1, 2, 3].map(i => v(`ae${i}`)), answersHe: [0, 1, 2, 3].map(i => v(`ah${i}`)),
      correctIndex: Number(document.querySelector('input[name=correct]:checked')?.value ?? -1), seconds: Number(v('sec'))
    };
    const button = document.getElementById('send'); button.disabled = true;
    try {
      await api(`/api/submit/${slug}`, input);
      form(`<div class="card msg ok">${bi('תודה! השאלה נשלחה ומחכה לאישור.', 'Thank you! Your question was sent and is waiting for approval.')}</div>`);
      document.getElementById('author').value = input.author;
      window.scrollTo(0, 0);
    } catch (error) {
      document.getElementById('m').innerHTML = `<div class="msg err">${esc(error.message)}</div>`;
      button.disabled = false;
    }
  }
  form();
})();
