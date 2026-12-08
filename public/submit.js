'use strict';
// Send questions for one game: as many as you like in one go. The host approves
// or rejects each question on its own on the admin page.
(async () => {
  const { esc, bi, api, top, navLink } = window.Site;
  const page = document.getElementById('page');
  const slug = /^\/g\/([a-z0-9-]+)/.exec(location.pathname)?.[1];
  let game = null;
  try { game = (await api('/api/games')).games.find(g => g.slug === slug); } catch { /* shown below */ }
  if (!game) { page.innerHTML = `${top(navLink('/', 'כל המשחקים', 'All games'))}<main><div class="card msg err">${bi('המשחק לא נמצא', 'Game not found')}</div></main>`; return; }

  let nextKey = 0;
  const answerRow = (k, i) => `<div class="answer">
    <label class="pick"><input type="radio" name="correct-${k}" value="${i}" ${i === 0 ? 'checked' : ''}><span class="num">${i + 1}</span><span>נכון<br><span lang="en">correct</span></span></label>
    <input lang="he" dir="rtl" data-f="ah${i}" maxlength="300" placeholder="תשובה ${i + 1}">
    <input lang="en" dir="ltr" data-f="ae${i}" maxlength="300" placeholder="Answer ${i + 1}">
  </div>`;
  const questionBlock = () => {
    const k = nextKey++;
    return `<div class="card qblock" data-k="${k}">
      <div class="row" style="justify-content:space-between;align-items:center;gap:8px">
        <h2 class="qnum" style="margin:0"></h2>
        <button type="button" class="btn bad small remove"><span lang="he">הסרה</span><span class="en" lang="en">Remove</span></button>
      </div>
      <label>${bi('השאלה', 'The question')}</label>
      <div class="pair"><textarea lang="he" dir="rtl" data-f="qh" maxlength="2000" placeholder="השאלה בעברית"></textarea><textarea lang="en" dir="ltr" data-f="qe" maxlength="2000" placeholder="Question in English"></textarea></div>
      <label>${bi('תשובות', 'Answers')}</label>
      ${[0, 1, 2, 3].map(i => answerRow(k, i)).join('')}
      <label>${bi('שניות לענות', 'Seconds to answer')}</label>
      <select data-f="sec">${[10, 15, 20, 30, 45, 60].map(s => `<option ${s === 20 ? 'selected' : ''}>${s}</option>`).join('')}</select>
    </div>`;
  };

  function renumber() {
    const blocks = [...document.querySelectorAll('.qblock')];
    blocks.forEach((b, i) => {
      b.querySelector('.qnum').innerHTML = bi(`שאלה ${i + 1}`, `Question ${i + 1}`);
      b.querySelector('.remove').hidden = blocks.length === 1;
    });
    document.getElementById('sendLabelHe').textContent = blocks.length === 1 ? 'שליחה' : `שליחת ${blocks.length} השאלות`;
    document.getElementById('sendLabelEn').textContent = blocks.length === 1 ? 'Send question' : `Send ${blocks.length} questions`;
  }

  function addQuestion(focus) {
    document.getElementById('qs').insertAdjacentHTML('beforeend', questionBlock());
    renumber();
    if (focus) {
      const block = document.querySelector('.qblock:last-child');
      block.scrollIntoView({ behavior: 'smooth', block: 'start' });
      block.querySelector('textarea').focus({ preventScroll: true });
    }
  }

  function form(message = '', author = '') {
    page.innerHTML = `${top(navLink('/', 'כל המשחקים', 'All games'))}<main>
    <h1>${bi(`שלחו שאלות · ${game.titleHe || game.title}`, `Send questions · ${game.title || game.titleHe}`)}</h1>
    ${message}
    <form id="f">
      <div class="card">
        <label for="author">${bi('השם שלכם (לא חובה)', 'Your name (optional)')}</label>
        <input id="author" maxlength="60" autocomplete="name" value="${esc(author)}">
        <p class="hint">${bi('אפשר לשלוח כמה שאלות שרוצים. בכל שאלה: עברית, אנגלית או שתיהן, בין 1 ל־4 תשובות, וסמנו את התשובה הנכונה.', 'Send as many questions as you like. For each: Hebrew, English or both, 1 to 4 answers, and mark the correct one.')}</p>
      </div>
      <div id="qs"></div>
      <div class="actions" style="margin:8px 0">
        <button class="btn alt" type="button" id="add"><span lang="he">+ הוספת שאלה</span><span class="en" lang="en">+ Add another question</span></button>
      </div>
      <div id="m"></div>
      <div class="actions"><button class="btn" type="submit" id="send"><span lang="he" id="sendLabelHe">שליחה</span><span class="en" lang="en" id="sendLabelEn">Send question</span></button></div>
    </form></main>`;
    document.getElementById('f').addEventListener('submit', send);
    document.getElementById('add').addEventListener('click', () => addQuestion(true));
    document.getElementById('qs').addEventListener('click', event => {
      const remove = event.target.closest('.remove');
      if (!remove) return;
      remove.closest('.qblock').remove();
      renumber();
    });
    addQuestion(false);
  }

  function readBlock(block) {
    const v = f => block.querySelector(`[data-f="${f}"]`).value;
    return {
      text: v('qe'), textHe: v('qh'),
      answers: [0, 1, 2, 3].map(i => v(`ae${i}`)), answersHe: [0, 1, 2, 3].map(i => v(`ah${i}`)),
      correctIndex: Number(block.querySelector('input[type=radio]:checked')?.value ?? -1), seconds: Number(v('sec'))
    };
  }

  async function send(event) {
    event.preventDefault();
    const author = document.getElementById('author').value;
    // Question boxes left completely empty are skipped.
    const questions = [...document.querySelectorAll('.qblock')].map(readBlock)
      .filter(q => [q.text, q.textHe, ...q.answers, ...q.answersHe].some(t => t.trim()));
    if (!questions.length) { document.getElementById('m').innerHTML = `<div class="msg err">${bi('כתבו לפחות שאלה אחת.', 'Write at least one question.')}</div>`; return; }
    const button = document.getElementById('send'); button.disabled = true;
    try {
      await api(`/api/submit/${slug}`, { author, questions });
      const n = questions.length;
      form(`<div class="card msg ok">${n === 1
        ? bi('תודה! השאלה נשלחה ומחכה לאישור.', 'Thank you! Your question was sent and is waiting for approval.')
        : bi(`תודה! ${n} השאלות נשלחו ומחכות לאישור.`, `Thank you! Your ${n} questions were sent and are waiting for approval.`)}</div>`, author);
      window.scrollTo(0, 0);
    } catch (error) {
      document.getElementById('m').innerHTML = `<div class="msg err">${esc(error.message)}</div>`;
      button.disabled = false;
    }
  }
  form();
})();
