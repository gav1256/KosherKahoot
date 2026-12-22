'use strict';
// Send questions for one game: as many as you like in one go. The host approves
// or rejects each question on its own on the admin page. One box per game language;
// 1 to 4 answers; blank answers and blank question boxes are skipped.
(async () => {
  const { esc, bi, pair, plain, tx, api, top, navLink } = window.Site;
  const page = document.getElementById('page');
  const slug = /^\/g\/([a-z0-9-]+)/.exec(location.pathname)?.[1];
  let game = null;
  try { game = (await api(`/api/games/${slug}`)).game; } catch { /* shown below */ }
  if (!game) { page.innerHTML = `${top(navLink('/', 'כל המשחקים', 'All games'))}<main><div class="card msg err">${bi('המשחק לא נמצא', 'Game not found')}</div></main>`; return; }
  const gameName = [game.titleHe, game.title].filter(Boolean);
  const MAX_ANSWERS = 4;
  const { L } = window.Site;
  // One box per language of the game (chosen by the host): the main one, then the second if any.
  const langs = Array.isArray(game.languages) && game.languages.length ? game.languages : ['he', 'en'];
  const dirOf = l => ['he', 'yi'].includes(l) ? 'rtl' : 'ltr';
  const optional = { he: ' (לא חובה)', en: ' (optional)', yi: ' (נישט מוז)', fr: ' (facultatif)' };
  const later = (l, i) => i > 0 ? optional[l] : '';
  const questionHint = { he: 'כתבו את השאלה כאן', en: 'Write the question here', yi: 'שרייבט די פראגע דא', fr: 'Écrivez la question ici' };
  const answerHint = { he: n => `תשובה ${n}`, en: n => `Answer ${n}`, yi: n => `ענטפער ${n}`, fr: n => `Réponse ${n}` };
  const TEXT = { en: 'text', he: 'textHe', yi: 'textYi', fr: 'textFr' }, ANSWERS = { en: 'answers', he: 'answersHe', yi: 'answersYi', fr: 'answersFr' };
  let nextKey = 0;

  const answerRow = (k, i) => `<div class="sa">
    <label class="ok-pick" title="${esc(plain('התשובה הנכונה', 'Correct answer'))}"><input type="checkbox" name="correct-${k}" value="${i}"><span>✓</span></label>
    ${langs.map((l, n) => `<input lang="${l}" dir="${dirOf(l)}" data-f="a-${l}" maxlength="300" placeholder="${esc(answerHint[l](i + 1) + later(l, n))}">`).join('')}
    <button type="button" class="sa-x" title="${esc(plain('הסרת התשובה', 'Remove answer'))}" aria-label="${esc(tx('הסרת התשובה', 'Remove answer'))}">✕</button>
  </div>`;
  const questionBlock = () => {
    const k = nextKey++;
    return `<section class="card sq" data-k="${k}">
      <div class="sq-head"><span class="sq-num"></span>
        <button type="button" class="sq-remove" title="${esc(plain('הסרה', 'Remove'))}">${pair('הסרה', 'Remove')}</button></div>
      <div class="sq-text">
        ${langs.map((l, n) => `<textarea lang="${l}" dir="${dirOf(l)}" data-f="q-${l}" maxlength="2000" rows="2" placeholder="${esc(questionHint[l] + later(l, n))}"></textarea>`).join('')}
      </div>
      <div class="sq-label">${bi('תשובות · סמנו ✓ ליד כל תשובה נכונה', 'Answers · tap ✓ next to every correct one')}</div>
      <div class="sa-list">${[0, 1].map(i => answerRow(k, i)).join('')}</div>
      <div class="sp" data-image="">
        <button type="button" class="btn alt small add-pic">${pair('📷 הוספת תמונה (לא חובה)', 'Add a picture (optional)')}</button>
        <input type="file" class="pic-file" accept="image/jpeg,image/png,image/webp,image/gif" hidden>
        <div class="sp-body" hidden>
          <p class="hint">${bi('על המסך התמונה מתחילה מוגדלת ולאט מתרחקת. לחצו על התמונה כדי לבחור מה רואים קודם.', 'On the board the picture starts zoomed in and slowly zooms out. Tap the picture to choose what shows first.')}</p>
          <div class="sp-frames">
            <figure><figcaption>${bi('לחצו לבחירת נקודה', 'Tap to choose the spot')}</figcaption><div class="sp-frame sp-full"><img alt=""><span class="sp-dot"></span></div></figure>
            <figure><figcaption>${bi('מה רואים בהתחלה', 'What shows first')}</figcaption><div class="sp-frame sp-start"><img alt=""></div></figure>
          </div>
          <div class="sp-zoom"><span class="sp-zoom-label">${bi('כמה מוגדל בהתחלה', 'Starting zoom')}</span><div class="sp-zoom-row"><button type="button" class="zstep" data-step="-0.5" aria-label="Zoom out">−</button><input type="range" min="1" max="10" step="0.5" value="3" data-f="zoom" aria-label="Starting zoom"><button type="button" class="zstep" data-step="0.5" aria-label="Zoom in">+</button><output>3×</output></div></div>
          <button type="button" class="sq-remove pic-remove">${pair('הסרת התמונה', 'Remove picture')}</button>
        </div>
        <div class="sp-status"></div>
      </div>
      <div class="sq-foot">
        <button type="button" class="btn alt small add-answer">${pair('+ תשובה', 'Add answer')}</button>
        <label class="sec">${bi('שניות', 'Seconds')}<select data-f="sec">${[10, 15, 20, 30, 45, 60].map(s => `<option ${s === 20 ? 'selected' : ''}>${s}</option>`).join('')}</select></label>
      </div>
    </section>`;
  };

  function renumber() {
    const blocks = [...document.querySelectorAll('.sq')];
    blocks.forEach((b, i) => {
      b.querySelector('.sq-num').innerHTML = bi(`שאלה ${i + 1}`, `Question ${i + 1}`, `פראגע ${i + 1}`, `Question ${i + 1}`);
      b.querySelector('.sq-remove').hidden = blocks.length === 1;
      const rows = [...b.querySelectorAll('.sa')];
      b.querySelector('.add-answer').hidden = rows.length >= MAX_ANSWERS;
      rows.forEach((row, n) => {
        row.querySelector('.sa-x').hidden = rows.length === 1;
        row.querySelector('input[type=checkbox]').value = n;
        langs.forEach((l, k) => { row.querySelector(`[data-f="a-${l}"]`).placeholder = answerHint[l](n + 1) + later(l, k); });
      });
    });
    const many = blocks.length > 1;
    document.getElementById('send').innerHTML = many ? pair(`שליחת ${blocks.length} השאלות`, `Send ${blocks.length} questions`, `שיקט די ${blocks.length} פראגעס`, `Envoyer les ${blocks.length} questions`) : pair('שליחת השאלה', 'Send question');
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
        <p class="hint">${bi('1 עד 4 תשובות. אפשר להוסיף כמה שאלות שרוצים.', '1 to 4 answers. Add as many questions as you like.')}</p>
      </div>
      <div id="qs"></div>
      <button class="btn alt add-q" type="button" id="add">${pair('+ שאלה נוספת', 'Add another question')}</button>
      <div id="m"></div>
      <button class="btn send" type="submit" id="send">${pair('שליחת השאלה', 'Send question')}</button>
    </form></main>`;
    document.getElementById('f').addEventListener('submit', send);
    document.getElementById('add').addEventListener('click', () => addQuestion(true));
    document.getElementById('qs').addEventListener('click', event => {
      const block = event.target.closest('.sq');
      if (event.target.closest('.pic-remove')) { setPicture(block, ''); return; }
      if (event.target.closest('.add-pic')) { block.querySelector('.pic-file').click(); return; }
      const full = event.target.closest('.sp-full');
      if (full) {
        const box = full.getBoundingClientRect(), sp = block.querySelector('.sp');
        sp.dataset.fx = Math.round(Math.min(100, Math.max(0, (event.clientX - box.left) / box.width * 100)));
        sp.dataset.fy = Math.round(Math.min(100, Math.max(0, (event.clientY - box.top) / box.height * 100)));
        updatePicture(block); return;
      }
      if (event.target.closest('.sa-x')) { event.target.closest('.sa').remove(); renumber(); return; }
      if (event.target.closest('.sq-remove')) { block.remove(); renumber(); return; }
      if (event.target.closest('.add-answer')) {
        const list = block.querySelector('.sa-list'), count = list.querySelectorAll('.sa').length;
        if (count < MAX_ANSWERS) { list.insertAdjacentHTML('beforeend', answerRow(block.dataset.k, count)); list.lastElementChild.querySelector('input[data-f^="a-"]').focus(); }
        renumber();
      }
    });
    document.getElementById('qs').addEventListener('change', event => {
      if (event.target.classList.contains('pic-file') && event.target.files[0]) { uploadPicture(event.target.closest('.sq'), event.target.files[0]); event.target.value = ''; }
    });
    document.getElementById('qs').addEventListener('input', event => {
      if (event.target.dataset.f === 'zoom') updatePicture(event.target.closest('.sq'));
    });
    addQuestion(false);
  }

  // ----- pictures -----
  function setPicture(block, url) {
    const sp = block.querySelector('.sp');
    sp.dataset.image = url; sp.dataset.fx = 50; sp.dataset.fy = 50;
    sp.querySelector('[data-f=zoom]').value = 3;
    sp.querySelector('.sp-body').hidden = !url;
    sp.querySelector('.add-pic').hidden = Boolean(url);
    sp.querySelectorAll('img').forEach(img => { if (url) img.src = url; else img.removeAttribute('src'); });
    updatePicture(block);
  }
  function updatePicture(block) {
    const sp = block.querySelector('.sp'), zoom = Number(sp.querySelector('[data-f=zoom]').value), fx = sp.dataset.fx ?? 50, fy = sp.dataset.fy ?? 50;
    sp.querySelector('output').textContent = `${zoom}×`;
    const start = sp.querySelector('.sp-start img');
    start.style.transformOrigin = `${fx}% ${fy}%`; start.style.transform = `scale(${zoom})`;
    const dot = sp.querySelector('.sp-dot'); dot.style.left = `${fx}%`; dot.style.top = `${fy}%`;
  }
  // Big photos from phones are shrunk before upload (GIFs are sent as they are).
  async function shrink(file) {
    if (file.type === 'image/gif') return file;
    const bitmap = await createImageBitmap(file).catch(() => null);
    if (!bitmap) return file;
    const scale = Math.min(1, 1600 / Math.max(bitmap.width, bitmap.height));
    if (scale === 1 && file.size < 1.5 * 1024 * 1024) return file;
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(bitmap.width * scale); canvas.height = Math.round(bitmap.height * scale);
    const ctx = canvas.getContext('2d'); ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    return await new Promise(resolve => canvas.toBlob(blob => resolve(blob || file), 'image/jpeg', 0.85));
  }
  async function uploadPicture(block, file) {
    const status = block.querySelector('.sp-status');
    if (!['image/jpeg', 'image/png', 'image/webp', 'image/gif'].includes(file.type)) { status.innerHTML = `<div class="msg err">${bi('בחרו תמונה מסוג JPG, PNG, WebP או GIF.', 'Choose a JPG, PNG, WebP or GIF picture.')}</div>`; return; }
    status.innerHTML = `<div class="hint">${bi('מעלה את התמונה…', 'Uploading the picture…')}</div>`;
    try {
      const small = await shrink(file);
      if (small.size > 8 * 1024 * 1024) throw new Error(plain('התמונה גדולה מדי (עד 8MB)', 'The picture is too large (up to 8 MB).'));
      const data = await new Promise((resolve, reject) => { const r = new FileReader(); r.onload = () => resolve(String(r.result).split(',')[1]); r.onerror = () => reject(new Error('Could not read that picture.')); r.readAsDataURL(small); });
      const { url } = await api(`/api/submit/${slug}/image`, { type: small.type || file.type, data });
      status.innerHTML = '';
      setPicture(block, url);
    } catch (error) { status.innerHTML = `<div class="msg err">${esc(error.message)}</div>`; }
  }

  const filled = v => v.trim() !== '';
  function readBlock(block, number) {
    const v = f => block.querySelector(`[data-f="${f}"]`).value;
    const rows = [...block.querySelectorAll('.sa')].map(row => ({
      text: Object.fromEntries(langs.map(l => [l, row.querySelector(`[data-f="a-${l}"]`).value])), correct: row.querySelector('input[type=checkbox]').checked
    }));
    const texts = Object.fromEntries(langs.map(l => [l, v(`q-${l}`)]));
    const anyText = Object.values(texts).some(filled);
    const answers = rows.filter(r => Object.values(r.text).some(filled));
    if (!anyText && !answers.length && !block.querySelector('.sp').dataset.image) return null; // empty box: skip
    const problem = (he, en) => plain(`שאלה ${number}: ${he}`, `Question ${number}: ${en}`, `פראגע ${number}: ${L.text('yi', he, en)}`, `Question ${number} : ${L.text('fr', he, en)}`);
    if (!anyText) throw new Error(problem('כתבו את השאלה', 'write the question.'));
    if (!answers.length) throw new Error(problem('כתבו לפחות תשובה אחת', 'write at least one answer.'));
    // Every ticked answer counts as right; a lone answer is right without a tick.
    let correctIndexes = answers.map((r, i) => r.correct ? i : -1).filter(i => i >= 0);
    if (!correctIndexes.length && answers.length === 1) correctIndexes = [0];
    if (!correctIndexes.length) throw new Error(problem('סמנו ✓ ליד התשובה הנכונה (אפשר יותר מאחת)', 'tap ✓ next to the correct answer (you can tick more than one).'));
    const sp = block.querySelector('.sp'), picture = sp.dataset.image ? { image: sp.dataset.image, zoom: Number(v('zoom')), focusX: Number(sp.dataset.fx ?? 50), focusY: Number(sp.dataset.fy ?? 50) } : {};
    // Hebrew and English are always sent (blank if the game doesn't use them); Yiddish and French only when used.
    const question = { text: texts.en ?? '', textHe: texts.he ?? '', answers: answers.map(r => r.text.en ?? ''), answersHe: answers.map(r => r.text.he ?? '') };
    for (const l of langs.filter(l => l === 'yi' || l === 'fr')) Object.assign(question, { [TEXT[l]]: texts[l], [ANSWERS[l]]: answers.map(r => r.text[l]) });
    return { ...question, correctIndex: correctIndexes[0], correctIndexes, seconds: Number(v('sec')), ...picture };
  }

  async function send(event) {
    event.preventDefault();
    const box = document.getElementById('m'), author = document.getElementById('author').value;
    box.innerHTML = '';
    let questions;
    try {
      questions = [...document.querySelectorAll('.sq')].map((b, i) => readBlock(b, i + 1)).filter(Boolean);
      if (!questions.length) throw new Error(plain('כתבו לפחות שאלה אחת', 'Write at least one question.'));
    } catch (error) { box.innerHTML = `<div class="msg err">${esc(error.message)}</div>`; return; }
    const button = document.getElementById('send'); button.disabled = true;
    try {
      await api(`/api/submit/${slug}`, { author, questions });
      const n = questions.length;
      form(`<div class="card msg ok">${n === 1
        ? bi('תודה! השאלה נשלחה ומחכה לאישור.', 'Thank you! Your question was sent and is waiting for approval.')
        : bi(`תודה! ${n} השאלות נשלחו ומחכות לאישור.`, `Thank you! Your ${n} questions were sent and are waiting for approval.`, `א דאנק! די ${n} פראגעס זענען געשיקט און ווארטן אויף באשטעטיגונג.`, `Merci ! Vos ${n} questions ont été envoyées et attendent d’être validées.`)}</div>`, author);
      window.scrollTo(0, 0);
    } catch (error) {
      box.innerHTML = `<div class="msg err">${esc(error.message)}</div>`;
      button.disabled = false;
    }
  }
  form();
})();
