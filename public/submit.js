'use strict';
// Send questions for one game: as many as you like in one go. The host approves
// or rejects each question on its own on the admin page. Hebrew, English or both;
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
  // Placeholders of the two answer boxes (the game's Hebrew and English text).
  const answerHe = i => L.primary === 'yi' ? `ענטפער ${i + 1}` : `תשובה ${i + 1}`;
  const answerEn = i => L.primary === 'fr' ? `Réponse ${i + 1} (facultatif)` : `Answer ${i + 1} (optional)`;
  let nextKey = 0;

  const answerRow = (k, i) => `<div class="sa">
    <label class="ok-pick" title="${esc(plain('התשובה הנכונה', 'Correct answer'))}"><input type="radio" name="correct-${k}" value="${i}" ${i === 0 ? 'checked' : ''}><span>✓</span></label>
    <input lang="he" dir="rtl" data-f="ah" maxlength="300" placeholder="${esc(answerHe(i))}">
    <input lang="en" dir="ltr" data-f="ae" maxlength="300" placeholder="${esc(answerEn(i))}">
    <button type="button" class="sa-x" title="${esc(plain('הסרת התשובה', 'Remove answer'))}" aria-label="${esc(tx('הסרת התשובה', 'Remove answer'))}">✕</button>
  </div>`;
  const questionBlock = () => {
    const k = nextKey++;
    return `<section class="card sq" data-k="${k}">
      <div class="sq-head"><span class="sq-num"></span>
        <button type="button" class="sq-remove" title="${esc(plain('הסרה', 'Remove'))}">${pair('הסרה', 'Remove')}</button></div>
      <div class="sq-text">
        <textarea lang="he" dir="rtl" data-f="qh" maxlength="2000" rows="2" placeholder="${esc(L.text(L.primary === 'yi' ? 'yi' : 'he', 'כתבו את השאלה כאן', ''))}"></textarea>
        <textarea lang="en" dir="ltr" data-f="qe" maxlength="2000" rows="2" placeholder="${esc(L.text(L.primary === 'fr' ? 'fr' : 'en', '', 'Question in English (optional)', '', 'Question en anglais (facultatif)'))}"></textarea>
      </div>
      <div class="sq-label">${bi('תשובות · סמנו ✓ ליד הנכונה', 'Answers · tap ✓ next to the correct one')}</div>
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
        row.querySelector('input[type=radio]').value = n;
        row.querySelector('[data-f=ah]').placeholder = answerHe(n);
        row.querySelector('[data-f=ae]').placeholder = answerEn(n);
      });
      if (!rows.some(row => row.querySelector('input[type=radio]').checked)) rows[0].querySelector('input[type=radio]').checked = true;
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
        <p class="hint">${bi('עברית, אנגלית או שתיהן. 1 עד 4 תשובות. אפשר להוסיף כמה שאלות שרוצים.', 'Hebrew, English or both. 1 to 4 answers. Add as many questions as you like.')}</p>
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
        if (count < MAX_ANSWERS) { list.insertAdjacentHTML('beforeend', answerRow(block.dataset.k, count)); list.lastElementChild.querySelector('input[lang=he]').focus(); }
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
      he: row.querySelector('[data-f=ah]').value, en: row.querySelector('[data-f=ae]').value, correct: row.querySelector('input[type=radio]').checked
    }));
    const text = v('qe'), textHe = v('qh');
    const answers = rows.filter(r => filled(r.he) || filled(r.en));
    if (!filled(text) && !filled(textHe) && !answers.length && !block.querySelector('.sp').dataset.image) return null; // empty box: skip
    const problem = (he, en) => plain(`שאלה ${number}: ${he}`, `Question ${number}: ${en}`, `פראגע ${number}: ${L.text('yi', he, en)}`, `Question ${number} : ${L.text('fr', he, en)}`);
    if (!filled(text) && !filled(textHe)) throw new Error(problem('כתבו את השאלה', 'write the question.'));
    if (!answers.length) throw new Error(problem('כתבו לפחות תשובה אחת', 'write at least one answer.'));
    let correctIndex = answers.findIndex(r => r.correct);
    if (correctIndex < 0 && answers.length === 1) correctIndex = 0;
    if (correctIndex < 0) throw new Error(problem('סמנו ✓ ליד התשובה הנכונה', 'tap ✓ next to the correct answer.'));
    const sp = block.querySelector('.sp'), picture = sp.dataset.image ? { image: sp.dataset.image, zoom: Number(v('zoom')), focusX: Number(sp.dataset.fx ?? 50), focusY: Number(sp.dataset.fy ?? 50) } : {};
    return { text, textHe, answers: answers.map(r => r.en), answersHe: answers.map(r => r.he), correctIndex, seconds: Number(v('sec')), ...picture };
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
