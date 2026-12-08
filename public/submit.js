'use strict';
// Send questions for one game: as many as you like in one go. The host approves
// or rejects each question on its own on the admin page. Hebrew, English or both;
// 1 to 4 answers; blank answers and blank question boxes are skipped.
(async () => {
  const { esc, bi, api, top, navLink } = window.Site;
  const page = document.getElementById('page');
  const slug = /^\/g\/([a-z0-9-]+)/.exec(location.pathname)?.[1];
  let game = null;
  try { game = (await api('/api/games')).games.find(g => g.slug === slug); } catch { /* shown below */ }
  if (!game) { page.innerHTML = `${top(navLink('/', 'כל המשחקים', 'All games'))}<main><div class="card msg err">${bi('המשחק לא נמצא', 'Game not found')}</div></main>`; return; }
  const gameName = [game.titleHe, game.title].filter(Boolean);
  const MAX_ANSWERS = 4;
  let nextKey = 0;

  const answerRow = (k, i) => `<div class="sa">
    <label class="ok-pick" title="התשובה הנכונה · Correct answer"><input type="radio" name="correct-${k}" value="${i}" ${i === 0 ? 'checked' : ''}><span>✓</span></label>
    <input lang="he" dir="rtl" data-f="ah" maxlength="300" placeholder="תשובה ${i + 1}">
    <input lang="en" dir="ltr" data-f="ae" maxlength="300" placeholder="Answer ${i + 1} (optional)">
  </div>`;
  const questionBlock = () => {
    const k = nextKey++;
    return `<section class="card sq" data-k="${k}">
      <div class="sq-head"><span class="sq-num"></span>
        <button type="button" class="sq-remove" title="הסרה · Remove"><span lang="he">הסרה</span><span lang="en">Remove</span></button></div>
      <div class="sq-text">
        <textarea lang="he" dir="rtl" data-f="qh" maxlength="2000" rows="2" placeholder="כתבו את השאלה כאן"></textarea>
        <textarea lang="en" dir="ltr" data-f="qe" maxlength="2000" rows="2" placeholder="Question in English (optional)"></textarea>
      </div>
      <div class="sq-label">${bi('תשובות · סמנו ✓ ליד הנכונה', 'Answers · tap ✓ next to the correct one')}</div>
      <div class="sa-list">${[0, 1].map(i => answerRow(k, i)).join('')}</div>
      <div class="sq-foot">
        <button type="button" class="btn alt small add-answer"><span lang="he">+ תשובה</span><span class="en" lang="en">Add answer</span></button>
        <label class="sec">${bi('שניות', 'Seconds')}<select data-f="sec">${[10, 15, 20, 30, 45, 60].map(s => `<option ${s === 20 ? 'selected' : ''}>${s}</option>`).join('')}</select></label>
      </div>
    </section>`;
  };

  function renumber() {
    const blocks = [...document.querySelectorAll('.sq')];
    blocks.forEach((b, i) => {
      b.querySelector('.sq-num').innerHTML = bi(`שאלה ${i + 1}`, `Question ${i + 1}`);
      b.querySelector('.sq-remove').hidden = blocks.length === 1;
      b.querySelector('.add-answer').hidden = b.querySelectorAll('.sa').length >= MAX_ANSWERS;
    });
    const many = blocks.length > 1;
    document.getElementById('sendHe').textContent = many ? `שליחת ${blocks.length} השאלות` : 'שליחת השאלה';
    document.getElementById('sendEn').textContent = many ? `Send ${blocks.length} questions` : 'Send question';
  }

  function addQuestion(focus) {
    document.getElementById('qs').insertAdjacentHTML('beforeend', questionBlock());
    renumber();
    if (focus) {
      const block = document.querySelector('.sq:last-child');
      block.scrollIntoView({ behavior: 'smooth', block: 'start' });
      block.querySelector('textarea').focus({ preventScroll: true });
    }
  }

  function form(message = '', author = '') {
    page.innerHTML = `${top(navLink('/', 'כל המשחקים', 'All games'))}<main class="submit-page">
    <h1>${bi('שליחת שאלה / שאלות', 'Send a question / questions')}</h1>
    <p class="sub-game">${esc(gameName.join(' · '))}</p>
    ${message}
    <form id="f" novalidate>
      <div class="card who">
        <label for="author">${bi('השם שלכם (לא חובה)', 'Your name (optional)')}</label>
        <input id="author" maxlength="60" autocomplete="name" value="${esc(author)}">
        <p class="hint">${bi('עברית, אנגלית או שתיהן. 1 עד 4 תשובות. אפשר להוסיף כמה שאלות שרוצים.', 'Hebrew, English or both. 1 to 4 answers. Add as many questions as you like.')}</p>
      </div>
      <div id="qs"></div>
      <button class="btn alt add-q" type="button" id="add"><span lang="he">+ שאלה נוספת</span><span class="en" lang="en">Add another question</span></button>
      <div id="m"></div>
      <button class="btn send" type="submit" id="send"><span lang="he" id="sendHe">שליחת השאלה</span><span class="en" lang="en" id="sendEn">Send question</span></button>
    </form></main>`;
    document.getElementById('f').addEventListener('submit', send);
    document.getElementById('add').addEventListener('click', () => addQuestion(true));
    document.getElementById('qs').addEventListener('click', event => {
      const block = event.target.closest('.sq');
      if (event.target.closest('.sq-remove')) { block.remove(); renumber(); return; }
      if (event.target.closest('.add-answer')) {
        const list = block.querySelector('.sa-list'), count = list.querySelectorAll('.sa').length;
        if (count < MAX_ANSWERS) { list.insertAdjacentHTML('beforeend', answerRow(block.dataset.k, count)); list.lastElementChild.querySelector('input[lang=he]').focus(); }
        renumber();
      }
    });
    addQuestion(false);
  }

  const filled = v => v.trim() !== '';
  function readBlock(block, number) {
    const v = f => block.querySelector(`[data-f="${f}"]`).value;
    const rows = [...block.querySelectorAll('.sa')].map(row => ({
      he: row.querySelector('[data-f=ah]').value, en: row.querySelector('[data-f=ae]').value, correct: row.querySelector('input[type=radio]').checked
    }));
    const text = v('qe'), textHe = v('qh');
    const answers = rows.filter(r => filled(r.he) || filled(r.en));
    if (!filled(text) && !filled(textHe) && !answers.length) return null; // empty box: skip
    const label = `שאלה ${number} · Question ${number}`;
    if (!filled(text) && !filled(textHe)) throw new Error(`${label}: כתבו את השאלה · write the question.`);
    if (!answers.length) throw new Error(`${label}: כתבו לפחות תשובה אחת · write at least one answer.`);
    let correctIndex = answers.findIndex(r => r.correct);
    if (correctIndex < 0 && answers.length === 1) correctIndex = 0;
    if (correctIndex < 0) throw new Error(`${label}: סמנו ✓ ליד התשובה הנכונה · tap ✓ next to the correct answer.`);
    return { text, textHe, answers: answers.map(r => r.en), answersHe: answers.map(r => r.he), correctIndex, seconds: Number(v('sec')) };
  }

  async function send(event) {
    event.preventDefault();
    const box = document.getElementById('m'), author = document.getElementById('author').value;
    box.innerHTML = '';
    let questions;
    try {
      questions = [...document.querySelectorAll('.sq')].map((b, i) => readBlock(b, i + 1)).filter(Boolean);
      if (!questions.length) throw new Error('כתבו לפחות שאלה אחת · Write at least one question.');
    } catch (error) { box.innerHTML = `<div class="msg err">${esc(error.message)}</div>`; return; }
    const button = document.getElementById('send'); button.disabled = true;
    try {
      await api(`/api/submit/${slug}`, { author, questions });
      const n = questions.length;
      form(`<div class="card msg ok">${n === 1
        ? bi('תודה! השאלה נשלחה ומחכה לאישור.', 'Thank you! Your question was sent and is waiting for approval.')
        : bi(`תודה! ${n} השאלות נשלחו ומחכות לאישור.`, `Thank you! Your ${n} questions were sent and are waiting for approval.`)}</div>`, author);
      window.scrollTo(0, 0);
    } catch (error) {
      box.innerHTML = `<div class="msg err">${esc(error.message)}</div>`;
      button.disabled = false;
    }
  }
  form();
})();
