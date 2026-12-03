'use strict';

(() => {
  const $ = (selector, root = document) => root.querySelector(selector);
  const setHTML = (node, html) => { if (node.dataset.rendered !== html) { node.innerHTML = html; node.dataset.rendered = html; } };
  const app = $('#app');
  const isBoard = location.pathname.replace(/\/$/, '') === '/board';
  const e = value => String(value ?? '').replace(/[&<>"']/g, char => ({'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'}[char]));
  const paths = {
    phone:'M7 3H4a1 1 0 0 0-1 1c0 9.4 7.6 17 17 17a1 1 0 0 0 1-1v-3l-5-2-2 2a15 15 0 0 1-7-7l2-2-2-5Z',
    studio:'M3 4h18v12H3z M8 21h8 M12 16v5 M8 8l7 2-7 3z',
    edit:'M14 4l6 6 M3 21l5-1L21 7l-6-6L2 14l1 7Z',
    chart:'M4 20V11h4v9 M10 20V4h4v16 M16 20V8h4v12',
    settings:'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8Z M10 2h4l1 3 3 1 3 2v4l-3 2-1 3-3 3h-4l-2-3-3-1-3-2V8l3-2 3-1 2-3Z',
    arrow:'M5 12h14 M13 6l6 6-6 6',
    external:'M14 3h7v7 M21 3l-9 9 M10 4H4v16h16v-6',
    users:'M16 21v-3a4 4 0 0 0-4-4H7a4 4 0 0 0-4 4v3 M10 3a4 4 0 1 0 0 8 4 4 0 0 0 0-8Z M17 4a4 4 0 0 1 0 7 M21 21v-3a4 4 0 0 0-3-4',
    plus:'M12 5v14 M5 12h14',
    clock:'M12 8v5l3 2 M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20Z',
    image:'M3 3h18v18H3z M3 17l6-6 5 5 3-3 4 4 M16 7h.01',
    bulb:'M9 18h6 M9 21h6 M9 15c0-2-3-3-3-7a6 6 0 0 1 12 0c0 4-3 5-3 7H9Z',
    play:'M8 4l12 8-12 8V4Z',
    check:'M5 12l4 4L20 5',
    down:'M6 9l6 6 6-6',
    up:'M6 15l6-6 6 6',
    trash:'M3 6h18 M9 6V3h6v3 M6 6l1 15h10l1-15 M10 10v7 M14 10v7',
    close:'M6 6l12 12 M6 18L18 6',
    save:'M3 3h15l3 3v15H3V3Z M7 3v6h10V3 M7 21v-8h10v8',
    download:'M12 3v12 M7 10l5 5 5-5 M4 16v5h16v-5',
    full:'M8 3H3v5 M16 3h5v5 M21 16v5h-5 M8 21H3v-5',
    trophy:'M8 3h8v7a4 4 0 0 1-8 0V3Z M8 5H3v3a4 4 0 0 0 5 4 M16 5h5v3a4 4 0 0 1-5 4 M12 14v6 M8 21h8',
  };
  const icon = name => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${paths[name] || paths.arrow}"/></svg>`;
  const brand = `<span class="brand-mark">${icon('phone')}</span><span class="brand-text">partyline<span style="color:var(--lime)">.</span></span>`;
  const phaseLabels = {idle:'Ready when you are', lobby:'Lobby is open', question:'Question in play', reveal:'Answers revealed', leaderboard:'Leaderboard', finished:'That’s a wrap!'};
  const viewLabels = {studio:'Live studio', editor:'Quiz workshop', results:'Results', setup:'Phone setup'};
  let state = null;
  let view = 'studio';
  let online = false;
  let busy = false;
  let pollBusy = false;
  let clockOffset = 0;
  let draft = null;
  let dirty = false;
  let selectedQuestion = 0;
  let boardKey = '';
  let toastTimer;
  let demoPlayer = '';
  let eventBusy = false;
  let eventUnconfirmed = false;
  let eventMutationVersion = 0;
  const eventForm = {publicUrl:'', endsLocal:'', cutoffInitialized:false, cutoffTouched:false};
  const demoPlayers = new Set();
  try {
    demoPlayer = localStorage.getItem('partyline-demo-player') || '';
    for (const id of JSON.parse(localStorage.getItem('partyline-demo-players') || '[]')) if (typeof id === 'string') demoPlayers.add(id);
    if (demoPlayer) demoPlayers.add(demoPlayer);
  } catch { /* Storage is optional. */ }

  function toast(message, error = false) {
    const node = $('#toast');
    node.textContent = message;
    node.classList.toggle('error', error);
    node.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { node.hidden = true; }, error ? 6500 : 3500);
  }

  async function api(path, body, method = 'POST') {
    const response = await fetch(path, {method, headers:{'Content-Type':'application/json'}, body:JSON.stringify(body), signal:AbortSignal.timeout(10000)});
    const result = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(result.error || `Request failed (${response.status}).`);
    return result;
  }

  function cloneQuiz(quiz) { return JSON.parse(JSON.stringify(quiz)); }
  function liveGame() { return state && !['idle', 'finished'].includes(state.game.phase); }
  function sortedPlayers(players = state?.game.players || []) { return [...players].sort((a, b) => b.score - a.score || String(a.name).localeCompare(String(b.name))); }
  function question() { return state?.quiz.questions[state.game.questionIndex] || null; }
  function remaining() { return Math.max(0, Math.ceil(((state?.game.endsAt || 0) - Date.now() - clockOffset) / 1000)); }
  function rememberDemo(id) { demoPlayer = id; if (id) demoPlayers.add(id); try { localStorage.setItem('partyline-demo-player', id); localStorage.setItem('partyline-demo-players', JSON.stringify([...demoPlayers])); } catch { /* Storage is optional. */ } }

  function eventState() { return state?.status.event || {managed:false,phase:'disabled',endsAt:null,message:''}; }
  function localDateTime(iso) {
    const date = new Date(iso);
    if (!iso || !Number.isFinite(date.getTime())) return '';
    const two = value => String(value).padStart(2,'0');
    return `${date.getFullYear()}-${two(date.getMonth()+1)}-${two(date.getDate())}T${two(date.getHours())}:${two(date.getMinutes())}`;
  }
  function cutoffISO(value) {
    const date = new Date(value);
    if (!value || !Number.isFinite(date.getTime())) throw new Error('Choose a valid date and time for the event cutoff.');
    if (date.getTime() <= Date.now() + clockOffset) throw new Error('Choose an event cutoff in the future.');
    return date.toISOString();
  }
  function formatCutoff(iso) {
    const date = new Date(iso);
    return iso && Number.isFinite(date.getTime()) ? new Intl.DateTimeFormat(undefined,{dateStyle:'medium',timeStyle:'short'}).format(date) : 'No cutoff set';
  }
  function eventLabel(event) {
    return ({disabled:event.managed ? 'Ready to activate' : 'Setup needed',active:'Event active',restored:'Original routing restored',attention:'Action needed',activating:'Activating phone line…',restoring:'Restoring original routing…'})[event.phase] || 'Check event status';
  }
  function eventMessage(event) {
    if (eventUnconfirmed) return 'The request could not be confirmed. Waiting for the server’s current event status. Keep PartyLine running while the operation may be in progress.';
    if (!event.managed) return 'Temporary event setup is incomplete. Check the local configuration and project README. The game and demo remain available.';
    return event.message || ({disabled:'Nothing is switched yet. Activate when your board and public tunnel are ready.',active:'Incoming calls are temporarily routed to this game. End the event to restore the previous number assignment.',restored:'The original number assignment has been restored. Demo play is still available.',attention:'The phone change needs attention. Check the terminal and configuration, then use End event & restore number to recover the original assignment.',activating:'The phone assignment is being changed. Wait for the result before placing a test call.',restoring:'The original phone assignment is being restored. Keep PartyLine and the tunnel running until restoration is confirmed.'})[event.phase] || 'Check the terminal for the latest event status.';
  }
  function eventCard() {
    const event = eventState();
    if (!eventForm.cutoffInitialized && !eventForm.cutoffTouched && event.endsAt) { eventForm.endsLocal = localDateTime(event.endsAt); eventForm.cutoffInitialized = true; }
    let zone = 'your browser’s local time';
    try { zone = Intl.DateTimeFormat().resolvedOptions().timeZone || zone; } catch { /* Local browser time is enough. */ }
    return `<section class="card event-card" aria-labelledby="event-heading"><div class="event-card-top"><div><span class="eyebrow">TEMPORARY PHONE EVENT</span><h2 id="event-heading">Your line, for a little while<span style="color:var(--orange)">.</span></h2><p>Activate temporarily routes incoming calls to this game. Ending the event restores the saved original number assignment without changing the other application’s settings.</p></div><span class="event-phase" id="event-phase" role="status"></span></div><div class="event-status" id="event-status" role="status" aria-live="polite"></div><form id="event-form" class="event-form"><div class="event-fields"><div class="field"><label class="field-label" for="event-url">Public HTTPS tunnel URL</label><input id="event-url" class="input" type="url" data-event-field="publicUrl" value="${e(eventForm.publicUrl)}" placeholder="https://your-event.trycloudflare.com" autocomplete="off" spellcheck="false" required><p class="help-text">Use the tunnel’s base URL. Keep the tunnel running throughout the event.</p></div><div class="field"><label class="field-label" for="event-cutoff">End event automatically</label><input id="event-cutoff" class="input" type="datetime-local" data-event-field="endsLocal" value="${e(eventForm.endsLocal)}" required><p class="help-text">Time zone: ${e(zone)}. Keep PartyLine running so it can restore the number at the cutoff.</p></div></div><div class="event-card-bottom"><div><strong id="event-cutoff-summary"></strong><p>End game finishes a quiz. End event restores the phone line.</p></div><div class="event-buttons"><button class="button lime" id="event-activate" type="submit">${icon('phone')} Activate phone line</button><button class="button secondary" type="button" data-event-action="restore">${icon('close')} End event & restore number</button></div></div></form></section>`;
  }
  function updateEventUI() {
    const event = eventState();
    const pending = eventBusy || eventUnconfirmed || ['activating','restoring'].includes(event.phase);
    const canRestore = event.managed && ['active','attention'].includes(event.phase) && !pending && online;
    if ($('#event-phase')) {
      $('#event-phase').textContent = eventUnconfirmed ? 'Checking event status…' : eventLabel(event);
      $('#event-phase').className = `event-phase event-phase-${event.phase}`;
      $('#event-status').textContent = eventMessage(event);
      $('#event-status').classList.toggle('attention', event.phase === 'attention');
      $('#event-cutoff-summary').textContent = `Event cutoff · ${formatCutoff(event.endsAt)}`;
      $('#event-activate').disabled = !event.managed || !['disabled','restored'].includes(event.phase) || pending || !online;
      $('#event-url').disabled = pending || ['active','attention'].includes(event.phase);
      $('#event-cutoff').disabled = pending || ['active','attention'].includes(event.phase);
      if (!eventForm.cutoffInitialized && !eventForm.cutoffTouched && event.endsAt) {
        eventForm.endsLocal = localDateTime(event.endsAt); eventForm.cutoffInitialized = true; $('#event-cutoff').value = eventForm.endsLocal;
      }
    }
    const studio = $('#studio-event');
    if (studio) {
      studio.hidden = !event.managed;
      if (event.managed) {
        $('#studio-event-phase').textContent = eventUnconfirmed ? 'Checking event status…' : eventLabel(event);
        $('#studio-event-cutoff').textContent = `Cutoff · ${formatCutoff(event.endsAt)}`;
        $('#studio-event-message').textContent = `${eventMessage(event)} End game finishes a quiz; End event restores the phone line.`;
        studio.classList.toggle('attention', event.phase === 'attention');
      }
    }
    document.querySelectorAll('[data-event-action="restore"]').forEach(button => { button.disabled = !canRestore; });
  }

  function renderShell() {
    app.innerHTML = `<div class="shell">
      <aside class="sidebar"><a class="brand" href="/" aria-label="PartyLine home">${brand}</a><div class="brand-sub">GOOD TIMES. GREAT QUESTIONS.</div>
      <div class="nav-label">YOUR WORKSPACE</div><nav class="nav" aria-label="Main navigation">
      ${Object.entries(viewLabels).map(([key,label]) => `<button data-nav="${key}" title="${label}" class="${view === key ? 'active' : ''}">${icon({studio:'studio',editor:'edit',results:'chart',setup:'settings'}[key])}<span>${label}</span></button>`).join('')}</nav>
      <div class="sidebar-bottom"><div class="sidebar-note"><span class="tiny-star">✳</span><p>One room.<br>A little friendly competition.</p><a href="/board" target="_blank" rel="noopener">Make it a big-screen moment ${icon('arrow')}</a></div><div class="sidebar-foot"><span class="avatar">P</span><span>Your host workspace<br><small style="color:#827e94">Let’s bring people together.</small></span></div></div></aside>
      <main class="main"><header class="topbar"><div class="breadcrumb">Workspace <span>/</span> <strong id="breadcrumb">${viewLabels[view]}</strong></div><div class="top-actions"><span id="connection" class="connection offline"><span class="status-dot"></span><span>Connecting to server</span></span><a class="button secondary" href="/board" target="_blank" rel="noopener">${icon('external')} Open game board</a></div></header><div class="content" id="content"></div></main></div>`;
    renderView();
  }

  function footer() { return `<footer class="page-footer"><span>Made for real people, in the same room.</span><span><span class="status-dot"></span> A good time is on the line.</span></footer>`; }

  function renderView() {
    if (!state) {
      $('#content').innerHTML = `<div class="loading"><h2>Getting the party ready<span style="color:var(--orange)">.</span></h2><p id="loading-message">Connecting to your local game server…</p></div>`;
      return;
    }
    $('#breadcrumb').textContent = viewLabels[view];
    document.querySelectorAll('[data-nav]').forEach(button => { button.classList.toggle('active', button.dataset.nav === view); button.setAttribute('aria-current', button.dataset.nav === view ? 'page' : 'false'); });
    if (view === 'studio') renderStudio();
    if (view === 'editor') renderEditor();
    if (view === 'results') renderResults();
    if (view === 'setup') renderSetup();
  }

  function renderStudio() {
    $('#content').innerHTML = `<div class="page-heading"><div><h1>Let the good times ring<span style="color:var(--orange)">.</span></h1><p>Your quiz, your people. You’ve got the controls.</p></div><div class="heading-actions"><span class="pill"><span class="status-dot"></span><span id="phase-pill"></span></span><button class="button secondary" data-action="lobby">${icon('plus')} New lobby</button></div></div>
      <section class="studio-event" id="studio-event" hidden><div class="studio-event-icon">${icon('phone')}</div><div class="studio-event-copy"><div class="studio-event-title"><strong id="studio-event-phase"></strong><span id="studio-event-cutoff"></span></div><p id="studio-event-message"></p></div><div class="event-buttons"><button class="button secondary small" data-nav="setup">Event setup</button><button class="button primary small" data-event-action="restore">End event &amp; restore</button></div></section><div class="editor-lock" id="phone-warning" role="status" hidden></div><div class="studio-grid"><section><div class="card"><div class="card-head"><div><h2>The big picture</h2><p>This is what your room will see.</p></div><span class="card-label">BOARD PREVIEW</span></div><div class="preview-wrap"><div id="preview" class="preview"></div></div><div id="host-controls" class="host-controls"></div></div><div id="next-question"></div></section>
      <aside><section class="card lobby-card"><div class="card-head"><div><h2>Who’s on the line?</h2><p id="player-caption">The more, the merrier.</p></div><span id="player-count" class="players-count">0</span></div><div id="player-list" class="player-list"></div><div id="join-card" class="join-card"></div></section><div class="tip">${icon('bulb')}<div><h3>A little hosting tip</h3><p>Open the game board on a second screen. Keep this space for your behind-the-scenes magic.</p></div></div></aside></div>
      <section class="card demo-panel" aria-label="Demo keypad"><div class="demo-intro"><span class="demo-icon">${icon('phone')}</span><div><h3>Take it for a test ring</h3><p>Try the keypad. No phone needed.</p></div></div><form id="demo-join" class="demo-join"><label class="sr-only" for="demo-name">Demo player name</label><input id="demo-name" class="input" placeholder="Your player name" maxlength="40" required><button class="button secondary" id="demo-join-button" type="submit">${icon('plus')} Join demo</button></form><div class="demo-answer"><label class="sr-only" for="demo-select">Answer as demo player</label><select id="demo-select" class="input demo-select"><option value="">Choose a player</option></select><div class="keypad">${[0,1,2,3].map(index => `<button data-demo-answer="${index}" class="answer-key answer-color-${index}" aria-label="Answer ${index + 1}" disabled>${index + 1}</button>`).join('')}</div><button class="icon-button" data-demo-disconnect title="Disconnect selected demo player" aria-label="Disconnect selected demo player">${icon('close')}</button></div></section><div id="demo-status" class="help-text"></div>${footer()}`;
    updateStudio();
  }

  function previewBody() {
    const {game, quiz} = state;
    const q = question();
    const top = `<div class="preview-top"><span class="mini-brand">partyline<span style="color:var(--lime)">.</span></span><span class="live-tag"><i></i>${game.phase === 'idle' ? 'READY TO PLAY' : e(phaseLabels[game.phase].toUpperCase())}</span></div>`;
    let body;
    if (game.phase === 'idle' || game.phase === 'lobby') {
      body = `<div class="preview-cover"><div><span class="eyebrow">${game.phase === 'lobby' ? 'YOU’RE INVITED' : 'A LITTLE FRIENDLY COMPETITION'}</span><h2>${e(quiz.title)}</h2><p>${game.phase === 'lobby' ? 'Grab a phone. Pick a name.<br>Let’s make some noise.' : 'Good questions. Great company.<br>Ready to bring everyone together?'}</p></div><div class="abstract-art" aria-hidden="true"><div class="art-square">?</div><div class="art-circle">☎</div><span class="art-spark">✳</span></div></div>`;
    } else if ((game.phase === 'question' || game.phase === 'reveal') && q) {
      body = `<h2 class="preview-question">${e(q.text)}</h2>${q.image ? `<img class="mini-image" src="${e(q.image)}" alt="Quiz question image">` : ''}<div class="preview-answers">${q.answers.map((answer,index) => `<div class="preview-answer answer-color-${index} ${game.phase === 'reveal' ? index === q.correctIndex ? 'correct' : 'incorrect' : ''}"><strong>${index + 1}</strong><span>${e(answer)}</span>${game.phase === 'reveal' ? `<strong style="margin-left:auto">${game.answerCounts[index] || 0}</strong>` : ''}</div>`).join('')}</div>`;
    } else {
      body = `<h2 class="preview-question">${game.phase === 'finished' ? 'A round of applause!' : 'The friendly competition'}</h2><div class="mini-leaders">${sortedPlayers().slice(0,4).map((player,index) => `<div class="mini-leader"><span>${index + 1}. &nbsp;${e(player.name)}</span><strong>${player.score.toLocaleString()}</strong></div>`).join('') || '<p class="muted" style="text-align:center;padding:25px">Your players will appear here.</p>'}</div>`;
    }
    return `${top}${body}<div class="preview-bottom"><span>${game.phase === 'question' ? `<strong>${game.answeredCount}</strong> / ${game.players.length} answered` : `<strong>${quiz.questions.length}</strong> questions · <strong>${game.players.filter(player => player.connected).length}</strong> on the line`}</span>${game.phase === 'question' ? '<span class="preview-countdown" data-countdown>20</span>' : `<span>${state.settings.phoneNumber ? `Call <strong>${e(state.settings.phoneNumber)}</strong>` : 'A good time is on the line.'}</span>`}</div>`;
  }

  function controls() {
    const phase = state.game.phase;
    const button = (action, label, style = 'primary', glyph = 'arrow') => `<button class="button ${style}" data-action="${action}" ${busy ? 'disabled' : ''}>${glyph ? icon(glyph) : ''}${label}</button>`;
    let main = '';
    if (phase === 'idle') main = button('lobby','Open the lobby','lime','phone');
    if (phase === 'lobby') main = button('start','Let’s play','lime','play');
    if (phase === 'question') main = button('reveal','Reveal answer','orange','check');
    if (phase === 'reveal') main = button('leaderboard','Show leaderboard','lime','chart');
    if (phase === 'leaderboard') main = state.game.questionIndex + 1 < state.quiz.questions.length ? button('next','Next question','lime','arrow') : button('finish','Finish game','lime','trophy');
    if (phase === 'finished') main = button('lobby','Play another round','lime','phone');
    const secondary = ['lobby','question','reveal','leaderboard'].includes(phase) ? button('finish','End game','ghost','') : `<button class="button ghost" data-nav="editor">${icon('edit')} Edit quiz</button>`;
    return `<div class="control-caption"><strong>${e(phaseLabels[phase])}</strong>${phase === 'question' ? 'The clock is running.' : phase === 'lobby' ? 'Get everyone settled in.' : phase === 'finished' ? 'The memories are the real prize.' : 'Bring the room together.'}</div><div class="control-buttons">${secondary}${main}</div>`;
  }

  function updateStudio() {
    $('#phase-pill').textContent = phaseLabels[state.game.phase];
    const newLobby = $('.heading-actions [data-action="lobby"]');
    newLobby.disabled = busy || liveGame();
    newLobby.title = liveGame() ? 'End the current game before opening a new lobby' : 'Open a fresh lobby';
    $('#phone-warning').hidden = !(state.status.commandFailures > 0);
    $('#phone-warning').textContent = 'A phone command failed or could not be confirmed. Check the terminal and Telnyx configuration, then place a test call before hosting.';
    // The preview contains no inputs; replacing it never interrupts a host edit.
    const previewHtml = previewBody();
    setHTML($('#preview'), previewHtml);
    setHTML($('#host-controls'), controls());
    const current = Math.max(0, state.game.questionIndex + (['idle','lobby'].includes(state.game.phase) ? 1 : 0));
    const next = state.quiz.questions[current];
    setHTML($('#next-question'), next ? `<div class="card next-question"><span class="question-number">${String(current + 1).padStart(2,'0')}</span><div class="question-copy"><div class="eyebrow">${['idle','lobby'].includes(state.game.phase) ? 'FIRST UP' : 'ON THE BOARD'} · QUESTION ${current + 1} OF ${state.quiz.questions.length}</div><h3>${e(next.text)}</h3><div class="question-meta"><span>${icon('clock')}${next.seconds} seconds</span><span>${icon('image')}${next.image ? 'Image reveal' : 'Multiple choice'}</span></div></div><button class="icon-button" data-edit-question="${current}" title="Edit this question" aria-label="Edit this question">${icon('edit')}</button></div>` : '');
    const players = state.game.players;
    $('#player-count').textContent = players.length;
    $('#player-caption').textContent = players.length ? `${players.filter(player => player.connected).length} connected · everyone’s welcome.` : 'The more, the merrier.';
    if (!$('#player-list').contains(document.activeElement)) {
      $('#player-list').innerHTML = players.length ? players.map(player => `<div class="player-row" data-player="${e(player.id)}"><span class="player-avatar">${e(player.name.slice(0,2).toUpperCase())}</span><div style="min-width:0"><span class="player-name">${e(player.name)}</span><div class="player-detail">${player.answered && state.game.phase === 'question' ? 'Answer locked in ✓' : player.connected ? 'On the line' : 'Disconnected'}${player.score ? ` · ${player.score.toLocaleString()} pts` : ''}</div></div><button class="icon-button" data-rename="${e(player.id)}" title="Rename ${e(player.name)}" aria-label="Rename ${e(player.name)}">${icon('edit')}</button></div>`).join('') : `<div class="empty"><div class="empty-icon">${icon('users')}</div><h3>Saving a spot for everyone</h3><p>Call in or join a demo below.<br>Players will appear right here.</p></div>`;
    }
    $('#join-card').innerHTML = `<div class="join-label">${icon('phone')} JOIN THE FUN</div><div class="phone-number">${e(state.settings.phoneNumber || 'A phone call away.')}</div><p>${state.settings.phoneNumber ? `Call this number and stay on the line.${state.settings.joinCode ? ` Enter <strong>${e(state.settings.joinCode)}#</strong> to join.` : ''} Answer with keys 1–4.` : 'Connect a phone number to let your guests dial in.'}</p>${!state.settings.phoneNumber ? '<a href="#setup" data-nav="setup">Set up phone play ↗</a>' : ''}`;
    updateDemo();
    updateEventUI();
    updateTimer();
  }

  function updateDemo() {
    const select = $('#demo-select');
    const options = `<option value="">Choose a player</option>${state.game.players.filter(player => demoPlayers.has(player.id)).map(player => `<option value="${e(player.id)}">${e(player.name)}</option>`).join('')}`;
    if (select.dataset.options !== options) { select.innerHTML = options; select.dataset.options = options; select.value = demoPlayer; }
    const player = state.game.players.find(item => item.id === demoPlayer);
    const available = state.status.demoEnabled;
    $('#demo-join-button').disabled = busy || !available;
    $('#demo-name').disabled = !available;
    document.querySelectorAll('[data-demo-answer]').forEach(button => { button.disabled = busy || !available || !player?.connected || state.game.phase !== 'question' || player.answered; });
    $('[data-demo-disconnect]').disabled = busy || !player?.connected;
    $('#demo-status').textContent = !available ? 'Demo mode is disabled. Enable DEMO_MODE in your local .env file to try the keypad.' : player && state.game.phase === 'question' ? player.answered ? `${player.name} · Answer locked in. Watch the board for the reveal.` : `${player.name} · Tap 1, 2, 3 or 4 to answer.` : 'Demo players use this browser keypad. Phone guests use their touch-tone keys.';
  }

  function renderEditor() {
    if (!draft) draft = cloneQuiz(state.quiz);
    selectedQuestion = Math.min(selectedQuestion, Math.max(0, draft.questions.length - 1));
    const q = draft.questions[selectedQuestion];
    $('#content').innerHTML = `<div class="page-heading"><div><h1>Good questions start here<span style="color:var(--purple)">.</span></h1><p>Make it yours. A little curiosity goes a long way.</p></div><div class="heading-actions"><span id="save-status" class="unsaved">${dirty ? 'Unsaved changes' : 'All changes saved'}</span><button class="button primary" id="save-quiz" ${liveGame() || busy ? 'disabled' : ''}>${icon('save')} Save quiz</button></div></div>
    <div class="editor-lock" id="editor-lock" ${liveGame() ? '' : 'hidden'}>A game is in progress. Finish the game in Live studio before editing the quiz.</div><div class="editor-layout"><section class="card"><div class="card-head"><h2>Your questions</h2><span class="players-count">${draft.questions.length}</span></div><div class="question-list">${draft.questions.map((item,index) => `<button class="question-item ${index === selectedQuestion ? 'selected' : ''}" data-question="${index}"><span>${String(index+1).padStart(2,'0')}</span><div><strong>${e(item.text || 'Untitled question')}</strong><small>${item.seconds}s · ${item.image ? 'Image reveal' : 'Multiple choice'}</small></div></button>`).join('')}</div><button class="button secondary add-question" data-editor-action="add" ${liveGame() ? 'disabled' : ''}>${icon('plus')} Add a question</button></section>
    <section class="card"><fieldset id="editor-fields" ${liveGame() || busy ? 'disabled' : ''} style="border:0;padding:0;margin:0;min-width:0"><form id="editor-form" class="editor-form"><div class="field"><label class="field-label" for="quiz-title">Quiz title</label><input id="quiz-title" class="input" data-quiz-field="title" value="${e(draft.title)}" maxlength="120" placeholder="Give your quiz a name"></div>${q ? `<div class="form-section-head"><h2>Question ${selectedQuestion+1}</h2><div class="inline-actions"><button type="button" class="icon-button" data-editor-action="up" title="Move question up" aria-label="Move question up" ${selectedQuestion === 0 ? 'disabled' : ''}>${icon('up')}</button><button type="button" class="icon-button" data-editor-action="down" title="Move question down" aria-label="Move question down" ${selectedQuestion === draft.questions.length-1 ? 'disabled' : ''}>${icon('down')}</button><button type="button" class="icon-button" data-editor-action="delete" title="Delete question" aria-label="Delete question" ${draft.questions.length === 1 ? 'disabled' : ''}>${icon('trash')}</button></div></div>
    <div class="field"><label class="field-label" for="question-text">Ask something good <span>Required</span></label><textarea id="question-text" class="input" data-q-field="text" maxlength="2000" placeholder="What do you want to know?">${e(q.text)}</textarea></div><div class="field"><div class="field-label">Four possible answers <span>Select the correct one</span></div><div class="answer-fields">${q.answers.map((answer,index) => `<div class="answer-field"><label class="answer-key answer-color-${index}" for="answer-${index}">${index+1}</label><input id="answer-${index}" type="text" data-answer="${index}" value="${e(answer)}" maxlength="300" placeholder="Answer ${index+1}" aria-label="Answer ${index+1}"><input type="radio" name="correct-answer" value="${index}" ${q.correctIndex === index ? 'checked' : ''} aria-label="Answer ${index+1} is correct"></div>`).join('')}</div><p class="help-text">Guests press the matching number on their phone keypad.</p></div><div class="form-row"><div class="field"><label class="field-label" for="question-seconds">Time to think</label><select id="question-seconds" class="input" data-q-field="seconds">${[5,10,15,20,30,45,60,90,120,180,240,300,Number(q.seconds)].filter((value,index,all) => all.indexOf(value) === index).sort((a,b) => a-b).map(seconds => `<option value="${seconds}" ${Number(q.seconds) === seconds ? 'selected' : ''}>${seconds} seconds</option>`).join('')}</select></div><div class="field"><div class="field-label">Question type</div><div class="input" style="background:#f8f7f3;color:var(--muted)">Multiple choice · 4 answers</div></div></div>
    <div class="field" style="margin-bottom:0"><div class="field-label">A picture worth guessing <span>Optional</span></div><div class="image-editor"><div class="image-drop" id="image-preview">${q.image ? `<img src="${e(q.image)}" alt="Question image preview"><button type="button" class="icon-button remove-image" data-editor-action="remove-image" aria-label="Remove image">${icon('close')}</button>` : `${icon('image')}<p>Add a little visual mystery</p><small>PNG, JPG, WebP or GIF · up to 8 MB</small><button type="button" class="button secondary small" data-editor-action="upload">${icon('plus')} Choose an image</button>`}</div><div class="image-controls"><div><label for="question-zoom">Starting zoom <output id="zoom-value">${q.zoom}×</output></label><input id="question-zoom" type="range" min="1" max="10" step="0.25" value="${q.zoom}" data-q-field="zoom"></div><div><label for="focus-x">Focus · horizontal <output id="focus-x-value">${q.focusX}%</output></label><input id="focus-x" type="range" min="0" max="100" value="${q.focusX}" data-q-field="focusX"></div><div><label for="focus-y">Focus · vertical <output id="focus-y-value">${q.focusY}%</output></label><input id="focus-y" type="range" min="0" max="100" value="${q.focusY}" data-q-field="focusY"></div><p class="help-text">On the board, the image slowly zooms out as the clock runs down. Adjust the focus to choose what appears first.</p></div></div><input id="image-upload" type="file" accept="image/jpeg,image/png,image/webp,image/gif" hidden></div>` : '<p>Add your first question to get started.</p>'}</form></fieldset></section></div>${footer()}`;
    previewImageFocus();
  }

  function markDirty() { dirty = true; if ($('#save-status')) $('#save-status').textContent = 'Unsaved changes'; }
  function previewImageFocus() {
    const q = draft?.questions[selectedQuestion];
    const image = $('#image-preview img');
    if (image && q) { image.style.transform = `scale(${q.zoom})`; image.style.transformOrigin = `${q.focusX}% ${q.focusY}%`; }
  }

  function renderResults() {
    const history = state.history || [];
    $('#content').innerHTML = `<div class="page-heading"><div><h1>Good times, on record<span style="color:var(--orange)">.</span></h1><p>The scores, the champions, the “one more round?” moments.</p></div><a class="button primary" href="/api/export" download>${icon('download')} Export results</a></div>${history.length ? `<div class="results-grid">${[...history].reverse().map((game,index) => {
      const players = sortedPlayers(game.players || game.results || []);
      const when = game.finishedAt || game.endedAt || game.createdAt;
      return `<section class="card result-card"><span class="eyebrow" style="color:var(--muted)">GAME ${history.length-index}${when ? ` · ${e(new Date(when).toLocaleDateString(undefined,{month:'short',day:'numeric',year:'numeric'}))}` : ''}</span><h2>${e(game.quizTitle || game.title || game.quiz?.title || 'PartyLine quiz')}</h2><p>${players.length} players · ${game.rounds?.length ?? game.questionCount ?? 0} questions played</p><div class="results-list">${players.slice(0,10).map((player,rank) => `<div class="result-row"><span class="result-rank">${String(rank+1).padStart(2,'0')}</span><span>${e(player.name)}</span><strong>${Number(player.score || 0).toLocaleString()} <small>pts</small></strong></div>`).join('') || '<p class="help-text">No players in this game.</p>'}</div></section>`;
    }).join('')}</div>` : `<section class="card no-results"><div class="empty-icon">${icon('trophy')}</div><h2>Your first champions are waiting.</h2><p>Finish a game and its results will land here.<br>Every completed game is saved on this computer.</p><button class="button primary" data-nav="studio">Head to the studio ${icon('arrow')}</button></section>`}${footer()}`;
  }

  function renderSetup() {
    $('#content').innerHTML = `<div class="page-heading"><div><h1>A good time is on the line<span style="color:var(--orange)">.</span></h1><p>Ordinary phones. Extraordinary competition.</p></div><button class="button secondary" data-nav="studio">Back to the studio ${icon('arrow')}</button></div>${eventCard()}<div class="setup-grid">
      <section class="card setup-card"><span class="eyebrow">01 &middot; YOUR CONNECTION</span><h2>Phone play, at a glance</h2><p>PartyLine uses Telnyx Call Control to welcome your guests and receive their touch-tone answers.</p><div class="setup-status"><span>Telnyx credentials</span><strong id="setup-credentials"></strong></div><div class="setup-status"><span>Signed webhook verification</span><strong id="setup-webhook"></strong></div><div class="setup-status"><span>Phone number</span><strong id="setup-phone"></strong></div><div class="setup-status"><span>Lobby access code</span><strong id="setup-code"></strong></div><div class="setup-status"><span>Phone command failures</span><strong id="setup-failures"></strong></div><div class="setup-status"><span>Browser demo</span><strong id="setup-demo"></strong></div><p class="help-text" style="margin-top:18px">Configured means the local settings are present. Make a real test call after activation to verify the number, public tunnel and webhook together before hosting.</p></section>
      <section class="card setup-card"><span class="eyebrow">02 &middot; MAKE THE CONNECTION</span><h2>Set up your temporary event</h2><p>Already using this number elsewhere? Temporary event mode saves its original assignment, routes calls here only after you activate, and restores that assignment when the event ends. The other application's settings stay unchanged.</p><ol><li>Prepare the game's dedicated Telnyx Call Control application and temporary event configuration.</li><li>Add credentials and event settings to the local <code>.env</code> file using the project README.</li><li>Start the HTTPS tunnel and enter its base URL above.</li><li>Choose a cutoff and explicitly activate when ready. Then open a lobby and place a test call.</li></ol><p>Keep PartyLine and the tunnel running until restoration is confirmed. The README also covers direct phone setup if temporary event mode is unavailable.</p><div class="tip" style="display:flex;margin-top:25px">${icon('bulb')}<div><h3>No number yet? No problem.</h3><p>The demo keypad in Live studio lets you try a complete game before connecting phones.</p></div></div></section>
      <section class="card setup-card"><span class="eyebrow">03 &middot; HOW GUESTS PLAY</span><h2>Call. Settle in. Take a guess.</h2><p>Guests call your number and stay on the line between questions. <span id="setup-guest-code"></span>When a question appears, they press 1, 2, 3 or 4. The first valid answer is final. Correct, quicker answers earn more points; streaks earn a bonus.</p></section>
      <section class="card setup-card"><span class="eyebrow">04 &middot; KEEP IT LOCAL</span><h2>Your host workspace stays here</h2><p>The host dashboard, question editor, uploads and results are available on this computer. The public tunnel accepts only signed phone webhook events. Use the game board on a second screen connected to this computer.</p></section></div>${footer()}`;
    updateSetup();
  }
  function updateSetup() {
    const {status,settings} = state;
    const detail = (selector,text,okay = true) => { $(selector).textContent = text; $(selector).classList.toggle('warn', !okay); };
    detail('#setup-credentials',status.telnyxConfigured ? 'Configured' : 'Setup needed',status.telnyxConfigured);
    detail('#setup-webhook',status.webhookReady ? 'Configured' : 'Setup needed',status.webhookReady);
    detail('#setup-phone',settings.phoneNumber || 'Not configured',Boolean(settings.phoneNumber));
    detail('#setup-code',settings.joinCode || 'Off - open to callers');
    detail('#setup-failures',status.commandFailures > 0 ? `${status.commandFailures} - check terminal/configuration` : 'None recorded',!(status.commandFailures > 0));
    detail('#setup-demo',status.demoEnabled ? 'Available' : 'Disabled',status.demoEnabled);
    $('#setup-guest-code').textContent = settings.joinCode ? `They enter ${settings.joinCode} followed by # to join. ` : '';
    updateEventUI();
  }

  function renderBoard() {
    document.body.classList.add('board-mode');
    if (!state) {
      app.innerHTML = `<div class="board-shell"><div class="board-main board-empty"><h2>Getting the party ready.</h2><p id="loading-message">Connecting to the local game server…</p></div></div>`;
      return;
    }
    const {game,quiz,settings} = state;
    const key = JSON.stringify({phase:game.phase,id:game.id,index:game.questionIndex,quiz,players:['lobby','idle','leaderboard','finished'].includes(game.phase) ? game.players.map(player => ({name:player.name,score:player.score,connected:player.connected})) : null,counts:game.phase === 'reveal' ? game.answerCounts : null,number:settings.phoneNumber,code:settings.joinCode});
    if (key !== boardKey) {
      boardKey = key;
      const q = question();
      let body = '';
      if (game.phase === 'idle' || game.phase === 'lobby') {
        body = `<div class="board-cover"><span class="cover-deco" aria-hidden="true">✳</span><span class="eyebrow">${game.phase === 'lobby' ? 'THE LOBBY IS OPEN · COME ON IN' : 'A LITTLE FRIENDLY COMPETITION'}</span><h1>${e(quiz.title)}</h1><p>${game.phase === 'lobby' ? 'Grab a phone. Bring your best guesses.<br>Your host will start the fun in a moment.' : 'Good questions. Great company.<br>We’ll be getting started soon.'}</p><div class="board-players">${game.players.slice(0,30).map(player => `<span class="board-player-chip">${e(player.name)}</span>`).join('')}</div>${game.players.length > 30 ? `<p class="board-summary">+ ${game.players.length-30} more friendly competitors</p>` : ''}</div>`;
      } else if ((game.phase === 'question' || game.phase === 'reveal') && q) {
        body = `<div class="board-question-head"><div class="board-q-meta">QUESTION <span>${game.questionIndex+1}</span> / ${quiz.questions.length}</div>${game.phase === 'question' ? '<div class="board-timer" data-countdown></div>' : `<span class="board-reveal-label">${icon('check')} THE ANSWER IS IN</span>`}</div><h1 class="board-question">${e(q.text)}</h1>${q.image ? `<div class="board-image-frame"><img src="${e(q.image)}" alt="Quiz question image" id="board-image" style="transform-origin:${q.focusX}% ${q.focusY}%;transform:scale(${game.phase === 'question' ? q.zoom : 1})"></div>` : ''}<div class="board-answer-grid">${q.answers.map((answer,index) => `<div class="board-answer answer-color-${index} ${game.phase === 'reveal' ? q.correctIndex === index ? 'right-answer' : 'wrong-answer' : ''}">${game.phase === 'reveal' ? `<span class="answer-bar" style="width:${game.players.length ? Math.min(100,game.answerCounts[index]/game.players.length*100) : 0}%"></span>` : ''}<span class="answer-digit">${index+1}</span><span class="answer-text">${e(answer)}</span>${game.phase === 'reveal' ? `<span class="answer-tally">${q.correctIndex === index ? '✓ · ' : ''}${game.answerCounts[index] || 0} ${(game.answerCounts[index] || 0) === 1 ? 'answer' : 'answers'}</span>` : ''}</div>`).join('')}</div>${game.phase === 'question' ? '<div class="board-progress"><div data-time-progress></div></div>' : ''}<div class="board-question-footer"><span>${game.phase === 'question' ? 'Press 1, 2, 3 or 4 on your phone.' : 'Fast thinking. Friendly competition.'}</span><span id="board-answer-count"></span></div>`;
      } else if (game.phase === 'leaderboard') {
        body = `<div class="board-leader-heading"><span class="eyebrow">A LITTLE HEALTHY COMPETITION</span><h1>The leaderboard<span style="color:var(--lime)">.</span></h1><p>${game.questionIndex+1} of ${quiz.questions.length} questions played. Anything can happen.</p></div><div class="board-leaders">${sortedPlayers().slice(0,7).map((player,index) => `<div class="board-leader" style="animation-delay:${index*60}ms"><span class="rank">${String(index+1).padStart(2,'0')}</span><span class="name">${e(player.name)}</span><span class="score">${player.score.toLocaleString()} <small>PTS</small></span></div>`).join('') || '<p class="board-empty">The first players will appear here.</p>'}</div>`;
      } else {
        const players = sortedPlayers();
        body = `<div class="board-leader-heading"><span class="eyebrow">THE GUESSES. THE GLORY. THE GOOD TIMES.</span><h1>A round of applause<span style="color:var(--lime)">!</span></h1><p>Thanks for playing ${e(quiz.title)}.</p></div>${players.length ? `<div class="podium">${[1,0,2].filter(index => players[index]).map(index => `<div class="podium-item ${index === 0 ? 'first' : index === 2 ? 'third' : 'second'}" style="animation-delay:${index*100}ms">${index === 0 ? '<div class="podium-crown" aria-hidden="true">♛</div>' : ''}<div class="podium-name">${e(players[index].name)}</div><div class="podium-score">${players[index].score.toLocaleString()} points</div><div class="podium-block">${index+1}</div></div>`).join('')}</div><p class="board-summary">${players.length} players. One great time together.</p>` : '<p class="board-empty">The next round has your name on it.</p>'}`;
      }
      app.innerHTML = `<div class="board-shell"><div id="board-offline" class="board-connection-error" hidden>Connection interrupted. Reconnecting to your local game server…</div><header class="board-top"><div class="brand">${brand}</div><div class="board-top-right"><span class="board-status"><span class="status-dot"></span><span>${e(phaseLabels[game.phase])}</span></span><button class="icon-button" data-fullscreen title="Toggle full screen" aria-label="Toggle full screen">${icon('full')}</button></div></header><main class="board-main">${body}</main><footer class="board-join"><div class="board-join-main"><div class="board-phone-icon">${icon('phone')}</div><div><span class="eyebrow">${settings.phoneNumber ? 'CALL IN. JOIN THE FUN.' : 'PHONE PLAY'}</span><div class="board-number">${e(settings.phoneNumber || 'Setup needed')}</div></div></div><p>${settings.joinCode ? `Enter <strong>${e(settings.joinCode)}#</strong> to join. ` : ''}${settings.phoneNumber ? 'Stay on the line between questions.<br>Answer with the <strong>1, 2, 3, 4</strong> keys on your phone.' : 'Your host can connect a phone number in Setup.<br>Demo players can join from the host’s keypad.'}</p></footer></div>`;
    }
    if ($('#board-answer-count')) $('#board-answer-count').textContent = `${game.answeredCount} / ${game.players.length} answered`;
    if ($('#board-offline')) $('#board-offline').hidden = online;
    updateTimer();
  }

  function updateTimer() {
    if (!state || state.game.phase !== 'question') return;
    const seconds = remaining();
    document.querySelectorAll('[data-countdown]').forEach(node => { node.textContent = seconds; node.classList.toggle('urgent', seconds <= 5); });
    const duration = Math.max(1, Number(state.game.endsAt) - Number(state.game.startedAt));
    const fraction = Math.max(0, Math.min(1, (Number(state.game.endsAt) - Date.now() - clockOffset) / duration));
    const progress = $('[data-time-progress]');
    if (progress) progress.style.width = `${fraction*100}%`;
    const image = $('#board-image');
    if (image && question()) image.style.transform = `scale(${1 + (question().zoom-1)*fraction})`;
  }

  async function refresh() {
    if (pollBusy) return;
    pollBusy = true;
    const eventVersion = eventMutationVersion;
    try {
      const response = await fetch('/api/state', {cache:'no-store',signal:AbortSignal.timeout(8000)});
      if (!response.ok) throw new Error(`Server returned ${response.status}.`);
      const next = await response.json();
      const first = !state;
      const previousHistory = JSON.stringify(state?.history);
      if (eventVersion !== eventMutationVersion && state?.status.event) next.status.event = state.status.event;
      else if (next.status.event) eventUnconfirmed = false;
      state = next;
      online = true;
      clockOffset = state.serverNow - Date.now();
      if (isBoard) renderBoard();
      else {
        if (first) renderView();
        else if (view === 'studio') updateStudio();
        else if (view === 'results' && previousHistory !== JSON.stringify(state.history)) renderResults();
        else if (view === 'setup') updateSetup();
        else if (view === 'editor') {
          $('#editor-fields').disabled = liveGame() || busy;
          $('#save-quiz').disabled = liveGame() || busy;
          $('#editor-lock').hidden = !liveGame();
          $('[data-editor-action="add"]').disabled = liveGame() || busy;
        }
      }
    } catch (error) {
      online = false;
      if ($('#loading-message')) $('#loading-message').textContent = 'Couldn’t reach the local server. Start PartyLine, then leave this page open — we’ll reconnect automatically.';
      if ($('#board-offline')) $('#board-offline').hidden = false;
    } finally {
      pollBusy = false;
      const connection = $('#connection');
      if (connection) { connection.classList.toggle('offline', !online); $('span:last-child', connection).textContent = online ? 'Local server connected' : 'Reconnecting to server'; }
      if (!isBoard && state && ['studio','setup'].includes(view)) updateEventUI();
    }
  }

  async function navigate(next, index) {
    if (busy) { toast('Just a moment — finishing your last action.'); return; }
    if (next === view && index === undefined) return;
    if (view === 'editor' && dirty && !window.confirm('Leave the editor with unsaved changes? Your changes will remain in this tab until you reload.')) return;
    if (next === 'editor' && !dirty) draft = cloneQuiz(state.quiz);
    view = next;
    if (index !== undefined) selectedQuestion = index;
    renderView();
    window.scrollTo({top:0,behavior:'instant'});
  }

  async function eventAction(action) {
    const event = eventState();
    if (eventBusy || eventUnconfirmed || !online || !event.managed || ['activating','restoring'].includes(event.phase)) return;
    let payload = {action};
    if (action === 'activate') {
      if (!['disabled','restored'].includes(event.phase)) return;
      try {
        let url;
        try { url = new URL(eventForm.publicUrl.trim()); } catch { throw new Error('Enter the public HTTPS tunnel base URL.'); }
        if (url.protocol !== 'https:' || url.username || url.password || url.search || url.hash || url.pathname !== '/') throw new Error('Use a public HTTPS tunnel base URL, without a path, credentials or query.');
        payload = {action,publicUrl:url.origin,endsAt:cutoffISO(eventForm.endsLocal)};
      } catch (error) { toast(error.message,true); return; }
      if (!window.confirm(`Activate this phone line until ${formatCutoff(payload.endsAt)}? Incoming calls will temporarily go to this game. End event restores the saved original number assignment.`)) return;
    } else if (action === 'restore') {
      if (!['active','attention'].includes(event.phase)) return;
      if (!window.confirm('End the phone event and restore the original number assignment? New incoming calls will return to the original application. This is separate from ending a quiz.')) return;
    } else return;
    eventBusy = true;
    eventMutationVersion++;
    updateEventUI();
    try {
      const result = await api('/api/event',payload);
      eventMutationVersion++;
      if (result.event) state.status.event = result.event;
      toast(action === 'activate' ? 'Activation requested. Watch the event status for confirmation.' : 'Restoration requested. Keep PartyLine running until it is confirmed.');
      await refresh();
    } catch (error) { eventMutationVersion++; eventUnconfirmed = true; toast(error.message,true); await refresh(); }
    finally { eventBusy = false; if (['studio','setup'].includes(view)) updateEventUI(); }
  }

  async function gameAction(action) {
    if (busy) return;
    let joinCode;
    if (action === 'lobby') {
      const dialog = $('#confirm-dialog');
      $('#lobby-code').value = state.settings.joinCode || '';
      const answer = await new Promise(resolve => { dialog.returnValue = ''; dialog.addEventListener('close', () => resolve(dialog.returnValue), {once:true}); dialog.showModal(); });
      if (answer !== 'confirm') return;
      joinCode = $('#lobby-code').value.trim();
    }
    if (action === 'finish' && state.game.phase !== 'leaderboard' && !window.confirm('Finish this game now? The current results will be saved.')) return;
    busy = true;
    if (view === 'studio') updateStudio();
    try {
      if (dirty && action === 'lobby') toast('Starting with the saved quiz. Your unsaved draft is still in the editor.');
      await api('/api/game', {action,...(joinCode !== undefined ? {joinCode} : {})});
      await refresh();
    } catch (error) { toast(error.message, true); }
    finally { busy = false; if (view === 'studio') updateStudio(); }
  }

  async function saveQuiz() {
    if (busy || liveGame()) return;
    if (!draft.title.trim()) { toast('Give your quiz a title before saving.', true); $('#quiz-title').focus(); return; }
    const invalid = draft.questions.findIndex(q => !q.text.trim() || q.answers.some(answer => !answer.trim()));
    if (invalid >= 0) { selectedQuestion = invalid; renderEditor(); toast(`Question ${invalid+1} needs a question and all four answers.`, true); return; }
    busy = true;
    $('#editor-fields').disabled = true;
    $('#save-quiz').disabled = true;
    try { const result = await api('/api/quiz', draft, 'PUT'); draft = cloneQuiz(result.quiz); state.quiz = cloneQuiz(result.quiz); dirty = false; await refresh(); toast('Quiz saved. Ready for its big moment.'); }
    catch (error) { toast(error.message, true); }
    finally { busy = false; renderEditor(); }
  }

  function editorAction(action) {
    if (liveGame() || busy) return;
    if (action === 'upload') { $('#image-upload').click(); return; }
    if (action === 'add') { if (draft.questions.length >= 100) { toast('One quiz can have up to 100 questions.',true); return; } draft.questions.push({id:crypto.randomUUID(),text:'',answers:['','','',''],correctIndex:0,seconds:20,image:null,zoom:3,focusX:50,focusY:50}); selectedQuestion = draft.questions.length-1; }
    if (action === 'delete') { if (draft.questions.length < 2 || !window.confirm('Delete this question from your draft? Save the quiz to make this change permanent.')) return; draft.questions.splice(selectedQuestion,1); selectedQuestion = Math.max(0,selectedQuestion-1); }
    if (action === 'up' || action === 'down') { const target = selectedQuestion + (action === 'up' ? -1 : 1); if (!draft.questions[target]) return; [draft.questions[selectedQuestion],draft.questions[target]] = [draft.questions[target],draft.questions[selectedQuestion]]; selectedQuestion = target; }
    if (action === 'remove-image') draft.questions[selectedQuestion].image = null;
    markDirty();
    renderEditor();
    if (action === 'add') $('#question-text').focus();
  }

  async function uploadImage(file) {
    if (!file || busy || liveGame()) return;
    if (!['image/jpeg','image/png','image/webp','image/gif'].includes(file.type)) { toast('Choose a JPG, PNG, WebP or GIF image.',true); return; }
    if (file.size > 8*1024*1024) { toast('That image is too large. Choose one under 8 MB.',true); return; }
    const target = draft.questions[selectedQuestion];
    busy = true;
    $('#editor-fields').disabled = true;
    $('#save-quiz').disabled = true;
    try {
      const data = await new Promise((resolve,reject) => { const reader = new FileReader(); reader.onload = () => resolve(String(reader.result).split(',')[1]); reader.onerror = () => reject(new Error('Couldn’t read that image. Try another file.')); reader.readAsDataURL(file); });
      const result = await api('/api/upload',{name:file.name,type:file.type,data});
      target.image = result.url;
      markDirty();
      toast('Image added. Save your quiz to keep it.');
    } catch(error) { toast(error.message,true); }
    finally { busy = false; renderEditor(); }
  }

  function beginRename(id) {
    const player = state.game.players.find(item => item.id === id);
    const row = [...document.querySelectorAll('[data-player]')].find(item => item.dataset.player === id);
    if (!player || !row) return;
    const name = $('.player-name',row);
    const input = document.createElement('input');
    input.className = 'rename-input'; input.value = player.name; input.maxLength = 40; input.setAttribute('aria-label','Player name; press Enter to save, Escape to cancel');
    name.replaceWith(input); input.focus(); input.select();
    let done = false;
    const finish = async save => { if (done) return; done = true; const value = input.value.trim(); input.disabled = true; if (save && value && value !== player.name) { try { await api('/api/player',{id,name:value}); await refresh(); } catch(error) { toast(error.message,true); } } input.blur(); updateStudio(); };
    input.addEventListener('keydown', event => { if (event.key === 'Enter') { event.preventDefault(); finish(true); } if (event.key === 'Escape') finish(false); });
    input.addEventListener('blur', () => finish(true));
  }

  document.addEventListener('click', async event => {
    const nav = event.target.closest('[data-nav]');
    if (nav && state) { event.preventDefault(); navigate(nav.dataset.nav); return; }
    const eventButton = event.target.closest('[data-event-action]');
    if (eventButton) { eventAction(eventButton.dataset.eventAction); return; }
    const action = event.target.closest('[data-action]');
    if (action) { gameAction(action.dataset.action); return; }
    const edit = event.target.closest('[data-edit-question]');
    if (edit) { navigate('editor',Number(edit.dataset.editQuestion)); return; }
    const questionButton = event.target.closest('[data-question]');
    if (questionButton) { if (!busy) { selectedQuestion = Number(questionButton.dataset.question); renderEditor(); } return; }
    const editAction = event.target.closest('[data-editor-action]');
    if (editAction) { editorAction(editAction.dataset.editorAction); return; }
    if (event.target.closest('#save-quiz')) { saveQuiz(); return; }
    const rename = event.target.closest('[data-rename]');
    if (rename) { beginRename(rename.dataset.rename); return; }
    const answer = event.target.closest('[data-demo-answer]');
    if (answer && !busy) {
      busy = true; updateDemo();
      try { await api('/api/demo/answer',{playerId:demoPlayer,answer:Number(answer.dataset.demoAnswer)}); await refresh(); toast('Answer locked in!'); } catch(error) { toast(error.message,true); }
      finally { busy = false; updateDemo(); }
      return;
    }
    if (event.target.closest('[data-demo-disconnect]') && demoPlayer && !busy) {
      busy = true;
      try { await api('/api/demo/disconnect',{playerId:demoPlayer}); await refresh(); toast('Demo player disconnected.'); } catch(error) { toast(error.message,true); }
      finally { busy = false; updateDemo(); }
    }
    if (event.target.closest('[data-fullscreen]')) {
      try { if (document.fullscreenElement) await document.exitFullscreen(); else await document.documentElement.requestFullscreen(); } catch { toast('Full screen isn’t available here. Try your browser’s full screen shortcut.'); }
    }
  });

  document.addEventListener('input', event => {
    const node = event.target;
    if (node.dataset.eventField) { eventForm[node.dataset.eventField] = node.value; if (node.dataset.eventField === 'endsLocal') eventForm.cutoffTouched = true; }
    if (node.dataset.quizField) { draft[node.dataset.quizField] = node.value; markDirty(); }
    if (node.dataset.qField) {
      const key = node.dataset.qField;
      draft.questions[selectedQuestion][key] = key === 'text' ? node.value : Number(node.value);
      markDirty();
      if (['zoom','focusX','focusY'].includes(key)) {
        const output = $(key === 'zoom' ? '#zoom-value' : key === 'focusX' ? '#focus-x-value' : '#focus-y-value');
        output.textContent = `${node.value}${key === 'zoom' ? '×' : '%'}`;
        previewImageFocus();
      }
      if (key === 'text') $('.question-item.selected strong').textContent = node.value || 'Untitled question';
    }
    if (node.dataset.answer !== undefined) { draft.questions[selectedQuestion].answers[Number(node.dataset.answer)] = node.value; markDirty(); }
    if (node.name === 'correct-answer') { draft.questions[selectedQuestion].correctIndex = Number(node.value); markDirty(); }
  });
  document.addEventListener('change', event => {
    if (event.target.id === 'image-upload') uploadImage(event.target.files[0]);
    if (event.target.id === 'demo-select') { rememberDemo(event.target.value); updateDemo(); }
  });
  document.addEventListener('submit', async event => {
    if (event.target.id === 'event-form') { event.preventDefault(); eventAction('activate'); return; }
    if (event.target.id === 'editor-form') { event.preventDefault(); return; }
    if (event.target.id !== 'demo-join') return;
    event.preventDefault();
    if (busy || !state.status.demoEnabled) return;
    const name = $('#demo-name').value.trim();
    if (!name) { $('#demo-name').focus(); return; }
    busy = true; updateDemo();
    try { const result = await api('/api/demo/join',{name}); rememberDemo(result.playerId); $('#demo-name').value = ''; await refresh(); toast(`${name} is on the line!`); }
    catch(error) { toast(error.message,true); }
    finally { busy = false; updateDemo(); }
  });
  window.addEventListener('beforeunload', event => { if (dirty) { event.preventDefault(); event.returnValue = ''; } });
  if (isBoard) renderBoard(); else renderShell();
  refresh();
  setInterval(refresh,500);
  setInterval(updateTimer,100);
})();
