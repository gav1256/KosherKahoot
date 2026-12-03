(() => {
  'use strict';
  const SESSION_KEY = 'partyline.web.session';
  const LANGUAGE_KEY = 'partyline.player.language';
  const ui = {
    en: {
      full: 'This room already has 24 players. Ask your host about joining the next game.',
      footer: 'Rosenthal Channukah · A little light. A lot of together.', welcome: 'YOU’RE INVITED', joinTitle: 'Good company.\nGreat questions.', joinIntro: 'Grab a name, join the room, and let’s play.', name: 'Your name', namePlaceholder: 'What should we call you?', code: 'Join code', optional: 'Optional · only if your host shared one', codePlaceholder: 'Enter the room’s code', join: 'Let’s play →', joining: 'Joining the room…', privacy: 'Your name appears on the game screen. Keep this page open to stay in the game.', nameRequired: 'Enter a name to join (up to 40 characters).', connecting: 'Finding your place…', online: 'You’re connected', offline: 'Reconnecting… keep this page open', retry: 'Try again', score: 'POINTS', streak: 'STREAK', waitingTitle: 'You’re in!', waitingIntro: 'Get comfortable. Your host will start the next question.', people: 'players in the room', question: 'QUESTION', seconds: 'sec', choose: 'Tap one answer. The numbers match the phone keys.', locked: 'Answer locked. Let’s see how you did!', sending: 'Locking your answer…', closed: 'Time’s up! Waiting for the reveal.', noAnswer: 'No answer this round', correct: 'You got it!', incorrect: 'Next one’s yours.', resultPending: 'Waiting for the answer reveal.', correctAnswer: 'Correct answer', yourAnswer: 'Your answer', next: 'Stay here. The next question is on its way.', scoresTitle: 'The leaderboard', scoresIntro: 'A little friendly competition.', finished: 'That’s a wrap!', finishedIntro: 'Thanks for being part of the party.', empty: 'Scores will appear here after the first round.', image: 'Current question image', session: 'Your place is saved on this browser. Reopen the join link to reconnect.', expired: 'Your saved place has expired or a new game has started. Enter your name to join again.', forbidden: 'Check the join code with your host, then try again.', noGame: 'The room isn’t ready yet. Ask your host to open a game, then try again.', rate: 'A few too many requests. Wait a moment, then try again.', network: 'Can’t reach the game. Check your connection; we’ll keep trying.', joinFailed: 'Couldn’t join. Check your name and code, then try again.', answerFailed: 'The answer could not be confirmed. Keep this page open while we check your saved answer.', answerClosed: 'This question has closed or changed. Waiting for the latest game state.', answerUncertain: 'Checking your answer… your first choice stays locked.', ready: 'Ready when you are', rank: 'Rank', unavailable: 'The game is updating. Please stay here.', preview: 'Waiting for your host'
    },
    he: {
      full: 'בחדר כבר יש 24 משתתפים. אפשר לברר עם המנחה מתי יתחיל המשחק הבא.',
      footer: 'חנוכה של רוזנטל · מאירים את המשחק ביחד.', welcome: 'מוזמנים לשחק', joinTitle: 'חברה טובה.\nשאלות מעולות.', joinIntro: 'בוחרים שם, מצטרפים לחדר ומתחילים לשחק.', name: 'השם שלך', namePlaceholder: 'איך לקרוא לך?', code: 'קוד הצטרפות', optional: 'לא חובה · רק אם קיבלת קוד מהמנחה', codePlaceholder: 'הקוד של החדר', join: 'מתחילים לשחק ←', joining: 'מצטרפים לחדר…', privacy: 'השם שלך יופיע על מסך המשחק. כדאי להשאיר את העמוד פתוח.', nameRequired: 'יש להזין שם באורך של עד 40 תווים.', connecting: 'מחפשים את המקום שלך…', online: 'מחוברים למשחק', offline: 'מתחברים מחדש… כדאי להשאיר את העמוד פתוח', retry: 'לנסות שוב', score: 'נקודות', streak: 'רצף הצלחות', waitingTitle: 'הצטרפת למשחק!', waitingIntro: 'אפשר להתרווח. המנחה יתחיל את השאלה הבאה.', people: 'משתתפים בחדר', question: 'שאלה', seconds: 'שנ׳', choose: 'בוחרים תשובה אחת. המספרים זהים למקשי הטלפון.', locked: 'התשובה ננעלה. עוד רגע מגלים!', sending: 'נועלים את התשובה…', closed: 'הזמן נגמר! מחכים לחשיפת התשובה.', noAnswer: 'לא נבחרה תשובה בסיבוב הזה', correct: 'תשובה נכונה!', incorrect: 'בשאלה הבאה נצליח.', resultPending: 'מחכים לחשיפת התשובה.', correctAnswer: 'התשובה הנכונה', yourAnswer: 'התשובה שלך', next: 'נשארים כאן. השאלה הבאה כבר בדרך.', scoresTitle: 'טבלת המובילים', scoresIntro: 'קצת תחרות ידידותית.', finished: 'היה כיף ביחד!', finishedIntro: 'תודה שהצטרפת למשחק.', empty: 'הניקוד יופיע כאן אחרי הסיבוב הראשון.', image: 'תמונת השאלה הנוכחית', session: 'המקום שלך נשמר בדפדפן הזה. אפשר לפתוח שוב את קישור ההצטרפות כדי להתחבר מחדש.', expired: 'המקום השמור שלך פג או שהתחיל משחק חדש. יש להזין שם ולהצטרף שוב.', forbidden: 'כדאי לבדוק את קוד ההצטרפות עם המנחה ולנסות שוב.', noGame: 'החדר עדיין לא מוכן. אפשר לבקש מהמנחה לפתוח משחק ולנסות שוב.', rate: 'נשלחו יותר מדי בקשות. כדאי להמתין רגע ולנסות שוב.', network: 'אין חיבור למשחק. כדאי לבדוק את האינטרנט; נמשיך לנסות להתחבר.', joinFailed: 'לא הצלחנו להצטרף. כדאי לבדוק את השם והקוד ולנסות שוב.', answerFailed: 'עדיין לא הצלחנו לאשר את התשובה. כדאי להשאיר את העמוד פתוח בזמן שנבדוק אם נשמרה.', answerClosed: 'השאלה נסגרה או התחלפה. מחכים לעדכון המשחק.', answerUncertain: 'בודקים את התשובה… הבחירה הראשונה נשארת נעולה.', ready: 'מוכנים להתחיל', rank: 'מקום', unavailable: 'המשחק מתעדכן. כדאי להישאר כאן.', preview: 'מחכים למנחה'
    }
  };
  const root = document.getElementById('player');
  const languageButton = document.getElementById('language');
  const characterLabels = {
    en: { self: 'Your game character', player: 'Player character', fast: 'Lightning quick!', happy: 'Nicely done!', sad: 'A fresh start. You’ve got this!' },
    he: { self: 'הדמות שלך במשחק', player: 'דמות המשתתף', fast: 'תשובה במהירות הבזק!', happy: 'כל הכבוד!', sad: 'מתחילים מחדש. בשאלה הבאה נצליח!' }
  };
  const animalText = {
    en: { title: 'Choose your party animal', intro: 'Pick a free animal before the timer ends. It will be yours for this game.', automatic: 'When time runs out, we’ll save you an available animal automatically.', time: 'Time to choose', assigning: 'Saving your animal…', pending: 'Choosing an animal', more: 'Show more animals', available: 'available', choose: 'Choose', taken: 'That animal was just chosen, or your time ended. Pick another available animal if there’s still time.', checking: 'Checking your choice… keep this page open.', retry: 'Your animal hasn’t been saved yet. Pick an available animal to try again.', empty: 'Refreshing the available animals…', questionTime: 'Question time remaining', podium: 'A place on the podium. Brilliant playing!', thanks: 'Thanks for being part of the party!' },
    he: { title: 'בוחרים את חיית המסיבה שלך', intro: 'בוחרים חיה פנויה לפני שהזמן נגמר. היא תלווה אותך במשחק הזה.', automatic: 'כשהזמן ייגמר, נשמור לך חיה פנויה באופן אוטומטי.', time: 'זמן לבחירה', assigning: 'שומרים לך חיה…', pending: 'בוחרים חיה', more: 'להציג חיות נוספות', available: 'פנויות', choose: 'לבחור', taken: 'החיה כבר נבחרה, או שזמן הבחירה נגמר. אם נשאר זמן, אפשר לבחור חיה פנויה אחרת.', checking: 'בודקים את הבחירה… כדאי להשאיר את העמוד פתוח.', retry: 'החיה שלך עדיין לא נשמרה. אפשר לבחור חיה פנויה ולנסות שוב.', empty: 'מרעננים את רשימת החיות הפנויות…', questionTime: 'הזמן שנותר לשאלה', podium: 'מקום על דוכן המנצחים. כל הכבוד!', thanks: 'תודה שהצטרפת לחגיגה!' }
  };
  const festivalText = {
    en: { candles: 'candles lit', title: 'Eight bright answers!', bonus: '+800 Channukah bonus', explain: 'Each correct answer lights a candle. Reach eight in a row for an extra 800 points, once per streak. After a miss, a new run of eight can earn it again.', incorrect: 'Incorrect answer' },
    he: { candles: 'נרות דולקים', title: 'שמונה תשובות מאירות!', bonus: 'בונוס חנוכה: 800+ נקודות', explain: 'כל תשובה נכונה מדליקה נר. שמונה תשובות ברצף מזכות ב־800 נקודות נוספות, פעם אחת בכל רצף. אחרי טעות, אפשר לזכות שוב ברצף חדש של שמונה.', incorrect: 'תשובה שגויה' }
  };
  const characterCache = new Map();
  const storage = {
    get(key) { try { return localStorage.getItem(key); } catch { return null; } },
    set(key, value) { try { localStorage.setItem(key, value); } catch { /* Memory session still works. */ } },
    remove(key) { try { localStorage.removeItem(key); } catch { /* Memory session still works. */ } }
  };
  let language = storage.get(LANGUAGE_KEY) === 'he' ? 'he' : 'en';
  let saved = {};
  try { saved = JSON.parse(storage.get(SESSION_KEY) || '{}') || {}; } catch { /* Ignore corrupt local storage. */ }
  let token = typeof saved.token === 'string' ? saved.token : '';
  let nickname = typeof saved.name === 'string' ? saved.name : '';
  let code = '', state = null, connected = false, joining = false, polling = false;
  let errorKey = '', serverDetail = '', clockOffset = 0, lastSuccess = 0, locked = null, epoch = 0;
  let renderKey = '', answerPending = false;
  let animalClaim = null, animalError = '', animalLimit = 12, animalDeadlinePolled = '';
  const t = key => ui[language][key] || key;
  const number = value => Number.isFinite(Number(value)) ? Number(value).toLocaleString(language === 'he' ? 'he-IL' : 'en-US') : '0';
  const roundKey = value => value?.question ? `${value.gameId}:${value.question.id}:${value.questionIndex}` : '';
  const serverTime = () => Date.now() + clockOffset;
  const remaining = () => Math.max(0, Math.ceil((Number(state?.endsAt) - serverTime()) / 1000)) || 0;
  const revealed = () => ['reveal', 'leaderboard', 'finished'].includes(state?.phase) && Number.isInteger(state?.correctIndex) && state.correctIndex >= 0 && state.correctIndex < 4;
  const validAvatar = value => Number.isInteger(value) && value >= 0 && value < 24 ? value : null;
  const animalPending = value => Boolean(value?.self && (value.self.animalPending || validAvatar(value.self.avatar) === null));
  const animalRemaining = () => Math.max(0, Math.ceil((Number(state?.self.animalChoiceEndsAt) - serverTime()) / 1000)) || 0;
  const a = key => animalText[language][key];
  function availableAnimals() {
    return [...new Set((Array.isArray(state?.animalChoices?.available) ? state.animalChoices.available : []).filter(id => validAvatar(id) !== null))].sort((left, right) => left - right);
  }
  function animalDescription(id, lang = language) {
    const avatar = validAvatar(id);
    if (typeof window.PartyCharacters?.describe === 'function') return window.PartyCharacters.describe(avatar, lang);
    return { id: avatar, code: avatar === null ? null : avatar + 1, species: avatar === null ? null : lang === 'he' ? 'חיה' : 'Animal', label: avatar === null ? animalText[lang].pending : `${lang === 'he' ? 'חיה' : 'Animal'} ${avatar + 1}` };
  }

  function element(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = String(text);
    return node;
  }
  function bilingual(english, hebrew, className = '') {
    const box = element('div', `bilingual ${className}`);
    for (const [lang, direction, text] of [['en', 'ltr', english], ['he', 'rtl', hebrew]]) {
      const span = element('span', '', text || '—');
      span.lang = lang; span.dir = direction; box.append(span);
    }
    return box;
  }
  function button(text, className, action) {
    const node = element('button', className, text); node.type = 'button';
    node.addEventListener('click', action); return node;
  }
  function notice() {
    if (!errorKey) return null;
    const node = element('div', 'notice'); node.setAttribute('role', 'alert');
    node.append(element('p', '', t(errorKey)));
    // Untrusted server text is always a text node, and never contains auth data from this client.
    if (serverDetail && language === 'en') node.append(element('p', '', serverDetail));
    if (token) node.append(button(t('retry'), '', () => poll()));
    return node;
  }
  function persist() { storage.set(SESSION_KEY, JSON.stringify({ token, name: nickname })); }
  function expire() {
    token = ''; state = null; locked = null; epoch++; connected = false; answerPending = false;
    characterCache.clear();
    festivalCache = null;
    animalClaim = null; animalError = ''; animalLimit = 12; animalDeadlinePolled = '';
    storage.remove(SESSION_KEY); errorKey = 'expired'; serverDetail = ''; render(true);
  }
  async function request(path, options = {}, auth = token) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 8000);
    try {
      const response = await fetch(path, { ...options, signal: controller.signal, cache: 'no-store', credentials: 'same-origin', referrerPolicy: 'no-referrer', headers: { Accept: 'application/json', ...(options.body ? { 'Content-Type': 'application/json' } : {}), ...(auth ? { Authorization: `Bearer ${auth}` } : {}) } });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) { const error = new Error(typeof data.error === 'string' ? data.error : ''); error.status = response.status; throw error; }
      return data;
    } finally { clearTimeout(timeout); }
  }
  async function join(event) {
    event.preventDefault(); if (joining) return;
    const nameInput = document.getElementById('player-name');
    const codeInput = document.getElementById('join-code');
    nickname = nameInput.value.trim(); code = codeInput.value.trim();
    if (!nickname || nickname.length > 40) { errorKey = 'nameRequired'; serverDetail = ''; render(true); document.getElementById('player-name')?.focus(); return; }
    joining = true; errorKey = ''; serverDetail = ''; render(true);
    const attempt = ++epoch;
    try {
      const data = await request('/api/web/join', { method: 'POST', body: JSON.stringify({ name: nickname, ...(code ? { joinCode: code } : {}) }) }, '');
      if (attempt !== epoch) return;
      if (typeof data.token !== 'string' || !data.token) throw new Error();
      token = data.token; persist(); code = ''; joining = false; render(true); await poll();
    } catch (error) {
      if (attempt !== epoch) return;
      joining = false; errorKey = !error.status ? 'network' : error.status === 403 ? 'forbidden' : error.status === 409 && /game is full/i.test(error.message) ? 'full' : error.status === 409 || error.status === 404 ? 'noGame' : error.status === 429 ? 'rate' : 'joinFailed';
      serverDetail = error.status && error.status < 500 ? error.message.slice(0, 250) : ''; render(true);
    }
  }
  async function poll() {
    if (!token || polling) return;
    polling = true; const attempt = epoch, auth = token, started = Date.now();
    try {
      const next = await request('/api/web/state', {}, auth);
      if (attempt !== epoch || token !== auth) return;
      if (!next.self || !next.gameId || typeof next.phase !== 'string') throw new Error();
      if (Number.isFinite(Number(next.serverNow))) clockOffset = Number(next.serverNow) - (started + Date.now()) / 2;
      const nextKey = roundKey(next);
      if (state && state.gameId !== next.gameId) { animalClaim = null; animalError = ''; animalLimit = 12; animalDeadlinePolled = ''; characterCache.clear(); festivalCache = null; }
      if (!animalPending(next)) { animalClaim = null; animalError = ''; }
      else if (animalClaim?.status === 'checking' && started >= animalClaim.checkAt) { animalClaim = null; if (animalError === 'checking') animalError = 'retry'; }
      if (locked && locked.key !== nextKey) { locked = null; answerPending = false; }
      state = next; connected = true; lastSuccess = Date.now();
      if (next.self.answered && nextKey && Number.isInteger(next.self.answer)) locked = { key: nextKey, answer: next.self.answer, confirmed: true };
      if (!locked || locked.confirmed || state.phase !== 'question') { errorKey = ''; serverDetail = ''; }
      render();
    } catch (error) {
      if (attempt !== epoch || token !== auth) return;
      if (error.status === 401 || error.status === 410) { expire(); return; }
      connected = false; errorKey = error.status === 429 ? 'rate' : 'network'; serverDetail = ''; render();
    } finally { polling = false; }
  }
  async function answer(index) {
    if (!canAnswer()) return;
    const currentKey = roundKey(state), gameId = state.gameId, questionId = state.question.id;
    const attempt = epoch;
    locked = { key: currentKey, answer: index, confirmed: false }; answerPending = true; errorKey = ''; render(true);
    try {
      await request('/api/web/answer', { method: 'POST', body: JSON.stringify({ answer: index, questionId, gameId }) });
      if (attempt !== epoch || locked?.key !== currentKey) return;
      locked.confirmed = true;
    } catch (error) {
      if (attempt !== epoch || locked?.key !== currentKey) return;
      if (error.status === 401 || error.status === 410) { expire(); return; }
      errorKey = error.status === 409 ? 'answerClosed' : 'answerFailed'; serverDetail = '';
      if (!error.status) connected = false;
    } finally {
      if (attempt === epoch && locked?.key === currentKey) { answerPending = false; render(true); poll(); }
    }
  }
  function canAnswer() {
    return Boolean(token && connected && Date.now() - lastSuccess < 5000 && !animalPending(state) && state?.phase === 'question' && state.question && !state.self.answered && locked?.key !== roundKey(state) && remaining() > 0);
  }
  function canClaimAnimal(id) {
    return Boolean(token && connected && Date.now() - lastSuccess < 5000 && animalPending(state) && !animalClaim && ['lobby', 'question', 'reveal', 'leaderboard'].includes(state.phase) && animalRemaining() > 0 && validAvatar(id) !== null && availableAnimals().includes(id));
  }
  async function claimAnimal(id, expectedGame) {
    if (state?.gameId !== expectedGame || !canClaimAnimal(id)) return;
    const claim = { avatar: id, gameId: state.gameId, status: 'sending', checkAt: 0 };
    const attempt = epoch; animalClaim = claim; animalError = ''; render(true);
    try {
      await request('/api/web/animal', { method: 'POST', body: JSON.stringify({ avatar: id, gameId: claim.gameId }) });
      if (attempt !== epoch || animalClaim !== claim || state?.gameId !== claim.gameId) return;
      claim.status = 'checking'; claim.checkAt = Date.now();
    } catch (error) {
      if (attempt !== epoch || animalClaim !== claim || state?.gameId !== claim.gameId) return;
      if (error.status === 401 || error.status === 410) { expire(); return; }
      if (error.status === 409) { animalClaim = null; animalError = 'taken'; }
      else { claim.status = 'checking'; claim.checkAt = Date.now(); animalError = 'checking'; if (!error.status) connected = false; }
    } finally {
      if (attempt === epoch && state?.gameId === claim.gameId) { render(true); poll(); }
    }
  }
  function joinScreen() {
    const card = element('section', 'card join-card');
    const art = element('div', 'hero-art'); art.setAttribute('aria-hidden', 'true');
    art.append(element('span', 'hero-square', '?'), element('span', 'hero-circle', '!'), element('span', 'hero-star holiday-dreidel', 'נ'));
    card.append(art, element('p', 'eyebrow', t('welcome')), element('h1', '', t('joinTitle')), element('p', 'intro', t('joinIntro')));
    const form = element('form', 'join-form'); form.addEventListener('submit', join);
    const nameField = element('label', 'field', t('name')); nameField.htmlFor = 'player-name';
    const nameInput = element('input'); nameInput.id = 'player-name'; nameInput.name = 'name'; nameInput.type = 'text'; nameInput.maxLength = 40; nameInput.required = true; nameInput.autocomplete = 'nickname'; nameInput.dir = 'auto'; nameInput.placeholder = t('namePlaceholder'); nameInput.value = nickname; nameInput.disabled = joining;
    nameField.append(nameInput);
    const codeField = element('label', 'field', t('code')); codeField.htmlFor = 'join-code';
    codeField.append(element('small', '', t('optional')));
    const codeInput = element('input'); codeInput.id = 'join-code'; codeInput.name = 'joinCode'; codeInput.type = 'text'; codeInput.maxLength = 64; codeInput.autocomplete = 'off'; codeInput.dir = 'ltr'; codeInput.placeholder = t('codePlaceholder'); codeInput.value = code; codeInput.disabled = joining; codeField.append(codeInput);
    const submit = element('button', 'primary', t(joining ? 'joining' : 'join')); submit.type = 'submit'; submit.disabled = joining;
    form.append(nameField, codeField, submit); card.append(form, element('p', 'fine-print', t('privacy'))); root.append(card);
  }
  function connection() {
    const node = element('div', `connection ${connected ? '' : 'offline'}`); node.setAttribute('role', 'status');
    node.append(element('span', 'connection-dot'), element('span', '', t(connected ? 'online' : 'offline'))); return node;
  }
  function scoreStrip() {
    const strip = element('div', 'score-strip');
    const identity = element('div', 'identity-group');
    const copy = element('div', 'identity-copy');
    copy.append(element('bdi', 'identity', state.self.name), element('span', 'assigned-animal', animalPending(state) ? a('pending') : animalDescription(state.self.avatar).label));
    identity.append(character(state.self, 'self-score', 'self-character'), copy);
    strip.append(identity);
    const scores = element('div', 'scores');
    for (const [key, value] of [['score', state.self.score], ['streak', state.self.streak]]) {
      const box = element('div'); box.append(element('strong', '', number(value)), element('span', '', t(key))); scores.append(box);
    }
    strip.append(scores);
    const lights = element('div', 'streak-lights');
    lights.append(menorahIndicator(state.self.streak, 'self-menorah', 'streak-menorah'));
    const caption = element('div', 'streak-light-copy');
    caption.append(element('strong', '', `${number(litCandles(state.self.streak))}/8 ${festivalText[language].candles}`), element('p', '', festivalText[language].explain));
    lights.append(caption); strip.append(lights); return strip;
  }
  let festivalCache = null;
  function litCandles(streak) { return Number.isInteger(streak) ? Math.max(0, Math.min(8, streak)) : 0; }
  function menorahIndicator(streak, slot, className) {
    const candles = litCandles(streak);
    let cached = characterCache.get(slot);
    if (!cached) { cached = { node: element('span'), signature: '' }; characterCache.set(slot, cached); }
    cached.node.className = className;
    cached.node.setAttribute('role', 'img'); cached.node.setAttribute('aria-label', `${number(candles)}/8 ${festivalText[language].candles}`);
    if (cached.signature !== String(candles)) {
      cached.startedAt = Date.now();
      if (typeof window.PartyCharacters?.menorah === 'function') cached.node.innerHTML = window.PartyCharacters.menorah(candles);
      else cached.node.textContent = `${candles}/8`;
      cached.signature = String(candles);
    }
    cached.node.style.setProperty('--character-delay', `${-Math.min(20, (Date.now() - cached.startedAt) / 1000)}s`);
    return cached.node;
  }
  function earnedFestivalBonus(person) {
    if (!revealed() || person?.festivalBonus !== 800 || person?.streak !== 8) return false;
    return person !== state.self || Boolean(state.self.answered && state.self.answer === state.correctIndex);
  }
  function festivalBanner() {
    if (!earnedFestivalBonus(state.self)) return null;
    const key = `${state.gameId}:${state.questionIndex}:${state.self.id}`;
    if (!festivalCache || festivalCache.key !== key) festivalCache = { key, node: element('section', 'festival-banner'), startedAt: Date.now(), language: '' };
    const banner = festivalCache.node; banner.setAttribute('role', 'status');
    banner.style.setProperty('--character-delay', `${-Math.min(20, (Date.now() - festivalCache.startedAt) / 1000)}s`);
    if (festivalCache.language !== language) {
      banner.replaceChildren(menorahIndicator(8, 'festival-menorah', 'festival-menorah'), bilingual(festivalText.en.title, festivalText.he.title, 'festival-title'), bilingual(festivalText.en.bonus, festivalText.he.bonus, 'festival-bonus'));
      festivalCache.language = language;
    }
    return banner;
  }
  function characterMood(person) {
    if (state?.phase === 'finished') return finalWinner(person) ? 'happy' : 'idle';
    return revealed() && ['fast', 'happy', 'sad'].includes(person?.reaction) ? person.reaction : 'idle';
  }
  function finalWinner(person) {
    const avatar = validAvatar(person?.avatar);
    return state?.phase === 'finished' && avatar !== null && (state.leaderboard || []).slice(0, 3).some(row => row.avatar === avatar);
  }
  function reactionCaption(person) {
    if (state?.phase === 'finished') return a(finalWinner(person) ? 'podium' : 'thanks');
    const reaction = characterMood(person);
    return reaction === 'idle' ? '' : characterLabels[language][reaction];
  }
  function character(person, slot, className) {
    const avatar = person?.animalPending ? null : validAvatar(person?.avatar);
    const reaction = characterMood(person);
    const streak = Number.isInteger(person?.streak) ? Math.max(0, Math.min(999, person.streak)) : 0;
    const signature = `${avatar}:${reaction}:${streak}`;
    const eventKey = `${state.gameId}:${state.questionIndex}:${signature}`;
    let cached = characterCache.get(slot);
    if (!cached) { cached = { node: element('span', 'player-character'), signature: '' }; characterCache.set(slot, cached); }
    if (cached.eventKey !== eventKey) { cached.eventKey = eventKey; cached.startedAt = Date.now(); }
    const node = cached.node;
    node.className = `player-character ${className}`;
    node.setAttribute('role', 'img');
    node.setAttribute('aria-label', `${characterLabels[language][slot.startsWith('self-') ? 'self' : 'player']}: ${animalDescription(avatar).label}`);
    // A later locale/reconnect render resumes this finite reaction's elapsed time.
    node.style.setProperty('--character-delay', `${reaction === 'idle' ? 0 : -Math.min(20, (Date.now() - cached.startedAt) / 1000)}s`);
    if (signature !== cached.signature) {
      // Only this trusted local renderer creates markup. Names and quiz text never enter it.
      if (typeof window.PartyCharacters?.html === 'function') node.innerHTML = window.PartyCharacters.html(avatar, reaction, streak);
      else node.textContent = '✳';
      cached.signature = signature;
    }
    return node;
  }
  function animalPicker() {
    const card = element('section', 'card animal-picker');
    card.append(bilingual(animalText.en.title, animalText.he.title, 'animal-picker-title'), element('p', 'intro', a('intro')));
    const timer = element('div', 'animal-timer');
    timer.append(element('span', '', a('time')));
    const seconds = element('strong', '', animalRemaining()); seconds.id = 'animal-seconds'; timer.append(seconds); card.append(timer);
    card.append(element('p', 'animal-help', a('automatic')));
    if (state.phase === 'question') { const roundTimer = element('p', 'animal-question-clock', `${a('questionTime')}: `); const time = element('strong', '', remaining()); time.id = 'animal-question-seconds'; roundTimer.append(time); card.append(roundTimer); }
    const status = element('p', 'animal-status'); status.id = 'animal-status'; status.setAttribute('role', 'status'); card.append(status);
    if (animalError) { const error = element('p', 'notice', a(animalError)); error.setAttribute('role', 'alert'); card.append(error); }
    const available = availableAnimals();
    const grid = element('div', 'animal-grid'); grid.setAttribute('role', 'group'); grid.setAttribute('aria-label', a('title'));
    available.slice(0, animalLimit).forEach(id => {
      const gameId = state.gameId;
      const tile = button('', 'animal-option', () => claimAnimal(id, gameId)); tile.dataset.animal = String(id); tile.disabled = !canClaimAnimal(id);
      tile.setAttribute('aria-label', `${a('choose')} ${animalDescription(id).label}`);
      const preview = element('span', 'animal-preview'); preview.setAttribute('aria-hidden', 'true');
      if (typeof window.PartyCharacters?.html === 'function') preview.innerHTML = window.PartyCharacters.html(id, 'idle', 0);
      else preview.textContent = '?';
      const english = animalDescription(id, 'en'), hebrew = animalDescription(id, 'he');
      tile.append(preview, element('strong', 'animal-code', id + 1), bilingual(english.species, hebrew.species, 'animal-species'));
      if (english.costumeLabel && hebrew.costumeLabel) tile.append(bilingual(english.costumeLabel, hebrew.costumeLabel, 'animal-costume'));
      grid.append(tile);
    });
    if (!available.length) grid.append(element('p', 'empty', a('empty')));
    card.append(grid);
    if (available.length > animalLimit) card.append(button(`${a('more')} · ${number(available.length)} ${a('available')}`, 'secondary animal-more', () => { animalLimit = 24; render(true); }));
    root.append(card);
  }
  function waitingScreen(finished = false, leaderboard = false) {
    const card = element('section', 'card waiting');
    const art = element('div', `hero-art ${finished ? 'celebration' : ''}`); art.setAttribute('aria-hidden', 'true');
    art.append(element('span', 'hero-square', finished ? 'ᴗ' : '?'), element('span', 'hero-circle', finished ? 'ᴗ' : '!'), element('span', 'hero-star holiday-dreidel', 'נ'));
    card.append(art, element('p', 'eyebrow', t(finished ? 'ready' : leaderboard ? 'scoresTitle' : 'preview')), element('h1', '', t(finished ? 'finished' : leaderboard ? 'scoresTitle' : 'waitingTitle')), element('p', 'intro', t(finished ? 'finishedIntro' : leaderboard ? 'next' : 'waitingIntro')));
    if (state.quiz) card.append(bilingual(state.quiz.title, state.quiz.titleHe));
    if (!finished && !leaderboard) card.append(element('p', 'pill', `${number(state.playerCount)} ${t('people')}`));
    if (finished || leaderboard) card.append(leaderboardList()); root.append(card);
  }
  function leaderboardList() {
    const section = element('section', 'leaderboard'); section.append(element('h2', '', t('scoresTitle')));
    const rows = Array.isArray(state.leaderboard) ? state.leaderboard : [];
    if (!rows.length) section.append(element('p', 'empty', t('empty')));
    rows.slice(0, 50).forEach((row, index) => {
      const line = element('div', 'leader-row');
      const rank = element('span', `rank ${index < 3 ? `medal medal-${index + 1}` : ''}`, number(index + 1)); rank.setAttribute('aria-label', `${t('rank')} ${number(index + 1)}`);
      const person = element('div', 'leader-person'); person.append(element('bdi', 'leader-name', row.name));
      const caption = reactionCaption(row);
      if (caption) person.append(element('span', 'character-caption', caption));
      if (earnedFestivalBonus(row)) person.append(element('span', 'leader-festival-bonus', festivalText[language].bonus));
      line.append(rank, character(row, `leader-${index}-${row.avatar}-${row.name}`, 'leader-character'), person, element('span', 'leader-points', number(row.score))); section.append(line);
    });
    return section;
  }
  function safeImage(question) {
    if (typeof question.image !== 'string' || !question.image.startsWith('/play-image/')) return '';
    try {
      const url = new URL(question.image, location.origin);
      if (url.origin !== location.origin || !/^\/play-image\/[A-Za-z0-9_-]+\.(?:png|jpe?g|webp|gif)$/i.test(url.pathname) || url.searchParams.get('game') !== state.gameId || url.searchParams.get('q') !== question.id || url.searchParams.has('token')) return '';
      return url.pathname + url.search;
    } catch { return ''; }
  }
  function questionScreen() {
    const question = state.question;
    const card = element('section', 'card');
    const head = element('div', 'question-head');
    head.append(element('p', 'eyebrow', `${t('question')} ${number(state.questionNumber || state.questionIndex + 1)} / ${number(state.questionCount)}`));
    if (state.phase === 'question') {
      const timer = element('div', 'timer'); timer.id = 'timer'; timer.setAttribute('aria-label', t('seconds'));
      const seconds = element('strong', '', remaining()); seconds.id = 'seconds'; timer.append(seconds, element('span', '', t('seconds'))); head.append(timer);
    } else head.append(element('span', 'live-pill', t('correctAnswer')));
    card.append(head);
    if (state.phase !== 'question') {
      const result = element('div', 'result'); result.setAttribute('role', 'status');
      const outcome = !revealed() ? 'resultPending' : !state.self.answered ? 'noAnswer' : state.self.answer === state.correctIndex ? 'correct' : 'incorrect';
      const copy = element('div'); copy.append(element('strong', '', t(outcome)), element('p', '', t('next')));
      const caption = reactionCaption(state.self);
      if (caption) copy.append(element('p', 'character-caption', caption));
      result.append(character(state.self, 'self-result', 'result-character'), copy); card.append(result);
    }
    card.append(bilingual(question.text, question.textHe, 'question-copy'));
    const imagePath = safeImage(question);
    if (imagePath) {
      const frame = element('div', 'image-frame'); const image = element('img'); image.id = 'question-image'; image.src = imagePath; image.alt = t('image'); image.referrerPolicy = 'no-referrer'; frame.append(image); card.append(frame);
    }
    const choices = element('div', 'answers'); choices.setAttribute('role', 'group'); choices.setAttribute('aria-label', t('choose'));
    const ownAnswer = state.self.answered ? state.self.answer : state.phase === 'question' && locked?.key === roundKey(state) ? locked.answer : null;
    for (let index = 0; index < 4; index++) {
      let className = 'answer';
      if (ownAnswer === index) className += ' selected'; else if (ownAnswer !== null) className += ' dimmed';
      if (revealed() && index === state.correctIndex) className += ' correct';
      else if (revealed() && index === ownAnswer) className += ' wrong';
      const choice = button('', className, () => answer(index)); choice.dataset.answer = String(index); choice.disabled = !canAnswer(); choice.setAttribute('aria-pressed', String(ownAnswer === index));
      choice.append(element('span', 'answer-key', index + 1), bilingual(question.answers?.[index], question.answersHe?.[index]));
      if (revealed() && index === state.correctIndex) { const mark = element('span', 'answer-result', '✓'); mark.setAttribute('aria-label', t('correctAnswer')); choice.append(mark); }
      else if (ownAnswer === index) { const wrong = revealed() && ownAnswer !== state.correctIndex; const mark = element('span', 'answer-result', wrong ? '×' : '●'); mark.setAttribute('aria-label', `${t('yourAnswer')}${wrong ? ` · ${festivalText[language].incorrect}` : ''}`); choice.append(mark); }
      choices.append(choice);
    }
    card.append(choices);
    const hint = element('p', 'answer-hint'); hint.id = 'answer-hint'; hint.setAttribute('role', 'status'); card.append(hint);
    if (state.phase === 'question') { const track = element('div', 'progress'); const bar = element('span'); bar.id = 'time-progress'; track.append(bar); card.append(track); }
    root.append(card);
  }
  function render(force = false) {
    if (!token && !joining) {
      nickname = document.getElementById('player-name')?.value ?? nickname;
      code = document.getElementById('join-code')?.value ?? code;
    }
    // Ignore clock and aggregate answer-count changes: neither changes this view, and
    // keeping its DOM intact lets a revealed character finish its short reaction.
    const displayState = state && { gameId: state.gameId, phase: state.phase, questionIndex: state.questionIndex, questionNumber: state.questionNumber, questionCount: state.questionCount, startedAt: state.startedAt, endsAt: state.endsAt, quiz: state.quiz, question: state.question, self: state.self, animalChoices: animalPending(state) ? state.animalChoices : undefined, leaderboard: ['leaderboard', 'finished'].includes(state.phase) ? state.leaderboard : undefined, playerCount: state.phase === 'lobby' ? state.playerCount : undefined, correctIndex: revealed() ? state.correctIndex : undefined };
    const fingerprint = JSON.stringify([language, token ? true : false, joining, connected, errorKey, serverDetail, locked, answerPending, animalClaim, animalError, animalLimit, displayState]);
    if (!force && fingerprint === renderKey) { tick(); return; }
    renderKey = fingerprint; root.replaceChildren(); root.setAttribute('aria-busy', String(joining || Boolean(token && !state)));
    document.documentElement.lang = language; document.documentElement.dir = language === 'he' ? 'rtl' : 'ltr';
    document.title = language === 'he' ? 'Rosenthal Channukah · חנוכה של רוזנטל' : 'Rosenthal Channukah · Play along';
    languageButton.textContent = language === 'he' ? 'English' : 'עברית'; languageButton.lang = language === 'he' ? 'en' : 'he'; languageButton.dir = language === 'he' ? 'ltr' : 'rtl';
    document.getElementById('footer').textContent = t('footer');
    const message = notice(); if (message) root.append(message);
    if (!token) { joinScreen(); return; }
    if (!state) { root.append(element('p', 'loading', t('connecting'))); return; }
    root.append(connection(), scoreStrip());
    const bonus = festivalBanner(); if (bonus) root.append(bonus);
    if (animalPending(state)) animalPicker();
    else if (state.phase === 'finished') waitingScreen(true);
    else if (state.phase === 'leaderboard') waitingScreen(false, true);
    else if (['question', 'reveal'].includes(state.phase) && state.question) questionScreen();
    else waitingScreen();
    root.append(element('p', 'session-note', t('session'))); tick();
  }
  function tick() {
    if (!state) return;
    if (animalPending(state)) {
      const seconds = document.getElementById('animal-seconds'); if (seconds) seconds.textContent = animalRemaining();
      const questionSeconds = document.getElementById('animal-question-seconds'); if (questionSeconds) questionSeconds.textContent = remaining();
      root.querySelectorAll('[data-animal]').forEach(tile => { tile.disabled = !canClaimAnimal(Number(tile.dataset.animal)); });
      const status = document.getElementById('animal-status'); if (status) status.textContent = animalClaim ? a('checking') : animalRemaining() === 0 ? a('assigning') : '';
      const deadlineKey = `${state.gameId}:${state.self.animalChoiceEndsAt}`;
      if (animalRemaining() === 0 && !polling && animalDeadlinePolled !== deadlineKey) { animalDeadlinePolled = deadlineKey; poll(); }
    }
    const seconds = document.getElementById('seconds'); if (seconds) seconds.textContent = remaining();
    const timer = document.getElementById('timer'); if (timer) timer.className = `timer ${remaining() <= 5 ? 'urgent' : ''}`;
    const duration = Math.max(1, Number(state.endsAt) - Number(state.startedAt));
    const fraction = Math.max(0, Math.min(1, (Number(state.endsAt) - serverTime()) / duration)) || 0;
    const progress = document.getElementById('time-progress'); if (progress) progress.style.width = `${fraction * 100}%`;
    const image = document.getElementById('question-image');
    if (image && state.question) {
      const zoom = Math.max(1, Math.min(10, Number(state.question.zoom) || 1));
      const x = Math.max(0, Math.min(100, Number(state.question.focusX) || 0));
      const y = Math.max(0, Math.min(100, Number(state.question.focusY) || 0));
      image.style.transformOrigin = `${x}% ${y}%`; image.style.transform = `scale(${state.phase === 'question' ? 1 + (zoom - 1) * fraction : 1})`;
    }
    root.querySelectorAll('[data-answer]').forEach(choice => { choice.disabled = !canAnswer(); });
    const hint = document.getElementById('answer-hint');
    if (hint) hint.textContent = t(state.phase !== 'question' ? 'next' : answerPending ? 'sending' : locked?.key === roundKey(state) ? locked.confirmed ? 'locked' : 'answerUncertain' : remaining() === 0 ? 'closed' : 'choose');
  }
  languageButton.addEventListener('click', () => {
    language = language === 'en' ? 'he' : 'en'; storage.set(LANGUAGE_KEY, language); render(true);
  });
  window.addEventListener('online', () => poll());
  window.addEventListener('offline', () => { connected = false; errorKey = 'network'; render(); });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) { tick(); poll(); } });
  setInterval(() => { tick(); if (connected && Date.now() - lastSuccess >= 5000) { connected = false; render(); } }, 200);
  setInterval(poll, 1000);
  render(true); if (token) poll();
})();
