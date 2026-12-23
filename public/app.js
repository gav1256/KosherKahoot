'use strict';

(() => {
  const $ = (selector, root = document) => root.querySelector(selector);
  const setHTML = (node, html) => { if (node.dataset.rendered !== html) { node.innerHTML = html; node.dataset.rendered = html; } };
  const app = $('#app');
  const isBoard = /(^|\/)board$/.test(location.pathname.replace(/\/$/, ''));
  const e = value => String(value ?? '').replace(/[&<>"']/g, char => ({'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'}[char]));
  // Interface language: the site's main language (lang.js), else the old he/en setting.
  const LOCALES = ['he','en','yi','fr'];
  let locale = 'he';
  try { const saved = localStorage.getItem('partyline-locale'); if (saved === 'he' || saved === 'en') locale = saved; } catch { /* Language preference is optional. */ }
  if (LOCALES.includes(window.KPLang?.primary)) locale = window.KPLang.primary;
  const rtlLocale = () => locale === 'he' || locale === 'yi';
  const heLike = () => locale === 'he' || locale === 'yi';
  const t = (key, values) => globalThis.PartyLineI18n.translate(locale,key,values);
  const h = (key, values) => e(t(key,values));
  const isolate = (value, direction = 'auto') => `<bdi dir="${direction}">${e(value)}</bdi>`;
  // Hebrew leads; a language left blank in the editor is simply not shown.
  const paired = (english, hebrew) => { const he = String(hebrew ?? '').trim(), en = String(english ?? '').trim(); return `<span class="bilingual">${he ? `<span class="lang-he" lang="he" dir="rtl">${e(he)}</span>` : ''}${en && en !== he ? `<span class="lang-en" lang="en" dir="ltr">${e(en)}</span>` : ''}</span>`; };
  // Quiz text in the game's two languages (set in the quiz workshop), first one on top.
  const gameLanguages = () => { const l = state?.game?.quiz?.languages || state?.quiz?.languages; return Array.isArray(l) && (l.length === 1 || l.length === 2) ? l : ['he','en']; };
  const langText = (f, lang) => String((lang === 'he' ? f.he || f.yi : lang === 'yi' ? f.yi || f.he : lang === 'fr' ? f.fr || f.en : f.en || f.fr) ?? '').trim();
  const qp = f => { const out = []; for (const lang of gameLanguages()) { const text = langText(f, lang), rtl = lang === 'he' || lang === 'yi'; if (text && !out.some(x => x.text === text)) out.push({ lang, text, rtl }); } return `<span class="bilingual">${out.map(x => `<span class="${x.rtl ? 'lang-he' : 'lang-en'}" lang="${x.lang}" dir="${x.rtl ? 'rtl' : 'ltr'}">${e(x.text)}</span>`).join('')}</span>`; };
  const qpTitle = quiz => qp({ en: quiz.title, he: quiz.titleHe, yi: quiz.titleYi, fr: quiz.titleFr });
  const qpText = q => qp({ en: q.text, he: q.textHe, yi: q.textYi, fr: q.textFr });
  const qpAnswer = (q, i) => qp({ en: q.answers[i], he: q.answersHe?.[i], yi: q.answersYi?.[i], fr: q.answersFr?.[i] });
  const number = value => Number(value || 0).toLocaleString(locale === 'fr' ? 'fr-FR' : heLike() ? 'he-IL' : 'en-US');
  const LOCALE_NAMES = { he:'עברית', en:'English', yi:'ייִדיש', fr:'Français' };
  const languageToggle = () => `<div class="language-toggle" role="group" aria-label="${h('Interface language')}">${LOCALES.map(code => `<button type="button" data-locale="${code}" lang="${code}" dir="${code === 'he' || code === 'yi' ? 'rtl' : 'ltr'}" aria-pressed="${locale === code}">${LOCALE_NAMES[code]}</button>`).join('')}</div>`;
  function serverText(message) { return locale !== 'en' && !globalThis.PartyLineI18n.has(message, locale) ? t('Service message in English: {message}',{message}) : t(message); }
  function toastError(error) { toast(error.server ? serverText(error.message) : ['TypeError','AbortError','TimeoutError'].includes(error.name) ? t('Could not reach the local server. Check the connection and try again.') : t(error.message),true); }
  const cloudMode = Boolean(window.KK_CLOUD);
  function applyLocale() {
    document.documentElement.lang = locale; document.documentElement.dir = rtlLocale() ? 'rtl' : 'ltr';
    document.title = cloudMode ? `${state?.cloud?.titleHe || state?.cloud?.title || 'קו פופ!'} · KavPop!` : t('Rosenthal Channukah - A little friendly competition.');
    $('#confirm-dialog').innerHTML = `<form method="dialog"><span class="eyebrow">${h('A FRESH START')}</span><h2>${h('Open a new lobby?')}</h2><p>${h('This starts a new game and clears the current scores. Your completed games stay in Results.')}</p>${cloudMode ? `<p class="help-text">${h('Each new lobby gets a new random join code.')}</p>` : `<div class="field" style="margin:20px 0 0"><label class="field-label" for="lobby-code">${h('Phone access code')} <span>${h('Optional')}</span></label><input id="lobby-code" class="input" dir="ltr" inputmode="numeric" pattern="[0-9]{0,8}" maxlength="8" autocomplete="off" placeholder="${h('Leave blank for open access')}"><p class="help-text">${h('Use up to 8 digits. Phone guests enter the code followed by #.')}</p></div>`}<div class="dialog-actions"><button class="button secondary" value="cancel">${h('Keep this game')}</button><button class="button primary" value="confirm">${h('Open new lobby')}</button></div></form>`;
  }
  function changeLocale(next) {
    if (!LOCALES.includes(next) || next === locale) return;
    locale = next; try { localStorage.setItem('partyline-locale',locale); } catch { /* Keep the current tab preference. */ }
    window.KPLang?.setPrimary(locale);
    applyLocale(); $('#toast').hidden = true; boardKey = '';
    if (isBoard) renderBoard(); else renderShell();
  }

  const reactionSeen = new Map();
  function avatarFor(player) {
    return Number.isInteger(player.avatar)&&player.avatar>=0&&player.avatar<200?player.avatar:null;
  }
  function reactionFor(player) { return ['reveal','leaderboard','finished'].includes(state?.game.phase)&&['fast','happy','sad','wrong'].includes(player.reaction)?player.reaction:'idle'; }
  function reactionText(reaction) { return t(({fast:'Fast and correct!',happy:'Correct answer!',sad:'Streak ended. Ready for a comeback?',wrong:'Not this time - next one!',idle:'Ready for the next question.'})[reaction]||'Ready for the next question.'); }
  const festivalSeen=new Map();
  function effectDelay(key) {
    if(!festivalSeen.has(key))festivalSeen.set(key,Date.now());
    if(festivalSeen.size>500)festivalSeen.delete(festivalSeen.keys().next().value);
    return -Math.min(60,(Date.now()-festivalSeen.get(key))/1000);
  }
  function festivalMoment(player) {
    if(!['reveal','leaderboard','finished'].includes(state?.game.phase)||state?.animalChoices?.theme==='animals')return null;
    const type=player.festivalBonus===800?'eight':player.streak===1&&['fast','happy'].includes(reactionFor(player))?'first':null;
    return type?{type,delay:effectDelay(`${state.game.id}:${state.game.questionIndex}:${player.id||player.name}:festival-${type}`)}:null;
  }
  function motionVariant(player) {
    let seed=0;for(const char of `${state?.game.id}:${state?.game.questionIndex}:${player.id||player.avatar||player.name}`)seed=(Math.imul(seed,31)+char.charCodeAt(0))>>>0;
    return seed%3;
  }
  function oilJugHTML() {
    return '<span class="festival-oil-scene" aria-hidden="true"><svg class="festival-oil-jug" viewBox="0 0 60 60"><path d="M39 22q18-4 15 11-2 11-15 8" fill="none" stroke="#4d7ed8" stroke-width="5"/><path d="m21 21-11-8-5 7 15 11" fill="#d7ecff" stroke="#356cc7" stroke-width="2.5" stroke-linejoin="round"/><path d="M22 17h15v9q10 7 7 20-2 9-16 9-15-1-17-11-2-10 11-18Z" fill="#e8f3ff" stroke="#356cc7" stroke-width="2.5"/><path d="M19 37q12 4 24 0" stroke="#8ab8f0" stroke-width="5" fill="none"/><path d="m21 17 16 0" stroke="#356cc7" stroke-width="4" stroke-linecap="round"/><ellipse cx="29" cy="44" rx="4" ry="3" fill="#8daeee"/></svg><span class="festival-oil-stream"></span></span>';
  }
  function rivalryPair(players=sortedPlayers().slice(0,7)) {
    let best=null;
    for(let i=1;i<players.length;i++){
      const a=players[i-1],b=players[i];if(a.score<=0||b.score<=0||avatarFor(a)===null||avatarFor(b)===null)continue;
      const first=globalThis.PartyCharacters.describe(avatarFor(a),'en').costume,second=globalThis.PartyCharacters.describe(avatarFor(b),'en').costume;
      const gap=Math.abs(a.score-b.score);if(!first||!second||first===second||gap>150)continue;
      if(!best||gap<best.gap)best={a,b,gap};
    }
    return best;
  }
  function leaderboardRivalry() {
    if(state?.game.phase!=='leaderboard')return '';
    const pair=rivalryPair();if(!pair)return '';
    const delay=effectDelay(`${state.game.id}:${state.game.questionIndex}:rivalry`);
    return `<section class="leaderboard-rivalry" style="--rivalry-delay:${delay}s;--character-delay:${delay}s" aria-label="${h('A friendly shield bump!')}"><p>${h('So close! Shield bump!')}</p><div class="rivalry-stage"><div class="rivalry-actor rivalry-left"><span>${globalThis.PartyCharacters.html(avatarFor(pair.a),'idle',pair.a.streak||0)}</span>${isolate(pair.a.name)}</div><i class="rivalry-spark" aria-hidden="true"></i><div class="rivalry-actor rivalry-right"><span>${globalThis.PartyCharacters.html(avatarFor(pair.b),'idle',pair.b.streak||0)}</span>${isolate(pair.b.name)}</div></div></section>`;
  }

  function answerCandlePlayers() {
    if(state?.game.phase!=='reveal')return [];
    const submitted=state.game.players.filter(player=>player.answered===true&&avatarFor(player)!==null);
    const priority=player=>player.festivalBonus===800?1000:player.streak===1?900:Math.min(80,player.streak||0)*10+(player.reaction==='fast'?1:0);
    const stable=(a,b)=>String(a.id||a.name).localeCompare(String(b.id||b.name));
    const correct=submitted.filter(player=>['fast','happy'].includes(player.reaction)&&player.streak>0).sort((a,b)=>priority(b)-priority(a)||stable(a,b));
    const wrong=submitted.filter(player=>['wrong','sad'].includes(player.reaction)).sort((a,b)=>Number(b.reaction==='sad')-Number(a.reaction==='sad')||stable(a,b))[0];
    return [...correct.slice(0,wrong?3:4),...(wrong?[wrong]:[])];
  }
  function answerMenorah(player,correct) {
    const count=correct?Math.max(0,Math.min(8,Math.floor(player.streak||0))):0;
    const svg=globalThis.PartyCharacters.menorah(count);
    if(!correct||player.streak>8||count===0)return svg;
    let candle=0;
    return svg.replace(/class="menorah-candle(?:\s+[^"]*)?"/g,classes=>++candle===count?classes.slice(0,-1)+' answer-new-candle"':classes);
  }
  function answerCandlePopups() {
    const players=answerCandlePlayers();if(!players.length)return '';
    return '<section class="answer-candle-popups" role="status" aria-live="polite" aria-label="'+h('Answer candles')+'">'+players.map(player=>{
      const correct=['fast','happy'].includes(player.reaction),outcome=correct?'correct':'wrong';
      const delay=effectDelay(state.game.id+':'+state.game.questionIndex+':'+player.id+':answer-candle-'+outcome);
      const status=correct?player.festivalBonus===800?h('+{points} Menorah Bonus!',{points:800}):player.streak===1?h('First candle lit!'):h('Correct! {count} in a row.',{count:player.streak}):h(player.reaction==='sad'?'Streak reset. Next candle coming!':'Not this time - next one!');
      return '<article class="answer-candle-popup answer-candle-'+outcome+'" style="--answer-pop-delay:'+delay+'s;--character-delay:'+delay+'s"><div class="answer-popup-person"><span class="answer-popup-avatar motion-variant-'+motionVariant(player)+'">'+globalThis.PartyCharacters.html(avatarFor(player),player.reaction,player.streak||0)+'</span><div><strong class="answer-popup-name" title="'+e(player.name)+'">'+isolate(player.name)+'</strong><span class="answer-popup-status">'+status+'</span></div></div><div class="answer-popup-menorah">'+answerMenorah(player,correct)+(!correct?'<span class="answer-candle-puff" aria-hidden="true"><i></i><i></i><i></i></span>':'')+'</div></article>';
    }).join('')+'</section>';
  }
  function playerCharacter(player,forcedReaction) {
    const reaction=forcedReaction||reactionFor(player);let delay=0;
    if(reaction!=='idle'){
      const key=`${state?.game.id}:${state?.game.questionIndex}:${player.id||player.name}:${reaction}`;
      if(!reactionSeen.has(key))reactionSeen.set(key,Date.now());
      delay=-Math.min(60,(Date.now()-reactionSeen.get(key))/1000);
      if(reactionSeen.size>500)reactionSeen.delete(reactionSeen.keys().next().value);
    }
    const moment=festivalMoment(player);
    return `<span class="character-presentation motion-variant-${motionVariant(player)} ${moment?moment.type==='eight'?'festival-eight-hop':'festival-first-light':''}" style="--character-delay:${delay}s;--festival-delay:${moment?.delay||0}s">${globalThis.PartyCharacters.html(avatarFor(player),reaction,player.streak||0)}</span>`;
  }

  function streakBadge(streak,player) {
    if(!(streak>0))return '';
    const menorah=typeof globalThis.PartyCharacters.menorah==='function'?globalThis.PartyCharacters.menorah(streak):'';
    const moment=player?festivalMoment(player):null;
    return `<span class="streak-badge${streak>=8?' festival-streak-complete':''} ${moment?'moment-'+moment.type:''}" style="--festival-delay:${moment?.delay||0}s" title="${h('Consecutive correct answers')}"><span class="streak-menorah">${menorah}</span><span>${h('{count} streak',{count:streak})}</span></span>`;
  }
  function festivalBonusHTML(player) {
    const moment=festivalMoment(player);if(!moment)return '';
    if(moment.type==='first')return `<span class="festival-first-message moment-first" style="--festival-delay:${moment.delay}s" role="status">${h('First candle lit!')}</span>`;
    return `<span class="festival-bonus moment-eight" style="--festival-delay:${moment.delay}s" role="status">${oilJugHTML()}<span>${h('+{points} Menorah Bonus!',{points:800})}</span></span>`;
  }
  function podiumCharacter(player,rank) {
    const medals=['gold','silver','bronze'];const labels=['Gold medal character','Silver medal character','Bronze medal character'];
    return `<div class="podium-character human-podium"><span class="podium-medal medal-${medals[rank]}" aria-hidden="true">${rank+1}</span><div class="medal-character">${playerCharacter({...player,streak:0,festivalBonus:0},'happy')}</div>${globalThis.PartyCharacters.theme==='hanukkah'&&player.streak>0&&typeof globalThis.PartyCharacters.menorah==='function'?`<span class="podium-menorah" aria-hidden="true">${globalThis.PartyCharacters.menorah(player.streak)}</span>`:''}<span class="sr-only">${h(labels[rank])}</span></div>`;
  }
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
  const festivalMark = '<svg viewBox="0 0 32 32" aria-hidden="true"><path d="M16 5v22M10 28h12M4 11v4q0 9 12 9t12-9v-4M7 11v4q0 6 9 6t9-6v-4M10 11v4q0 3 6 3t6-3v-4M13 11v4h6v-4"/><path class="candle-flames" d="M4 7V6m3 1V6m3 1V6m3 1V6m3-3V2m3 5V6m3 1V6m3 1V6m3 1V6"/></svg>';
  const brand = cloudMode ? `<span class="brand-mark">${festivalMark}</span><span class="brand-text"><span class="kp-logo kp-small"><span class="kp-he" lang="he">קו <b>פופ<i>!</i></b></span><span class="kp-en" lang="en"><bdi>Kav<b>Pop<i>!</i></b></bdi></span></span></span>` : `<span class="brand-mark">${festivalMark}</span><span class="brand-text"><span>Rosenthal</span> <span>Channukah</span></span>`;
  const phaseLabels = {idle:'Ready when you are', lobby:'Lobby is open', question:'Question in play', reveal:'Answers revealed', leaderboard:'Leaderboard', finished:'That’s a wrap!'};
  const viewLabels = {studio:'Live studio', editor:'Quiz workshop', results:'Results', setup:'Phone setup'};
  let state = null;
  let view = 'studio';
  let online = false;
  let busy = false;
  let pollBusy = false;
  let clockOffset = 0;
  let draft = null, draftBase = '';
  // The editor's copy of the quiz; draftBase remembers the saved quiz it came from.
  // An empty quiz (a new game) opens with one blank question ready to fill in.
  // A question can have more than one right answer (correctIndexes); older ones have only correctIndex.
  const rightAnswers = q => Array.isArray(q?.correctIndexes) && q.correctIndexes.length ? q.correctIndexes : [q?.correctIndex];
  const isRight = (q, index) => rightAnswers(q).includes(index);
  const setRight = (q, list) => { list = [...new Set(list)].sort((a,b)=>a-b); if (!list.length) list = [0]; q.correctIndex = list[0]; q.correctIndexes = list; };
  const blankQuestion = () => ({id:crypto.randomUUID(),text:'',textHe:'',answers:['','','',''],answersHe:['','','',''],textYi:'',answersYi:['','','',''],textFr:'',answersFr:['','','',''],correctIndex:0,seconds:20,image:null,zoom:3,focusX:50,focusY:50});
  function setDraft(quiz) { draft = cloneQuiz(quiz); if (!draft.questions.length) draft.questions.push(blankQuestion()); draftBase = JSON.stringify(quiz); }
  let openedEmpty = false;
  let translationBusy = false;
  let dirty = false;
  let selectedQuestion = 0;
  let boardKey = '';
  let toastTimer;
  let demoPlayer = '';
  let demoAnimalPlayer = '';
  let demoAnimalGame = null;
  let animalClaimBusy = false;
  const animalSettingsForm = {value:null,touched:false,busy:false};
  const autoForm = {touched:false,busy:false};
  let eventBusy = false;
  let eventUnconfirmed = false;
  let eventMutationVersion = 0;
  let shareBusy = false;
  const shareForm = {publicUrl:'',initialized:false,touched:false};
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

  async function api(path, body, method = 'POST', timeout = 10000) {
    const response = await fetch(path, {method, headers:{'Content-Type':'application/json'}, body:JSON.stringify(body), signal:AbortSignal.timeout(timeout)});
    const result = await response.json().catch(() => ({}));
    if (!response.ok) { const error = new Error(result.error || t('Request failed ({status}).',{status:response.status})); error.server = true; throw error; }
    return result;
  }

  const GAME_LANGS = ['he','yi','en','fr'], LANG_NAME = { he: ['עברית','Hebrew'], yi: ['ייִדיש','Yiddish'], en: ['English','English'], fr: ['Français','French'] };
  // One option of a language dropdown: the language's own name, with its English name under it.
  const langOption = (code, selected) => `<option value="${code}" data-sub="${code === 'en' ? '' : LANG_NAME[code][1]}" lang="${code}" ${selected ? 'selected' : ''}>${LANG_NAME[code][0]}</option>`;
  function languagePickers(list) {
    const [first, second = ''] = list || ['he','en'];
    return `<div class="language-pickers"><label class="language-picker"><span>${h('Main language')}</span><select id="quiz-lang-1" class="input">${GAME_LANGS.map(c => langOption(c, c === first)).join('')}</select></label><label class="language-picker"><span>${h('Second language')}</span><select id="quiz-lang-2" class="input"><option value="" data-sub="${e(t('One language only'))}" ${second ? '' : 'selected'}>—</option>${GAME_LANGS.filter(c => c !== first).map(c => langOption(c, c === second)).join('')}</select></label></div>`;
  }
  function cloneQuiz(quiz) { const copy = JSON.parse(JSON.stringify(quiz)); copy.title ??= ''; copy.titleHe ??= ''; copy.titleYi ??= ''; copy.titleFr ??= ''; copy.questions.forEach(q => { q.text ??= ''; q.textHe ??= ''; q.textYi ??= ''; q.textFr ??= ''; q.answersFr = q.answers.map((_,i) => q.answersFr?.[i] || ''); q.answersHe = q.answers.map((_,i) => q.answersHe?.[i] || ''); q.answersYi = q.answers.map((_,i) => q.answersYi?.[i] || ''); }); return copy; }
  function liveGame() { return state && !['idle', 'finished'].includes(state.game.phase); }
  function sortedPlayers(players = state?.game.players || []) { return [...players].sort((a, b) => b.score - a.score || String(a.name).localeCompare(String(b.name))); }
  function question() { return state?.quiz.questions[state.game.questionIndex] || null; }
  function remaining() { return Math.max(0, Math.ceil(((state?.game.endsAt || 0) - Date.now() - clockOffset) / 1000)); }
  function rememberDemo(id) { demoPlayer = id; if (id) demoPlayers.add(id); try { localStorage.setItem('partyline-demo-player', id); localStorage.setItem('partyline-demo-players', JSON.stringify([...demoPlayers])); } catch { /* Storage is optional. */ } }
  function isDemoPlayer(player) { return player.demo===true||demoPlayers.has(player.id); }

  function availableAnimals() { return [...new Set((state?.animalChoices?.available||[]).filter(id=>Number.isInteger(id)&&id>=0&&id<200))]; }
  function animalWindow() { const seconds=state?.settings.animalChoiceSeconds??state?.animalChoices?.selectionSeconds;return Number.isInteger(seconds)&&seconds>=20&&seconds<=60?seconds:30; }
  function animalStatusHTML(player,compact=false) {
    const avatar=avatarFor(player);
    if(player.animalPending||avatar===null)return `<span class="animal-pending-label">${h(compact?'Choosing...':'Choosing an animal')} ${player.animalChoiceEndsAt?`<bdi data-animal-deadline="${Number(player.animalChoiceEndsAt)}"></bdi>`:''}</span>`;
    const choice=globalThis.PartyCharacters.describe(avatar,locale);
    return `<span class="animal-assigned-label">${compact?'':e(choice.species)+' · '}${h('No. {code}',{code:choice.code})}</span>`;
  }
  function animalSettingsCard() {
    if(animalSettingsForm.value===null)animalSettingsForm.value=animalWindow();
    return `<section class="card animal-settings-card"><div><span class="eyebrow">${h('GAME PREFERENCES')}</span><h2>${h('Time to choose an animal')}</h2><p>${h('Guests choose an available animal after joining. At the deadline, an available animal is assigned automatically. Starting a question assigns any remaining animals early.')}</p></div><form id="animal-settings-form" class="animal-settings-form"><div class="field"><label class="field-label" for="animal-choice-seconds">${h('Character choice')}</label><input id="animal-choice-seconds" class="input" type="number" min="20" max="60" step="1" inputmode="numeric" value="${e(animalSettingsForm.value)}" required><p class="help-text">${h('20-60 seconds. Saved for new games; current deadlines stay unchanged.')}</p></div><button id="animal-settings-save" class="button secondary" type="submit">${icon('save')} ${h('Save choice window')}</button></form><p id="animal-settings-status" class="help-text" role="status"></p></section>`;
  }
  function autoSettings() { const a=state?.settings?.auto||{};return {on:a.on===true,resultsSeconds:Number.isInteger(a.resultsSeconds)?a.resultsSeconds:8,leaderboardSeconds:Number.isInteger(a.leaderboardSeconds)?a.leaderboardSeconds:8}; }
  function autoSettingsCard() {
    const a=autoSettings();
    return `<section class="card animal-settings-card auto-settings-card"><div><span class="eyebrow">${h('GAME PREFERENCES')}</span><h2>${h('Automatic mode')}</h2><p>${h('Off: the host presses Next for results, the leaderboard and the next question. On: the game moves on by itself after the seconds you choose.')}</p></div><form id="auto-settings-form" class="animal-settings-form"><label class="auto-toggle"><input id="auto-on" type="checkbox" ${a.on?'checked':''}> ${h('Run automatically')}</label><div class="field"><label class="field-label" for="auto-results">${h('Seconds on results')}</label><input id="auto-results" class="input" type="number" min="3" max="120" step="1" inputmode="numeric" value="${e(a.resultsSeconds)}" required></div><div class="field"><label class="field-label" for="auto-board">${h('Seconds on leaderboard')}</label><input id="auto-board" class="input" type="number" min="3" max="120" step="1" inputmode="numeric" value="${e(a.leaderboardSeconds)}" required></div><button id="auto-settings-save" class="button secondary" type="submit">${icon('save')} ${h('Save')}</button></form><p id="auto-settings-status" class="help-text" role="status"></p></section>`;
  }
  function updateAutoSettings() {
    if(!$('#auto-settings-save'))return;
    if(!autoForm.touched&&!autoForm.busy){const a=autoSettings();$('#auto-on').checked=a.on;$('#auto-results').value=a.resultsSeconds;$('#auto-board').value=a.leaderboardSeconds;}
    $('#auto-settings-save').disabled=autoForm.busy||!online;
    $('#auto-settings-status').textContent=t(autoSettings().on?'Automatic mode is on.':'Automatic mode is off. The host presses Next.');
  }
  async function saveAutoSettings() {
    if(autoForm.busy||!online)return;
    const auto={on:$('#auto-on').checked,resultsSeconds:Number($('#auto-results').value),leaderboardSeconds:Number($('#auto-board').value)};
    if(![auto.resultsSeconds,auto.leaderboardSeconds].every(n=>Number.isInteger(n)&&n>=3&&n<=120)){toast(t('Seconds on each screen must be a whole number from 3 to 120.'),true);return;}
    autoForm.busy=true;updateAutoSettings();
    try{const result=await api('/api/settings',{auto});state.settings={...state.settings,auto:result.settings?.auto||auto};autoForm.touched=false;await refresh();toast(t('Automatic mode saved.'));}
    catch(error){toastError(error);}
    finally{autoForm.busy=false;if(view==='setup')updateAutoSettings();}
  }
  function updateAnimalSettings() {
    if(!$('#animal-settings-save'))return;
    if(!animalSettingsForm.touched&&!animalSettingsForm.busy){animalSettingsForm.value=animalWindow();$('#animal-choice-seconds').value=animalSettingsForm.value;}
    $('#animal-settings-save').disabled=liveGame()||animalSettingsForm.busy||!online;
    $('#animal-choice-seconds').disabled=liveGame()||animalSettingsForm.busy;
    $('#animal-settings-status').textContent=t(liveGame()?'Finish the current game before changing the animal choice window.':'The selection window applies when guests join the next game.');
  }
  async function saveAnimalSettings() {
    if(liveGame()||animalSettingsForm.busy||!online)return;
    const seconds=Number(animalSettingsForm.value);
    if(!Number.isInteger(seconds)||seconds<20||seconds>60){toast(t('Choose a whole number of seconds from 20 to 60.'),true);$('#animal-choice-seconds').focus();return;}
    animalSettingsForm.busy=true;updateAnimalSettings();
    try{const result=await api('/api/settings',{animalChoiceSeconds:seconds});if(result.settings)state.settings={...state.settings,...result.settings};else state.settings.animalChoiceSeconds=seconds;animalSettingsForm.value=seconds;animalSettingsForm.touched=true;await refresh();toast(t('Animal choice window saved.'));}
    catch(error){toastError(error);}
    finally{animalSettingsForm.busy=false;if(view==='setup')updateAnimalSettings();}
  }
  function animalChoiceGroups(available=availableAnimals(),showAll=false) {
    const count=state?.animalChoices?.count||50,teamOf=id=>Math.floor((id%50)/25);
    const groups=state?.animalChoices?.theme==='animals'
      ? [{key:'animals',title:'Animals',first:1,last:count,available}]
      : [{key:'greek',title:'Greek Soldiers',first:count===50?1:null,last:25,available:available.filter(id=>teamOf(id)===0)},{key:'hashmonayim',title:'Hashmonayim',first:count===50?26:null,last:50,available:available.filter(id=>teamOf(id)===1)}];
    groups.forEach(group=>{group.ids=showAll?[...group.available]:group.available.slice(0,6);});
    if(!showAll){let remaining=12-groups.reduce((total,group)=>total+group.ids.length,0);for(const group of groups){const extra=group.available.slice(group.ids.length,group.ids.length+remaining);group.ids.push(...extra);remaining-=extra.length;}}
    return groups;
  }
  function animalAvailability(board=false) {
    const available=availableAnimals();const pending=state.game.players.filter(player=>player.animalPending||avatarFor(player)===null).length;
    const target=state.game.players.find(player=>player.id===demoAnimalPlayer&&player.animalPending&&isDemoPlayer(player));
    const enabled=!board&&target&&target.connected&&state.game.id&&online&&!animalClaimBusy;
    return `<div class="animal-choice-heading"><div><h3>${h('Available animals')}</h3><p>${h('{available} available - {pending} players choosing',{available:available.length,pending})}</p></div><span class="pill">${h('{count} unique choices',{count:state.animalChoices?.count||50})}</span></div><p class="animal-choice-instructions">${h('Phone callers: after joining, enter the animal number followed by #. When questions start, answer with keys 1-4.')}</p><div class="animal-costume-groups">${animalChoiceGroups(available,board).map(group=>`<section class="animal-costume-group costume-group-${group.key}" aria-labelledby="${board?'board':'host'}-${group.key}-heading"><div class="animal-costume-heading"><h4 id="${board?'board':'host'}-${group.key}-heading">${paired(globalThis.PartyLineI18n.translate('en',group.title),globalThis.PartyLineI18n.translate('he',group.title))}</h4><span>${group.first?h('Codes {first}-{last}',{first:group.first,last:group.last}):''}<small>${h('{count} available',{count:group.available.length})}</small></span></div><div class="animal-choice-grid">${group.ids.map(id=>{const en=globalThis.PartyCharacters.describe(id,'en'),he=globalThis.PartyCharacters.describe(id,'he');const content=`<span class="animal-choice-code"><bdi dir="ltr">${en.code}</bdi></span><span class="animal-choice-art">${globalThis.PartyCharacters.html(id,'idle',0)}</span><span class="animal-choice-name" lang="he" dir="rtl">${e(he.species)}</span><span class="animal-choice-name" lang="en" dir="ltr">${e(en.species)}</span>`;return board?`<div class="animal-choice-tile">${content}</div>`:`<button class="animal-choice-tile" type="button" data-demo-animal="${id}" ${enabled?'':'disabled'} aria-label="${h('Choose {animal} number {code} for the selected demo player',{animal:globalThis.PartyCharacters.describe(id,locale).species,code:en.code})}">${content}</button>`;}).join('')||`<p class="animal-group-empty">${h('No animals left in this group.')}</p>`}</div></section>`).join('')}</div>${!board&&available.length>12?`<p class="help-text">${h('Both groups are shown. More available numbers appear as animals are taken.')}</p>`:''}`;
  }

  function updateAnimalUI() {
    const select=$('#demo-animal-player');if(!select)return;
    if(demoAnimalGame!==state.game.id){demoAnimalGame=state.game.id;demoAnimalPlayer='';}
    const pending=state.game.players.filter(player=>isDemoPlayer(player)&&player.animalPending&&player.connected);
    if(!pending.some(player=>player.id===demoAnimalPlayer))demoAnimalPlayer='';
    const options=`<option value="">${h('Choose a demo player explicitly')}</option>${pending.map(player=>`<option value="${e(player.id)}" dir="auto">${e(player.name)}</option>`).join('')}`;
    if(select.dataset.options!==options){select.innerHTML=options;select.dataset.options=options;}select.value=demoAnimalPlayer;select.disabled=animalClaimBusy;
    setHTML($('#host-animal-availability'),animalAvailability());
    $('#demo-animal-help').textContent=t(!state.game.id?'Open a lobby before choosing animals.':demoAnimalPlayer?'Click an available animal for the selected demo player.':'Select a pending demo player above to enable the animal tiles. Other guests choose on their own phone.');
    updateAnimalCountdowns();
  }
  async function chooseDemoAnimal(avatar) {
    if(animalClaimBusy||!online)return;
    const player=state.game.players.find(item=>item.id===demoAnimalPlayer&&item.animalPending&&item.connected&&isDemoPlayer(item));
    if(!player||!state.game.id){toast(t('Select a pending demo player before choosing an animal.'),true);return;}
    if(!availableAnimals().includes(avatar)){toast(t('That animal is no longer available. Choose another.'),true);await refresh();return;}
    const payload={playerId:player.id,avatar,gameId:state.game.id};animalClaimBusy=true;updateAnimalUI();
    try{await api('/api/demo/animal',payload);demoAnimalPlayer='';await refresh();toast(t('Animal selected for {name}.',{name:player.name}));}
    catch(error){toastError(error);await refresh();}
    finally{animalClaimBusy=false;if(view==='studio')updateAnimalUI();}
  }
  function updateAnimalCountdowns() {
    document.querySelectorAll('[data-animal-deadline]').forEach(node=>{const left=Math.max(0,Math.ceil((Number(node.dataset.animalDeadline)-Date.now()-clockOffset)/1000));node.textContent=left>0?t('{seconds}s',{seconds:left}):t('Assigning...');});
  }

  function eventState() { return state?.status.event || {managed:false,phase:'disabled',endsAt:null,message:''}; }
  function phoneJoinVisible() {
    const event = eventState();
    return Boolean(state.settings.phoneNumber && (event.phase === 'active' || !event.managed && state.paid?.unlocked !== false && state.status.telnyxConfigured));
  }
  function loopbackHost(hostname) { return /^(?:localhost|.+\.localhost|127(?:\.\d{1,3}){3}|0\.0\.0\.0|\[?::1\]?)$/i.test(hostname); }
  function shareState() {
    const share = state?.share;
    try { const url = new URL(share?.url); if (share.configured && url.protocol === 'https:' && !url.username && !url.password && !loopbackHost(url.hostname)) return {configured:true,url:url.href,qrUrl:share.qrUrl === '/api/share/qr' ? share.qrUrl : null,origin:url.origin,code:share.code||'',site:share.site||''}; } catch { /* An unset link is a local preview only. */ }
    return {configured:false,url:null,qrUrl:null,origin:'',code:share?.code||'',site:share?.site||''};
  }
  function shareJoinHTML(board = false,showQR = true) {
    const share = shareState();
    return `<div class="${board ? 'board-web-join' : 'web-join'}">${share.qrUrl&&showQR ? `<img class="join-qr" src="${e(share.qrUrl)}" alt="${h('Scan this QR code to join the game by smartphone')}">` : ''}<div><span class="join-label">${h('JOIN BY SMARTPHONE')}</span>${share.configured ? `<a class="join-link" href="${e(share.url)}" target="_blank" rel="noopener" dir="ltr">${e(share.url)}</a><p>${h(share.qrUrl&&showQR?'Scan the code or open this link. No phone call needed.':'Open this link to join. No phone call needed.')}</p>` : `<p>${h('Set a public website URL in Setup before guests can join by smartphone.')}</p><a href="/join" target="_blank" rel="noopener">${h('Preview player page locally')}</a><small>${h('Local preview on this computer only. No guest QR is available yet.')}</small>`}</div></div>`;
  }
  function lobbyJoinCard(preview=false) {
    const share=shareState(),settings=state.settings;
    return `<section class="lobby-join-card${preview?' preview-join-card':''}${phoneJoinVisible()?'':' web-only'}" aria-label="${h('Join the game')}"><div class="lobby-phone-panel"><span class="join-label">${icon('phone')} ${h('JOIN BY PHONE')}</span><div class="lobby-phone-number">${settings.phoneNumber?phoneNumbersHTML(settings):h('Phone setup pending')}</div><p>${h(settings.phoneNumber?'Call this number and stay on the line.':'Your host has not connected the phone line yet.')}</p>${settings.joinCode?`<p class="lobby-access-code">${h('Enter {code}# to join.',{code:settings.joinCode})}</p>`:''}</div><div class="lobby-web-panel">${share.qrUrl?`<img class="lobby-join-qr" src="${e(share.qrUrl)}" alt="${h('Scan this QR code to join the game by smartphone')}">`:`<div class="lobby-qr-pending">${festivalMark}<span>${h('QR setup pending')}</span></div>`}<div class="lobby-web-copy"><span class="join-label">${h('JOIN BY SMARTPHONE')}</span>${share.configured?`<a class="lobby-join-link" href="${e(share.url)}" target="_blank" rel="noopener" dir="ltr">${e(share.url)}</a><p>${h(share.qrUrl?'Scan the code or open the link.':'Open the link to join.')}</p>`:share.code?'':`<strong class="lobby-link-pending">${h('Public join link setup pending')}</strong><p>${h('Your host will share the public link when it is ready.')}</p>`}${share.code?`<p class="lobby-site-code">${h('Or go to {site} and enter the code',{site:(share.site||'').replace(/^https?:\/\//,'')})}</p><div class="lobby-big-code" dir="ltr">${e(share.code)}</div>`:''}</div></div></section>`;
  }
  function shareCard() {
    if (!shareForm.initialized && !shareForm.touched) { shareForm.publicUrl = shareState().origin; shareForm.initialized = true; }
    return `<section class="card share-card"><div class="event-card-top"><div><span class="eyebrow">${h('SMARTPHONE JOIN LINK')}</span><h2>${h('One link. Everyone is in.')}<span style="color:var(--purple)">.</span></h2><p>${h('Publish the participant URL and QR independently from phone routing. Saving this link never activates or changes the phone line.')}</p></div>${icon('users')}</div><form id="share-form" class="share-form"><div class="field"><label class="field-label" for="share-url">${h('Public website HTTPS URL')}</label><input id="share-url" class="input" type="url" dir="ltr" data-share-field="publicUrl" value="${e(shareForm.publicUrl)}" placeholder="https://your-event.example.com" autocomplete="off" spellcheck="false" required><p class="help-text">${h('Use the public participant proxy origin supplied by your host. Keep that service running for guests.')}</p></div><button class="button primary" type="submit" id="share-save">${icon('save')} ${h('Save participant link')}</button></form><div id="share-preview" role="status" aria-live="polite"></div></section>`;
  }
  function updateShareUI() {
    if (!$('#share-preview')) return;
    $('#share-save').disabled = shareBusy || !online; $('#share-url').disabled = shareBusy;
    setHTML($('#share-preview'),shareJoinHTML());
  }
  function httpsOrigin(value) {
    let url;
    try { url = new URL(value.trim()); } catch { throw new Error(t('Enter a public HTTPS base URL.')); }
    if (url.protocol !== 'https:' || url.username || url.password || url.search || url.hash || url.pathname !== '/') throw new Error(t('Use a public HTTPS base URL without a path, credentials or query.'));
    if (loopbackHost(url.hostname)) throw new Error(t('Use a public hostname. Localhost links work only on this computer and cannot be shared with guests.'));
    return url.origin;
  }
  async function saveShare() {
    if (shareBusy || !online) return;
    let publicUrl; try { publicUrl = httpsOrigin(shareForm.publicUrl); } catch (error) { toastError(error); return; }
    shareBusy = true; updateShareUI();
    try { const result = await api('/api/share',{publicUrl}); if (result.share) state.share = result.share; await refresh(); toast(t('Participant link saved. Phone routing is unchanged.')); }
    catch (error) { toastError(error); }
    finally { shareBusy = false; if (view === 'setup') updateShareUI(); }
  }
  function eventLabel(event) { return t(({disabled:event.managed ? 'Ready to activate' : 'Setup needed',active:'Event active',restored:'Original routing restored',attention:'Action needed',activating:'Activating phone line...',restoring:'Restoring original routing...'})[event.phase] || 'Check event status'); }

  function eventMessage(event) {
    if (eventUnconfirmed) return t('The request could not be confirmed. Waiting for the current event status. Keep Rosenthal Channukah running while the operation may be in progress.');
    if (!event.managed) return t('Temporary event setup is incomplete. Check the local configuration and project README. The game and demo remain available.');
    if (event.phase === 'active' && event.untilClose) return t('Incoming calls go to the quiz until you close the program.');
    if (!event.originConfigured && ['disabled','restored'].includes(event.phase)) return t('The phone webhook address is missing from the local configuration.');
    if (event.message) return serverText(event.message);
    return t(({disabled:'Nothing is switched yet. Activate when your board and public tunnel are ready.',active:'Incoming calls are temporarily routed to this game. End the event to restore the previous number assignment.',restored:'The original number assignment has been restored. Demo play is still available.',attention:'The phone change needs attention. Check the terminal and configuration, then use End event & restore number.',activating:'The phone assignment is being changed. Wait for the result before placing a test call.',restoring:'The original phone assignment is being restored. Keep Rosenthal Channukah and the tunnel running until restoration is confirmed.'})[event.phase] || 'Check the terminal for the latest event status.');
  }

  function eventCard() {
    return `<section class="card event-card" aria-labelledby="event-heading"><div class="event-card-top"><div><h2 id="event-heading">${h('Phone setup')}</h2><p>${h('Use Unlock phone at the top of the website. Closing the program restores the original phone routing.')}</p></div><span class="event-phase" id="event-phase" role="status"></span></div><div class="event-status" id="event-status" role="status" aria-live="polite"></div><button class="button secondary" type="button" data-event-action="restore" hidden>${h('Restore original phone routing')}</button></section>`;
  }

  function updateEventUI() {
    const event = eventState();
    const pending = eventBusy || eventUnconfirmed || ['activating','restoring'].includes(event.phase);
    const active = event.phase === 'active';
    const ready = event.managed && event.originConfigured && ['disabled','restored'].includes(event.phase);
    const button = $('#unlock-phone');
    // Online, one shared phone line serves every game; nothing to unlock per game.
    if (button && cloudMode) button.hidden = true;
    else if (button) {
      button.textContent = t(active ? 'Phone connected' : pending ? 'Connecting phone…' : 'Unlock phone');
      button.disabled = !ready || pending || !online;
      button.title = ready || active ? '' : eventMessage(event);
    }
    if ($('#event-phase')) {
      $('#event-phase').textContent = eventLabel(event);
      $('#event-phase').className = 'event-phase event-phase-' + event.phase;
      $('#event-status').textContent = eventMessage(event);
      $('#event-status').classList.toggle('attention',event.phase === 'attention');
    }
    const studio = $('#studio-event');
    if (studio) {
      studio.hidden = !event.managed;
      $('#studio-event-phase').textContent = eventLabel(event);
      $('#studio-event-message').textContent = eventMessage(event);
      studio.classList.toggle('attention',event.phase === 'attention');
    }
    document.querySelectorAll('[data-event-action="restore"]').forEach(button => {
      button.hidden = event.phase !== 'attention';
      button.disabled = pending || !online;
    });
  }

  function renderShell() {
    app.innerHTML = `<div class="shell"><aside class="sidebar"><a class="brand" href="/" aria-label="${h('Rosenthal Channukah home')}" dir="ltr">${brand}</a><nav class="nav" aria-label="${h('Main navigation')}">${Object.entries(viewLabels).map(([key,label]) => `<button data-nav="${key}" title="${h(label)}" class="${view === key ? 'active' : ''}">${icon({studio:'studio',editor:'edit',results:'chart',setup:'settings'}[key])}<span>${h(label)}</span></button>`).join('')}</nav></aside><main class="main"><header class="topbar"><div class="breadcrumb"><strong id="breadcrumb">${h(viewLabels[view])}</strong></div><div class="top-actions"><button type="button" class="button secondary small" id="unlock-phone" data-event-action="activate" disabled>${h('Unlock phone')}</button>${languageToggle()}<span id="connection" class="connection offline"><span class="status-dot"></span><span>${h('Connecting to server')}</span></span><a class="button secondary" href="/board" target="_blank" rel="noopener">${icon('external')} ${h('Open game board')}</a></div></header><div class="content" id="content"></div></main></div>`;
    renderView();
  }

  function footer() { return ''; }

  function renderView() {
    if (!state) { $('#content').innerHTML = `<div class="loading"><h2>${h('Getting the party ready')}<span style="color:var(--orange)">.</span></h2><p id="loading-message">${h('Connecting to your local game server...')}</p></div>`; return; }
    // A new game has no questions yet: open the quiz workshop first.
    if (!openedEmpty && view === 'studio' && !state.quiz.questions.length && ['idle','finished'].includes(state.game.phase)) { openedEmpty = true; if (!dirty) setDraft(state.quiz); view = 'editor'; }
    $('#breadcrumb').textContent = t(viewLabels[view]);
    document.querySelectorAll('[data-nav]').forEach(button => { button.classList.toggle('active',button.dataset.nav === view); button.setAttribute('aria-current',button.dataset.nav === view ? 'page' : 'false'); });
    if (view === 'studio') renderStudio();
    if (view === 'editor') renderEditor();
    if (view === 'results') renderResults();
    if (view === 'setup') renderSetup();
    updateEventUI();
  }

  function renderStudio() {
    $('#content').innerHTML = `<div class="page-heading"><div><h1>${h('Live studio')}</h1></div><div class="heading-actions"><span class="pill"><span class="status-dot"></span><span id="phase-pill"></span></span><button class="button secondary" data-action="lobby">${icon('plus')} ${h('New lobby')}</button></div></div><section class="studio-event" id="studio-event" hidden><div class="studio-event-icon">${icon('phone')}</div><div class="studio-event-copy"><div class="studio-event-title"><strong id="studio-event-phase"></strong></div><p id="studio-event-message"></p></div><div class="event-buttons"><button class="button secondary small" data-nav="setup">${h('Event setup')}</button></div></section><div class="editor-lock" id="phone-warning" role="status" hidden></div><div class="studio-grid"><section><div class="card"><div class="card-head"><div><h2>${h('The big picture')}</h2><p>${h('This is what your room will see.')}</p></div><span class="card-label">${h('BOARD PREVIEW')}</span></div><div class="preview-wrap"><div id="preview" class="preview"></div></div><div id="host-controls" class="host-controls"></div></div><div id="next-question"></div></section><aside><section class="card lobby-card"><div class="card-head"><div><h2>${h('Who is on the line?')}</h2><p id="player-caption"></p></div><span id="player-count" class="players-count">0</span></div><div id="player-list" class="player-list"></div><div id="join-card" class="join-card"></div></section></aside></div><details class="card test-tools"><summary>${h('Test without phones')}</summary><section class="animal-choices-card"><div class="animal-demo-controls"><label for="demo-animal-player">${h('Demo animal selection')}</label><select id="demo-animal-player" class="input"><option value="">${h('Choose a demo player explicitly')}</option></select></div><p id="demo-animal-help" class="help-text"></p><div id="host-animal-availability"></div></section><section class="demo-panel" aria-label="${h('Demo keypad')}"><div class="demo-intro"><span class="demo-icon">${icon('phone')}</span><div><h3>${h('Take it for a test ring')}</h3><p>${h('Try the keypad. No phone needed.')}</p></div></div><form id="demo-join" class="demo-join"><label class="sr-only" for="demo-name">${h('Demo player name')}</label><input id="demo-name" class="input" dir="auto" placeholder="${h('Your player name')}" maxlength="40" required><button class="button secondary" id="demo-join-button" type="submit">${icon('plus')} ${h('Join demo')}</button></form><div class="demo-answer"><label class="sr-only" for="demo-select">${h('Answer as demo player')}</label><select id="demo-select" class="input demo-select"><option value="">${h('Choose a player')}</option></select><div class="keypad" dir="ltr">${[0,1,2,3].map(index => `<button data-demo-answer="${index}" class="answer-key answer-color-${index}" aria-label="${h('Answer {number}',{number:index+1})}" disabled>${index+1}</button>`).join('')}</div><button class="icon-button" data-demo-disconnect title="${h('Disconnect selected demo player')}" aria-label="${h('Disconnect selected demo player')}">${icon('close')}</button></div></section><div id="demo-status" class="help-text"></div></details>`;
    updateStudio();
  }

  function previewBody() {
    const {game,quiz} = state; const q = question();
    const top = `<div class="preview-top"><span class="mini-brand" dir="ltr">${e(cloudMode ? (state.cloud?.title || state.cloud?.titleHe || 'KavPop!') : 'Rosenthal Channukah')}</span><span class="live-tag"><i></i>${h(game.phase === 'idle' ? 'READY TO PLAY' : phaseLabels[game.phase])}</span></div>`;
    let body;
    if (['idle','lobby'].includes(game.phase)) body = `<div class="preview-lobby-context">${qpTitle(quiz)}</div>${lobbyJoinCard(true)}<section class="preview-character-selection"><h3>${h('Character choice')}</h3><div class="preview-choice-tiles">${animalChoiceGroups().map(group=>`<div class="preview-costume-group"><strong>${h(group.title)}</strong><div class="preview-choice-tiles">${group.ids.slice(0,2).map(id=>`<span class="preview-choice-tile"><bdi>${id+1}</bdi><span>${globalThis.PartyCharacters.html(id,'idle',0)}</span></span>`).join('')}</div></div>`).join('')}</div></section><div class="preview-joined-roster">${game.players.slice(0,4).map(player=>`<span>${isolate(player.name)}</span>`).join('')}</div>`;
    else if (['question','reveal'].includes(game.phase) && q) body = `<h2 class="preview-question">${qpText(q)}</h2>${q.image ? `<img class="mini-image" src="${e(q.image)}" alt="${h('Quiz question image')}">` : ''}<div class="preview-answers">${q.answers.map((answer,index) => `<div class="preview-answer answer-color-${index} ${game.phase === 'reveal' ? isRight(q,index) ? 'correct' : 'incorrect' : ''}"><strong>${index+1}</strong>${qpAnswer(q,index)}${game.phase === 'reveal' ? `<strong class="tally">${game.answerCounts[index] || 0}</strong>` : ''}</div>`).join('')}</div>`;
    else body = `<h2 class="preview-question">${h(game.phase === 'finished' ? 'A round of applause!' : 'The friendly competition')}</h2><div class="mini-leaders">${sortedPlayers().slice(0,4).map((player,index) => `<div class="mini-leader"><span>${isolate(index+1)}. ${isolate(player.name)} ${streakBadge(player.streak)}</span><strong>${number(player.score)}</strong></div>`).join('') || `<p class="muted" style="text-align:center;padding:25px">${h('Your players will appear here.')}</p>`}</div>`;
    return `${top}${body}<div class="preview-bottom"><span>${game.phase === 'question' ? h('{answered} / {total} answered',{answered:game.answeredCount,total:game.players.length}) : h('{questions} questions - {players} on the line',{questions:quiz.questions.length,players:game.players.filter(p=>p.connected).length})}</span>${game.phase === 'question' ? '<span class="preview-countdown" data-countdown>20</span>' : `<span>${state.settings.phoneNumber ? `${h('Call')} ${isolate(state.settings.phoneNumber,'ltr')}` : h('A good time is on the line.')}</span>`}</div>`;
  }

  function controls() {
    const phase = state.game.phase, last = state.game.questionIndex+1 >= state.quiz.questions.length;
    const button = (action,label,style='primary',glyph='arrow') => `<button class="button ${style}" data-action="${action}" ${busy ? 'disabled' : ''}>${glyph ? icon(glyph) : ''}${h(label)}</button>`;
    let main = '', extra = '';
    if (phase === 'idle') main = button('lobby','Open the lobby','lime','phone');
    if (['idle','finished'].includes(phase) && !state.quiz.questions.length) main = `<button class="button lime" data-nav="editor">${icon('edit')}${h('Write your first question')}</button>`;
    if (phase === 'lobby') main = button('start','Start the game','lime big-next','play');
    // One Next at a time: question -> results -> leaderboard -> next question.
    if (['question','reveal','leaderboard'].includes(phase)) main = button('next',nextLabel(phase,last),'lime big-next',phase === 'leaderboard' && last ? 'trophy' : phase === 'reveal' ? 'chart' : 'arrow');
    if (phase === 'finished') main = button('lobby','Play another round','lime','phone');
    const secondary = ['lobby','question','reveal','leaderboard'].includes(phase) ? button('finish','End game','ghost','') : `<button class="button ghost" data-nav="editor">${icon('edit')} ${h('Edit quiz')}</button>`;
    const note = phase === 'lobby' ? 'Players can join and pick a character until you press Start.' : ['question','reveal','leaderboard'].includes(phase) ? 'Tip: press N or Page Down for the next question.' : '';
    return `<div class="control-buttons">${secondary}${extra}${main}</div>${note?`<p class="start-animal-note">${h(note)}</p>`:''}`;
  }
  function nextLabel(phase,last) { return phase === 'question' ? 'Show results' : phase === 'reveal' ? 'Show leaderboard' : last ? 'Finish game' : 'Next question'; }
  // Two quiet lines for the host, in the studio only: the free calls are full (lobby), and
  // the membership (after a game with calls). Players and the board never get them.
  let hostPrices = null;
  function hostOffer() {
    const {plan,callersUnder:under} = state.cloud ?? {}, phase = state.game.phase;
    const full = phase === 'lobby' && plan === 'promo' && under && state.game.players.length >= under-1;
    const member = phase === 'finished' && ['promo','phones'].includes(plan);
    if (!full && !member) return '';
    if (!hostPrices) {
      let saved = ''; try { saved = localStorage.getItem('kp-currency') || ''; } catch { /* storage blocked */ }
      hostPrices = fetch(`${location.origin}/api/pricing${saved ? `?currency=${encodeURIComponent(saved)}` : ''}`).then(r => r.ok ? r.json() : Promise.reject()).then(r => { hostPrices = r.pricing; updateStudio(); }).catch(() => {});
    }
    const p = hostPrices?.phone ? hostPrices : null; if (!p) return '';
    const money = n => new Intl.NumberFormat('en-US',{style:'currency',currency:p.currency,currencyDisplay:'narrowSymbol',trailingZeroDisplay:'stripIfInteger'}).format(n);
    return full
      ? `<p class="host-offer">${h('Free calls are for games under {n} players, so new callers can’t join now. To let more in: {each} for each phone that joins, at least {min}.',{n:under,each:money(p.phone.each),min:money(p.phone.min)})} <a href="/games" target="_blank" rel="noopener">${h('Open more phones')} &#8599;</a></p>`
      : `<p class="host-offer">${h('Host often? Membership is {price} for {days} days with {minutes} phone minutes. One payment, no automatic renewal.',{price:money(p.member.price),days:p.member.days,minutes:p.member.minutes.toLocaleString('en-US')})} <a href="/plans" target="_blank" rel="noopener">${h('See membership')} &#8599;</a></p>`;
  }
  function updateStudio() {
    $('#phase-pill').textContent = t(phaseLabels[state.game.phase]);
    const newLobby = $('.heading-actions [data-action="lobby"]'); newLobby.disabled = busy || liveGame(); newLobby.title = t(liveGame() ? 'End the current game before opening a new lobby' : 'Open a fresh lobby');
    $('#phone-warning').hidden = !(state.status.commandFailures > 0); $('#phone-warning').textContent = t('A phone command failed or could not be confirmed. Check the terminal and Telnyx configuration, then place a test call before hosting.');
    setHTML($('#preview'),previewBody()); setHTML($('#host-controls'),controls()+(cloudMode?hostOffer():''));
    const current = Math.max(0,state.game.questionIndex + (['idle','lobby'].includes(state.game.phase) ? 1 : 0)); const next = state.quiz.questions[current];
    setHTML($('#next-question'),next ? `<div class="card next-question"><span class="question-number">${String(current+1).padStart(2,'0')}</span><div class="question-copy"><div class="eyebrow">${h(['idle','lobby'].includes(state.game.phase) ? 'FIRST UP' : 'ON THE BOARD')} - ${h('QUESTION {number} OF {total}',{number:current+1,total:state.quiz.questions.length})}</div><h3>${paired(next.text,next.textHe)}</h3><div class="question-meta"><span>${icon('clock')}${h('{seconds} seconds',{seconds:next.seconds})}</span><span>${icon('image')}${h(next.image ? 'Image reveal' : 'Multiple choice')}</span></div></div><button class="icon-button" data-edit-question="${current}" title="${h('Edit this question')}" aria-label="${h('Edit this question')}">${icon('edit')}</button></div>` : '');
    const players = state.game.players; $('#player-count').textContent = number(players.length); $('#player-caption').textContent = players.length ? t('{count} connected - everyone is welcome.',{count:players.filter(p=>p.connected).length}) : t('The more, the merrier.');

    const rosterKey=JSON.stringify({locale,phase:state.game.phase,question:state.game.questionIndex,game:state.game.id,players});
    const roster=$('#player-list');
    if(!roster.contains(document.activeElement)&&roster.dataset.playersKey!==rosterKey){
      roster.dataset.playersKey=rosterKey;
      roster.innerHTML=players.length?players.map(player=>`<div class="player-row" data-player="${e(player.id)}"><span class="player-portrait">${playerCharacter(player)}</span><div style="min-width:0"><span class="player-name">${isolate(player.hostName || player.name)}</span>${animalStatusHTML(player)}<div class="player-detail">${h(player.answered&&state.game.phase==='question'?'Answer locked in':player.connected?'On the line':'Disconnected')}${player.score?` - ${h('{score} pts',{score:number(player.score)})}`:''} ${streakBadge(player.streak,player)}</div>${reactionFor(player)!=='idle'?`<span class="reaction-caption reaction-caption-${reactionFor(player)}">${e(reactionText(reactionFor(player)))}</span>`:''}${festivalBonusHTML(player)}</div><button class="icon-button" data-rename="${e(player.id)}" title="${h('Rename {name}',{name:player.hostName || player.name})}" aria-label="${h('Rename {name}',{name:player.hostName || player.name})}">${icon('edit')}</button></div>`).join(''):`<div class="empty"><div class="empty-icon">${icon('users')}</div><h3>${h('Saving a spot for everyone')}</h3><p>${h('Call in or join a demo below. Players will appear right here.')}</p></div>`;
    }

    setHTML($('#join-card'), `<div class="join-label">${icon('phone')} ${h('JOIN THE FUN')}</div><div class="phone-number">${state.settings.phoneNumber ? phoneNumbersHTML(state.settings) : h('A phone call away.')}</div><p>${state.settings.phoneNumber ? h('Call this number and stay on the line. Answer with keys 1-4.') : h('Connect a phone number to let your guests dial in.')} ${state.settings.joinCode ? h('Enter {code}# to join.',{code:state.settings.joinCode}) : ''}</p>${cloudMode && state.settings.phoneNumber && Number.isFinite(state.cloud?.phoneMinutesLeft) ? `<p class="hint">${state.cloud.phoneMinutesLeft > 0 ? h('{n} phone minutes left',{n:state.cloud.phoneMinutesLeft.toLocaleString('en-US')}) : h('No phone minutes left. Callers are turned away; buy more on My games.')}</p>` : ''}${!state.settings.phoneNumber ? (cloudMode ? `<a href="/plans" target="_blank" rel="noopener">${h('See how players can join by phone')} &#8599;</a>` : `<a href="#setup" data-nav="setup">${h('Set up phone play')} &#8599;</a>`) : ''}` + shareJoinHTML(false,!['idle','lobby'].includes(state.game.phase)));
    updateDemo(); updateEventUI(); updateAnimalUI(); updateTimer();
  }

  function updateDemo() {
    const select = $('#demo-select'); const options = `<option value="">${h('Choose a player')}</option>${state.game.players.filter(player=>isDemoPlayer(player)).map(player=>`<option dir="auto" value="${e(player.id)}">${e(player.name)}</option>`).join('')}`;
    if (select.dataset.options !== options) { select.innerHTML = options; select.dataset.options = options; select.value = demoPlayer; }
    const player = state.game.players.find(item=>item.id === demoPlayer); const available = state.status.demoEnabled;
    $('#demo-join-button').disabled = busy || !available; $('#demo-name').disabled = !available;
    document.querySelectorAll('[data-demo-answer]').forEach(button=>{button.disabled = busy || !available || !player?.connected || state.game.phase !== 'question' || Number(button.dataset.demoAnswer) >= (question()?.answers.length ?? 4) || player.animalPending || avatarFor(player)===null || player.answered;});
    $('[data-demo-disconnect]').disabled = busy || !player?.connected;
    $('#demo-status').textContent = player&&(player.animalPending||avatarFor(player)===null) ? t('Choose an animal before answering.') : !available ? t('Demo mode is disabled. Enable DEMO_MODE in your local .env file to try the keypad.') : player && state.game.phase === 'question' ? t(player.answered ? '{name} - Answer locked in. Watch the board for the reveal.' : '{name} - Tap 1, 2, 3 or 4 to answer.',{name:player.name}) : t('Demo players use this browser keypad. Phone guests use their touch-tone keys.');
  }

  function renderEditor() {
    if (!draft) setDraft(state.quiz);
    selectedQuestion = Math.min(selectedQuestion,Math.max(0,draft.questions.length-1));
    const q = draft.questions[selectedQuestion];
    const bilingualField = (id,label,key,value,lang,area=false) => `<div class="field"><label class="field-label" for="${id}">${h(label)} <span lang="${lang}" dir="${['en','fr'].includes(lang) ? 'ltr' : 'rtl'}">${lang === 'he' ? h('Hebrew') : lang === 'yi' ? h('Yiddish') : lang === 'fr' ? h('French') : h('English')}</span></label>${area ? `<textarea id="${id}" class="input" lang="${lang}" dir="${['en','fr'].includes(lang) ? 'ltr' : 'rtl'}" data-q-field="${key}" maxlength="2000">${e(value)}</textarea>` : `<input id="${id}" class="input" lang="${lang}" dir="${['en','fr'].includes(lang) ? 'ltr' : 'rtl'}" data-quiz-field="${key}" value="${e(value)}" maxlength="120">`}</div>`;
    // Only the game's languages get boxes: the main one, then the second if there is one.
    const langs = editorLangs();
    const questionLabel = item => langs.map(l => item[TEXT_FIELD[l][2]]).find(text => String(text ?? '').trim()) || item.textHe || item.text || item.textYi || item.textFr || t('Untitled question');
    $('#content').innerHTML = `<div class="page-heading"><div><h1>${h('Quiz workshop')}</h1><p>${h('Write the quiz in its main language, and in the second language if you chose one.')}</p></div><div class="heading-actions"><span id="save-status" class="unsaved">${h(dirty ? 'Unsaved changes' : 'All changes saved')}</span><button class="button primary" id="save-quiz" ${liveGame() || busy ? 'disabled' : ''}>${icon('save')} ${h('Save quiz')}</button></div></div><div class="editor-lock" id="editor-lock" ${liveGame() ? '' : 'hidden'}>${h('A game is in progress. Finish the game in Live studio before editing the quiz.')}</div><div class="editor-layout"><section class="card"><div class="card-head"><h2>${h('Your questions')}</h2><span class="players-count">${draft.questions.length}</span></div><div class="question-list">${draft.questions.map((item,index)=>`<button class="question-item ${index === selectedQuestion ? 'selected' : ''}" data-question="${index}"><span>${String(index+1).padStart(2,'0')}</span><div><strong>${e(questionLabel(item))}</strong><small>${h('{seconds} seconds',{seconds:item.seconds})} - ${h(item.image ? 'Image reveal' : 'Multiple choice')}</small></div></button>`).join('')}</div><button class="button secondary add-question" data-editor-action="add" ${liveGame() || busy ? 'disabled' : ''}>${icon('plus')} ${h('Add a question')}</button></section><section class="card"><fieldset id="editor-fields" ${liveGame() || busy ? 'disabled' : ''} style="border:0;padding:0;margin:0;min-width:0"><form id="editor-form" class="editor-form"><div class="field"><span class="field-label">${h('Game languages')} <span>${h('The main language is shown first and bigger. The second is optional.')}</span></span>${languagePickers(draft.languages)}</div><div class="bilingual-fields">${langs.map(l => bilingualField(TITLE_FIELD[l][0],TITLE_FIELD[l][1],TITLE_FIELD[l][2],draft[TITLE_FIELD[l][2]],l)).join('')}</div>${q ? `<div class="form-section-head"><h2>${h('Question {number}',{number:selectedQuestion+1})}</h2><div class="inline-actions"><button type="button" class="icon-button" data-editor-action="up" title="${h('Move question up')}" aria-label="${h('Move question up')}" ${selectedQuestion === 0 ? 'disabled' : ''}>${icon('up')}</button><button type="button" class="icon-button" data-editor-action="down" title="${h('Move question down')}" aria-label="${h('Move question down')}" ${selectedQuestion === draft.questions.length-1 ? 'disabled' : ''}>${icon('down')}</button><button type="button" class="button small delete-question" data-editor-action="delete" title="${h('Delete question')}" ${draft.questions.length === 1 ? 'disabled' : ''}>${icon('trash')} ${h('Delete question')}</button></div></div><div class="bilingual-fields">${langs.map(l => bilingualField(TEXT_FIELD[l][0],TEXT_FIELD[l][1],TEXT_FIELD[l][2],q[TEXT_FIELD[l][2]],l,true)).join('')}</div><div class="field"><div class="field-label">${h('Answers (1 to 4)')} <span>${h('Tick every correct one')}</span></div><div class="answer-fields paired-answer-fields">${q.answers.map((answer,index)=>`<div class="answer-field bilingual-answer-field"><span class="answer-key answer-color-${index}">${index+1}</span><div class="answer-language-inputs">${langs.map(l => answerInput(q,l,index)).join('')}</div><input type="checkbox" name="correct-answer" value="${index}" ${isRight(q,index) ? 'checked' : ''} aria-label="${h('Answer {number} is correct in both languages',{number:index+1})}"><button type="button" class="icon-button" data-editor-action="remove-answer" data-answer-index="${index}" title="${h('Remove answer {number}',{number:index+1})}" aria-label="${h('Remove answer {number}',{number:index+1})}" ${q.answers.length <= 1 ? 'disabled' : ''}>${icon('trash')}</button></div>`).join('')}</div>${q.answers.length < 4 ? `<button type="button" class="button secondary small" data-editor-action="add-answer">${icon('plus')} ${h('Add an answer')}</button>` : ''}<p class="help-text">${h('Answer rows left completely empty are removed when you save.')}</p></div><div class="form-row"><div class="field"><label class="field-label" for="question-seconds">${h('Time to think')}</label><select id="question-seconds" class="input" data-q-field="seconds">${[5,10,15,20,30,45,60,90,120,180,240,300,Number(q.seconds)].filter((value,index,all)=>all.indexOf(value) === index).sort((a,b)=>a-b).map(seconds=>`<option value="${seconds}" ${Number(q.seconds) === seconds ? 'selected' : ''}>${h('{seconds} seconds',{seconds})}</option>`).join('')}</select></div><div class="field"><div class="field-label">${h('Question type')}</div><div class="input" style="background:#f8f7f3;color:var(--muted)">${h('Multiple choice - {count} answers',{count:q.answers.length})}</div></div></div><div class="field" style="margin-bottom:0"><div class="field-label">${h('A picture worth guessing')} <span>${h('Optional')}</span></div><div class="image-editor">${imagePreview(q)}<div class="image-controls"><div><label for="question-zoom">${h('Starting zoom')} <output id="zoom-value">${q.zoom}x</output></label><input id="question-zoom" type="range" min="1" max="10" step="0.25" value="${q.zoom}" data-q-field="zoom"></div><div><label for="focus-x">${h('Focus - horizontal')} <output id="focus-x-value">${q.focusX}%</output></label><input id="focus-x" type="range" min="0" max="100" value="${q.focusX}" data-q-field="focusX"></div><div><label for="focus-y">${h('Focus - vertical')} <output id="focus-y-value">${q.focusY}%</output></label><input id="focus-y" type="range" min="0" max="100" value="${q.focusY}" data-q-field="focusY"></div><p class="help-text">${h('On the board, the image slowly zooms out as the clock runs down. Adjust the focus to choose what appears first.')}</p></div></div><input id="image-upload" type="file" accept="image/jpeg,image/png,image/webp,image/gif" hidden></div>` : `<p>${h('Add your first question to get started.')}</p>`}</form></fieldset></section></div>${footer()}`;
    $('#editor-form').insertAdjacentHTML('afterbegin', `<div class="translation-notice editor-tools"><div class="inline-actions">${state?.translation === false ? '' : `<button class="button secondary small" type="button" id="suggest-translations" ${translationBusy ? 'disabled' : ''} title="${h('Sends only the text needed for missing translations to Google. Review before applying.')}">${h(translationBusy ? 'Getting suggestions…' : 'Suggest missing translations')}</button>`}<a href="/api/quiz/file" download class="button secondary small">${h(cloudMode?'Save questions as a zip file':'Download saved quiz file')}</a><button type="button" class="button secondary small" id="choose-quiz-file">${h(cloudMode?'Open a zip file':'Import quiz file')}</button><input type="file" id="quiz-file" accept="${cloudMode ? '.zip,.jsonl,application/zip,application/x-ndjson' : '.jsonl,application/x-ndjson'}" hidden></div></div>`);
    updateImagePreview();
  }

  async function confirmPhonePIN() {
    if (!state.paid?.configured) {
      if (state.paid?.unlocked) return window.confirm(t('Connect the phone line until you close the program?'));
      toast(t('Paid features are locked. Run Set-Paid-Password.bat to set the host password.'),true);
      return false;
    }
    const dialog = document.createElement('dialog');
    dialog.className = 'confirm-dialog';
    dialog.setAttribute('aria-labelledby','paid-unlock-title');
    dialog.innerHTML = `<form method="dialog"><h2 id="paid-unlock-title">${h('Unlock phone')}</h2><p>${h('Incoming calls will go to this quiz until you close the program.')}</p><div class="field"><label class="field-label" for="paid-password">${h('Host PIN')}</label><input class="input" id="paid-password" type="password" autocomplete="current-password" required maxlength="256" autofocus></div><p id="paid-password-error" role="alert"></p><div class="dialog-actions"><button class="button secondary" value="cancel" formnovalidate>${h('Cancel')}</button><button class="button primary" value="unlock">${h('Connect phone')}</button></div></form>`;
    const password = dialog.querySelector('#paid-password');
    const errorOutput = dialog.querySelector('#paid-password-error');
    let sending = false;
    dialog.addEventListener('cancel',event => { if (sending) event.preventDefault(); });
    dialog.addEventListener('submit',async event => {
      if (event.submitter?.value === 'cancel' && !sending) return;
      event.preventDefault();
      if (sending) return;
      sending = true;
      try {
        state.paid = await api('/api/paid-access',{action:'unlock',password:password.value});
        dialog.close('unlocked');
      } catch (error) {
        errorOutput.textContent = error.server ? serverText(error.message) : t('Could not reach the local server. Check the connection and try again.');
        password.select();
      } finally { sending = false; }
    });
    const closed = new Promise(resolve => dialog.addEventListener('close', () => { dialog.remove(); resolve(dialog.returnValue === 'unlocked'); }, {once:true}));
    document.body.append(dialog);
    dialog.showModal();
    return closed;
  }

  async function suggestTranslations() {
    if (translationBusy || busy || liveGame()) return;
    const context = { draft, question: draft.questions[selectedQuestion] };
    const pairs = [['quiz-title', 'quiz-title-he'], ['question-text', 'question-text-he'], ...Array.from({length:4}, (_,i) => [`answer-${i}`, `answer-he-${i}`])];
    const fields = pairs.flatMap(ids => {
      const [english, hebrew] = ids.map(id => document.getElementById(id));
      if (!english || !hebrew || Boolean(english.value.trim()) === Boolean(hebrew.value.trim())) return [];
      const [source, target] = english.value.trim() ? [english, hebrew] : [hebrew, english];
      return [{ sourceId:source.id, targetId:target.id, source:source.lang, target:target.lang, text:source.value.trim(), max:target.maxLength, label:target.getAttribute('aria-label') ?? target.labels[0].textContent.trim() }];
    });
    if (!fields.length) { toast(t('Write one language first, then ask for suggestions for any blank translations.')); return; }
    const current = () => view === 'editor' && !liveGame() && !busy && draft === context.draft && draft.questions[selectedQuestion] === context.question;
    const stillBlank = field => document.getElementById(field.sourceId)?.value.trim() === field.text && document.getElementById(field.targetId)?.value.trim() === '';
    if (state?.paid?.unlocked === false) { toast(t('Translation suggestions are locked. You can enter translations manually.'),true); return; }
    if (!current()) return;
    translationBusy = true;
    const button = $('#suggest-translations');
    button.disabled = true;
    button.textContent = t('Getting suggestions…');
    try {
      const {suggestions} = await api('/api/quiz/translate', {items:fields.map(({source,text}) => ({source,text}))}, 'POST', 18000);
      if (!current()) return;
      const rows = fields.map((field,index) => ({...field, suggestion:suggestions[index]})).filter(stillBlank);
      if (!rows.length) return;
      const dialog = document.createElement('dialog');
      dialog.className = 'confirm-dialog';
      dialog.setAttribute('aria-labelledby','translation-review-title');
      dialog.innerHTML = `<form method="dialog"><h2 id="translation-review-title">${h('Review translation suggestions')}</h2>${rows.map((row,index) => `<div class="field"><label class="field-label" for="suggestion-${index}">${e(row.label)}</label><textarea class="input" id="suggestion-${index}" lang="${row.target}" dir="${row.target === 'he' ? 'rtl' : 'ltr'}" maxlength="${row.max}" rows="2">${e(row.suggestion)}</textarea></div>`).join('')}<p id="translation-review-error" role="alert"></p><div class="dialog-actions"><button class="button secondary" value="cancel">${h('Cancel')}</button><button class="button primary" value="apply">${h('Apply suggestions')}</button></div></form>`;
      dialog.addEventListener('close', () => dialog.remove(), {once:true});
      dialog.addEventListener('submit', event => {
        if (event.submitter?.value !== 'apply' || !current()) return;
        const editable = rows.map((row,index) => ({row, input:dialog.querySelector(`#suggestion-${index}`)})).filter(({row}) => stillBlank(row));
        if (editable.some(({row,input}) => input.value.trim().length > row.max)) {
          event.preventDefault();
          dialog.querySelector('#translation-review-error').textContent = t('Shorten the translation to fit the field before applying it.');
          return;
        }
        for (const {row,input} of editable) {
          const value = input.value.trim();
          if (!value) continue;
          const target = document.getElementById(row.targetId);
          target.value = value;
          target.dispatchEvent(new Event('input', {bubbles:true}));
        }
      });
      document.body.append(dialog);
      dialog.showModal();
    } catch (error) { if (current()) toastError(error); }
    finally {
      translationBusy = false;
      const activeButton = $('#suggest-translations');
      if (activeButton) { activeButton.disabled = false; activeButton.textContent = t('Suggest missing translations'); }
    }
  }

  function markDirty() { dirty = true; if ($('#save-status')) $('#save-status').textContent = t('Unsaved changes'); }

  async function importQuizFile(file) {
    if (!file || busy || liveGame()) return;
    if (!window.confirm(t('Import this file and replace the quiz and any unsaved edits?'))) return;
    busy = true;
    $('#editor-fields').disabled = true;
    $('#save-quiz').disabled = true;
    try {
      const response = await fetch('/api/quiz/file',{method:'POST',headers:{'Content-Type':/\.zip$/i.test(file.name||'')?'application/zip':'application/x-ndjson'},body:file});
      const result = await response.json();
      if (!response.ok) { const error = new Error(result.error); error.server = true; throw error; }
      setDraft(result.quiz);
      state.quiz = cloneQuiz(result.quiz);
      selectedQuestion = 0;
      dirty = false;
      toast(t('Quiz file imported.'));
    } catch (error) { toastError(error); }
    finally { busy = false; if (view === 'editor') renderEditor(); }
  }

  function imagePreview(q) {
    if (!q.image) return `<div id="image-preview" class="image-drop">${icon('image')}<p>${h('Add a little visual mystery')}</p><small>${h('PNG, JPG, WebP or GIF - up to 8 MB')}</small><button type="button" class="button secondary small" data-editor-action="upload">${icon('plus')} ${h('Choose an image')}</button></div>`;
    return `<div id="image-preview" class="image-preview-area"><div class="image-preview-toolbar"><p>${h('Same framing as the game board.')}</p><button type="button" class="button secondary small remove-image" data-editor-action="remove-image" aria-label="${h('Remove image')}">${icon('trash')} ${h('Remove image')}</button></div><div class="image-previews"><figure class="image-preview-panel"><figcaption>${h('Starting view')}</figcaption><div class="question-image-frame editor-image-frame"><img id="image-start-preview" src="${e(q.image)}" alt="${h('Starting image view with the selected zoom and focus')}"></div></figure><figure class="image-preview-panel"><figcaption>${h('Full image')}</figcaption><div class="question-image-frame editor-image-frame"><img id="image-full-preview" src="${e(q.image)}" alt="${h('Full uncropped question image')}"></div></figure></div></div>`;
  }

  // Tapping the full picture in the editor picks the spot the board starts zoomed in on.
  document.addEventListener('pointerdown', event => {
    const frame = event.target.closest?.('.image-preview-panel .editor-image-frame');
    const q = draft?.questions[selectedQuestion];
    if (!frame || !q || !frame.querySelector('#image-full-preview') || $('#editor-fields')?.disabled) return;
    const r = frame.getBoundingClientRect();
    q.focusX = Math.round(Math.min(100, Math.max(0, (event.clientX - r.left) / r.width * 100)));
    q.focusY = Math.round(Math.min(100, Math.max(0, (event.clientY - r.top) / r.height * 100)));
    for (const [id, key] of [['#focus-x', 'focusX'], ['#focus-y', 'focusY']]) if ($(id)) $(id).value = q[key];
    if ($('#focus-x-value')) $('#focus-x-value').textContent = `${q.focusX}%`;
    if ($('#focus-y-value')) $('#focus-y-value').textContent = `${q.focusY}%`;
    markDirty(); updateImagePreview();
  });
  function updateImagePreview() {
    const q = draft?.questions[selectedQuestion];
    const starting = $('#image-start-preview');
    const full = $('#image-full-preview');
    if (starting && q) {
      starting.style.objectFit = 'contain';
      starting.style.transform = `scale(${q.zoom})`;
      starting.style.transformOrigin = `${q.focusX}% ${q.focusY}%`;
    }
    if (full) {
      full.style.objectFit = 'contain';
      full.style.transform = 'scale(1)';
      full.style.transformOrigin = '50% 50%';
    }
  }

  function renderResults() {
    const history = state.history || [];
    $('#content').innerHTML = `<div class="page-heading"><div><h1>${h('Good times, on record')}<span style="color:var(--orange)">.</span></h1><p>${h('The scores, the champions, the one-more-round moments.')}</p></div><a class="button primary" href="/api/export" download>${icon('download')} ${h('Export results')}</a></div>${history.length ? `<div class="results-grid">${[...history].reverse().map((game,index)=>{const players=sortedPlayers(game.players||game.results||[]);const when=game.finishedAt||game.endedAt||game.createdAt;return `<section class="card result-card"><span class="eyebrow" style="color:var(--muted)">${h('GAME {number}',{number:history.length-index})}${when ? ` - ${e(new Date(when).toLocaleDateString(locale === 'fr' ? 'fr-FR' : heLike() ? 'he-IL' : 'en-US',{month:'short',day:'numeric',year:'numeric'}))}` : ''}</span><h2>${paired(game.quizTitle||game.title||game.quiz?.title||t('Rosenthal Channukah quiz'),game.titleHe||game.quiz?.titleHe,false)}</h2><p>${h('{players} players - {questions} questions played',{players:players.length,questions:game.rounds?.length??game.questionCount??0})}</p><div class="results-list">${players.slice(0,10).map((player,rank)=>`<div class="result-row"><span class="result-rank">${String(rank+1).padStart(2,'0')}</span><span>${isolate(player.name)}</span><strong>${h('{score} pts',{score:number(player.score)})}</strong></div>`).join('')||`<p class="help-text">${h('No players in this game.')}</p>`}</div></section>`;}).join('')}</div>` : `<section class="card no-results"><div class="empty-icon">${icon('trophy')}</div><h2>${h('Your first champions are waiting.')}</h2><p>${h('Finish a game and its results will land here. Every completed game is saved on this computer.')}</p><button class="button primary" data-nav="studio">${h('Head to the studio')} ${icon('arrow')}</button></section>`}${footer()}`;
  }

  function renderSetup() {
    $('#content').innerHTML = `<div class="page-heading"><div><h1>${h('A good time is on the line')}<span style="color:var(--orange)">.</span></h1><p>${h('Ordinary phones. Extraordinary competition.')}</p></div><button class="button secondary" data-nav="studio">${h('Back to the studio')} ${icon('arrow')}</button></div>${animalSettingsCard()}${autoSettingsCard()}${shareCard()}${eventCard()}<div class="setup-grid"><section class="card setup-card"><span class="eyebrow">01 - ${h('YOUR CONNECTION')}</span><h2>${h('Phone play, at a glance')}</h2><p>${h('Rosenthal Channukah uses Telnyx Call Control to welcome your guests and receive their touch-tone answers.')}</p>${[['Telnyx credentials','credentials'],['Signed webhook verification','webhook'],['Phone number','phone'],['Lobby access code','code'],['Phone command failures','failures'],['Browser demo','demo']].map(([label,id])=>`<div class="setup-status"><span>${h(label)}</span><strong id="setup-${id}"></strong></div>`).join('')}<p class="help-text" style="margin-top:18px">${h('Configured means the local settings are present. Make a real test call after activation to verify the number, public tunnel and webhook together before hosting.')}</p></section><section class="card setup-card"><span class="eyebrow">02 - ${h('MAKE THE CONNECTION')}</span><h2>${h('Set up your temporary event')}</h2><p>${h('The phone button routes calls to the quiz. Closing the program restores the original number assignment.')}</p><ol><li>${h('Prepare the dedicated Telnyx Call Control application and temporary event configuration.')}</li><li>${h('Add credentials and event settings to the local .env file using the project README.')}</li><li>${h('Start the quiz with its Cloudflare tunnel.')}</li><li>${h('Open a lobby and select Unlock phone at the top of the website.')}</li></ol><p>${h('To shut down the quiz and restore the original phone routing, press Ctrl+C in the launcher window.')}</p><div class="tip" style="display:flex;margin-top:25px">${icon('bulb')}<div><h3>${h('No number yet? No problem.')}</h3><p>${h('The demo keypad in Live studio lets you try a complete game before connecting phones.')}</p></div></div></section><section class="card setup-card"><span class="eyebrow">03 - ${h('HOW GUESTS PLAY')}</span><h2>${h('Call or scan. Settle in. Take a guess.')}</h2><p>${h('Phone guests stay on the line between questions. Web guests keep their game page open.')} <span id="setup-guest-code"></span>${h('Choose 1, 2, 3 or 4. The first valid answer is final. Correct, quicker answers and streaks earn more points.')}</p></section><section class="card setup-card"><span class="eyebrow">04 - ${h('KEEP IT LOCAL')}</span><h2>${h('Your host workspace stays here')}</h2><p>${h('Your host controls, editor, uploads and results stay on this computer. The public participant link exposes only the player game and signed phone webhook. Use the board on a second screen connected to this computer.')}</p></section></div>${footer()}`;
    updateSetup();
  }

  function updateSetup() {
    const {status,settings} = state; const detail=(selector,text,okay=true)=>{$(selector).textContent=text;$(selector).classList.toggle('warn',!okay);};
    detail('#setup-credentials',t(status.telnyxConfigured ? 'Configured' : 'Setup needed'),status.telnyxConfigured);
    detail('#setup-webhook',t(status.webhookReady ? 'Configured' : 'Setup needed'),status.webhookReady);
    detail('#setup-phone',(settings.phoneNumbers||[]).map(n=>n.number).join(' · ') || settings.phoneNumber || t('Not configured'),Boolean(settings.phoneNumber)); $('#setup-phone').dir='ltr';
    detail('#setup-code',settings.joinCode || t('Off - open to callers'));
    detail('#setup-failures',status.commandFailures > 0 ? t('{count} - check terminal/configuration',{count:status.commandFailures}) : t('None recorded'),!(status.commandFailures>0));
    detail('#setup-demo',t(status.demoEnabled ? 'Available' : 'Disabled'),status.demoEnabled);
    $('#setup-guest-code').textContent=settings.joinCode ? t('Enter {code}# to join.',{code:settings.joinCode})+' ' : '';
    updateEventUI(); updateShareUI(); updateAnimalSettings(); updateAutoSettings();
  }

  function phoneNumbersHTML(settings) {
    const list=Array.isArray(settings.phoneNumbers)&&settings.phoneNumbers.length?settings.phoneNumbers:settings.phoneNumber?[{country:'',number:settings.phoneNumber}]:[];
    if(list.length<2)return list.length?isolate(list[0].number,'ltr'):'';
    return list.map(n=>`<span class="phone-line-row"><small class="phone-country">${phoneFlag(n.country)}${n.country?h(countryName(n.country)):''}</small> ${isolate(n.number,'ltr')}</span>`).join('');
  }
  // Country label next to each dial-in number. Israel, the US and the UK have set names; any other country
  // the server lists gets its name from the browser, so a new number needs only the server setting.
  function countryName(code) {
    const names={IL:'Israel',US:'USA',GB:'UK',CA:'Canada'};
    if (names[code]) return t(names[code]);
    try { return new Intl.DisplayNames([locale],{type:'region'}).of(code) || code; } catch { return code; }
  }
  const FLAGS={
    IL:'<svg viewBox="0 0 220 160"><rect width="220" height="160" fill="#fff"/><path d="M0 15h220v25H0zM0 120h220v25H0z" fill="#0038b8"/><path d="M110 50l26 45H84zM110 110L84 65h52z" fill="none" stroke="#0038b8" stroke-width="5.5"/></svg>',
    US:`<svg viewBox="0 0 190 100"><rect width="190" height="100" fill="#fff"/><path d="${Array.from({length:7},(_,i)=>`M0 ${i*200/13}h190v${100/13}H0z`).join('')}" fill="#b22234"/><rect width="76" height="${700/13}" fill="#3c3b6e"/><g fill="#fff">${Array.from({length:20},(_,i)=>`<circle cx="${8+(i%5)*15}" cy="${7+Math.floor(i/5)*13}" r="2.6"/>`).join('')}</g></svg>`,
    CA:'<svg viewBox="0 0 120 60"><rect width="120" height="60" fill="#fff"/><path d="M0 0h30v60H0zM90 0h30v60H90z" fill="#d52b1e"/><polygon points="58.3,52.1 61.7,52.1 61.7,40.2 73.6,42.75 71.9,37.65 81.25,30 77.85,28.3 79.55,21.5 72.75,23.2 71.05,19.8 65.1,25.75 67.65,13 63.4,15.55 60,7.9 56.6,15.55 52.35,13 54.9,25.75 48.95,19.8 47.25,23.2 40.45,21.5 42.15,28.3 38.75,30 48.1,37.65 46.4,42.75 58.3,40.2" fill="#d52b1e"/></svg>',
    GB:'<svg viewBox="0 0 60 30"><clipPath id="kp-gb-t"><path d="M30 15h30v15zv15H0zH0V0zV0h30z"/></clipPath><rect width="60" height="30" fill="#012169"/><path d="M0 0l60 30M60 0L0 30" stroke="#fff" stroke-width="6"/><path d="M0 0l60 30M60 0L0 30" clip-path="url(#kp-gb-t)" stroke="#c8102e" stroke-width="4"/><path d="M30 0v30M0 15h60" stroke="#fff" stroke-width="10"/><path d="M30 0v30M0 15h60" stroke="#c8102e" stroke-width="6"/></svg>'
  };
  const phoneFlag = code => FLAGS[code] ? `<span class="phone-flag" aria-hidden="true">${FLAGS[code]}</span>` : '';
  function boardJoinFooter() { const settings=state.settings;return `<footer class="board-join${phoneJoinVisible()?'':' web-only'}">${shareJoinHTML(true)}<div class="board-phone-join"><div class="board-join-main"><div class="board-phone-icon">${icon('phone')}</div><div><span class="eyebrow">${h('JOIN BY PHONE')}</span><div class="board-number">${settings.phoneNumber ? phoneNumbersHTML(settings) : h('Setup needed')}</div></div></div><p>${settings.joinCode ? h('Enter {code}# to join.',{code:settings.joinCode})+' ' : ''}${h(settings.phoneNumber ? 'Stay on the line between questions. Answer with the 1, 2, 3, 4 keys on your phone.' : 'Your host can connect a phone number in Setup. Demo players can join from the host keypad.')}</p></div></footer>`; }

  function renderBoard() {
    document.body.classList.add('board-mode');
    if (!state) { app.innerHTML = `<div class="board-shell"><header class="board-top"><div class="brand" dir="ltr">${brand}</div>${languageToggle()}</header><div class="board-main board-empty"><h2>${h('Getting the party ready')}.</h2><p id="loading-message">${h('Connecting to your local game server...')}</p></div></div>`; return; }
    const {game,quiz,settings}=state;
    const key=JSON.stringify({locale,share:state.share,animalChoices:['idle','lobby'].includes(game.phase)?state.animalChoices:null,phase:game.phase,id:game.id,index:game.questionIndex,quiz,players:['reveal','lobby','idle','leaderboard','finished'].includes(game.phase) ? game.players.map(p=>({id:p.id,name:p.name,answered:p.answered,score:p.score,streak:p.streak,connected:p.connected,avatar:p.avatar,reaction:p.reaction,festivalBonus:p.festivalBonus,animalPending:p.animalPending,animalChoiceEndsAt:p.animalChoiceEndsAt})) : null,counts:game.phase === 'reveal' ? game.answerCounts : null,phone:phoneJoinVisible(),number:settings.phoneNumber,numbers:settings.phoneNumbers,code:settings.joinCode});
    if (key !== boardKey) {
      boardKey=key; const q=question(); let body='';
      if (['idle','lobby'].includes(game.phase)) body=`<div class="board-lobby"><div class="lobby-context"><h1>${qpTitle(quiz)}</h1><span class="lobby-status">${h(phaseLabels[game.phase])}</span></div>${lobbyJoinCard()}<section class="board-animal-availability">${animalAvailability(true)}</section><section class="board-lobby-roster" aria-label="${h('Joined players')}"><div class="lobby-roster-heading"><h2>${h('Together for Channukah')}</h2><p>${h('{count} joined',{count:game.players.length})}</p></div><div class="board-players">${game.players.slice(0,30).map(player=>`<span class="board-player-chip"><span class="lobby-character">${playerCharacter(player,'idle')}</span>${isolate(player.name)}${animalStatusHTML(player,true)}</span>`).join('')||`<p class="lobby-empty">${h('A place for everyone. Join above to get started.')}</p>`}</div></section></div>`;
      else if (['question','reveal'].includes(game.phase) && q) body=`<div class="board-question-head"><div class="board-q-meta">${h('QUESTION {number} / {total}',{number:game.questionIndex+1,total:quiz.questions.length})}</div>${game.phase === 'question' ? '<div class="board-timer" data-countdown></div>' : `<span class="board-reveal-label">${icon('check')} ${h('THE ANSWER IS IN')}</span>`}</div><h1 class="board-question">${qpText(q)}</h1>${q.image ? `<div class="board-image-frame question-image-frame"><img src="${e(q.image)}" alt="${h('Quiz question image')}" id="board-image" style="transform-origin:${q.focusX}% ${q.focusY}%;transform:scale(${game.phase === 'question' ? q.zoom : 1})"></div>` : ''}<div class="board-answer-grid">${q.answers.map((answer,index)=>`<div class="board-answer answer-color-${index} ${game.phase === 'reveal' ? isRight(q,index) ? 'right-answer' : 'wrong-answer' : ''}">${game.phase === 'reveal' ? `<span class="answer-bar" style="width:${game.players.length ? Math.min(100,game.answerCounts[index]/game.players.length*100) : 0}%"></span>` : ''}<span class="answer-digit">${index+1}</span><span class="answer-text">${qpAnswer(q,index)}</span>${game.phase === 'reveal' ? `<span class="answer-tally">${isRight(q,index) ? '&#10003; - ' : '&#10005; - '}${h('{count} answers',{count:game.answerCounts[index]||0})}</span>` : ''}</div>`).join('')}</div>${game.phase==='reveal'?answerCandlePopups():''}${game.phase === 'question' ? '<div class="board-progress"><div data-time-progress></div></div>' : ''}<div class="board-question-footer"><span>${game.phase === 'reveal' && q.author ? `<span class="board-author"><span lang="he" dir="rtl">השאלה של ${e(q.author)}</span><span lang="en" dir="ltr">Question by <bdi>${e(q.author)}</bdi></span></span>` : h(game.phase === 'question' ? 'Choose your answer on the website or phone.' : 'Fast thinking. Friendly competition.')}</span><span id="board-answer-count"></span></div>`;
      else if (game.phase === 'leaderboard') { const rivalry=leaderboardRivalry();body=`<div class="board-leader-heading ${rivalry?'has-rivalry':''}"><span class="eyebrow">${h('A LITTLE HEALTHY COMPETITION')}</span><h1>${h('The leaderboard')}<span style="color:var(--lime)">.</span></h1><p>${h('{played} of {total} questions played. Anything can happen.',{played:game.questionIndex+1,total:quiz.questions.length})}</p><p class="scoring-note">${h(state.animalChoices?.theme==='animals'?'Correct answers earn 500-1000 speed points, plus up to 500 points for answers in a row.':'Correct answers earn 500-1000 speed points, up to 500 streak points, plus an 800-point Menorah Bonus on the eighth consecutive correct answer.')}</p>${rivalry}</div><div class="board-leaders">${sortedPlayers().slice(0,7).map((player,index)=>`<div class="board-leader" style="animation-delay:${index*60}ms"><span class="rank">${String(index+1).padStart(2,'0')}</span><span class="leader-character">${playerCharacter(player)}</span><span class="name">${isolate(player.name)} ${streakBadge(player.streak,player)}${reactionFor(player)!=='idle'?`<span class="reaction-caption reaction-caption-${reactionFor(player)}">${e(reactionText(reactionFor(player)))}</span>`:''}${festivalBonusHTML(player)}</span><span class="score">${number(player.score)} <small>${h('PTS')}</small></span></div>`).join('')||`<p class="board-empty">${h('The first players will appear here.')}</p>`}</div><div class="board-next-bottom"><button type="button" class="button lime board-next" data-action="next" ${busy ? 'disabled' : ''}>${h(nextLabel('leaderboard',game.questionIndex+1>=quiz.questions.length))} ${icon('arrow')}</button></div>`; }
      else { const players=sortedPlayers(); body=`<div class="board-leader-heading"><span class="eyebrow">${h('THE GUESSES. THE GLORY. THE GOOD TIMES.')}</span><h1>${h('A round of applause')}<span style="color:var(--lime)">!</span></h1><p>${h('Thanks for playing.')}</p><div class="board-finished-title">${qpTitle(quiz)}</div></div>${players.length ? `<div class="podium">${[1,0,2].filter(index=>players[index]).map(index=>`<div class="podium-item ${index === 0 ? 'first' : index === 2 ? 'third' : 'second'}" style="animation-delay:${index*100}ms">${podiumCharacter(players[index],index)}<div class="podium-name">${isolate(players[index].name)}</div><div class="podium-score">${h('{score} points',{score:number(players[index].score)})}</div>${festivalBonusHTML(players[index])}<div class="podium-block">${index+1}</div></div>`).join('')}</div><p class="board-summary">${h('{players} players. One great time together.',{players:players.length})}</p>` : `<p class="board-empty">${h('The next round has your name on it.')}</p>`}`; }
      const boardAction = game.phase === 'lobby' ? ['start','Start game','play'] : ['idle','finished'].includes(game.phase) ? ['lobby','New lobby','plus'] : null;
      const boardButton = boardAction ? `<button type="button" class="button lime small board-start" data-action="${boardAction[0]}" ${busy ? 'disabled' : ''}>${icon(boardAction[2])} ${h(boardAction[1])}</button>` : '';
      app.innerHTML=`<div class="board-shell"><div id="board-offline" class="board-connection-error" hidden>${h('Connection interrupted. Reconnecting to your local game server...')}</div><header class="board-top"><div class="brand" dir="ltr">${brand}</div><div class="board-top-right">${boardButton}${languageToggle()}<span class="board-status"><span class="status-dot"></span><span>${h(phaseLabels[game.phase])}</span></span>${['question','reveal','leaderboard'].includes(game.phase)?`<button class="button lime small" data-action="next">${h(nextLabel(game.phase,game.questionIndex+1>=quiz.questions.length))} ${icon('arrow')}</button>`:''}<button class="icon-button" data-fullscreen title="${h('Toggle full screen')}" aria-label="${h('Toggle full screen')}">${icon('full')}</button></div></header><main class="board-main ${['idle','lobby'].includes(game.phase)?'board-main-lobby':''}">${body}</main>${['idle','lobby'].includes(game.phase)?'':boardJoinFooter()}</div>`;
    }
    if ($('#board-answer-count')) $('#board-answer-count').textContent=t('{answered} / {total} answered',{answered:game.answeredCount,total:game.players.length});
    if ($('#board-offline')) $('#board-offline').hidden=online;
    updateTimer();
  }

  function updateTimer() {
    updateAnimalCountdowns();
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
      const response = await fetch(isBoard ? '/api/state' : '/api/state?view=host', {cache:'no-store',signal:AbortSignal.timeout(8000)});
      if (!response.ok) throw new Error(`Server returned ${response.status}.`);
      const next = await response.json();
      const first = !state;
      const previousHistory = JSON.stringify(state?.history);
      if (eventVersion !== eventMutationVersion && state?.status.event) next.status.event = state.status.event;
      else if (next.status.event) eventUnconfirmed = false;
      state = next;
      // Online: each lobby has a random join code (the same code works on the phone line),
      // and the game's theme and size decide which characters there are.
      if (state.cloud) state.settings.joinCode = state.cloud.code || '';
      globalThis.PartyCharacters?.setup?.({theme:state.animalChoices?.theme,count:state.animalChoices?.count});
      online = true;
      clockOffset = state.serverNow - Date.now();
      if (isBoard) renderBoard();
      else {
        if (first) renderView();
        else if (view === 'studio') updateStudio();
        else if (view === 'results' && previousHistory !== JSON.stringify(state.history)) renderResults();
        else if (view === 'setup') updateSetup();
        else if (view === 'editor' && draft && !busy && JSON.stringify(state.quiz) !== draftBase) {
          // The saved quiz changed elsewhere (e.g. a question approved on the admin page).
          if (!dirty) setDraft(state.quiz);
          else {
            const known = new Set([...JSON.parse(draftBase).questions, ...draft.questions].map(q => q.id));
            draft.questions.push(...cloneQuiz(state.quiz).questions.filter(q => !known.has(q.id)));
            draftBase = JSON.stringify(state.quiz);
          }
          selectedQuestion = Math.min(selectedQuestion, Math.max(0, draft.questions.length - 1));
          renderEditor();
        }
        else if (view === 'editor') {
          $('#editor-fields').disabled = liveGame() || busy;
          $('#save-quiz').disabled = liveGame() || busy;
          $('#editor-lock').hidden = !liveGame();
          $('[data-editor-action="add"]').disabled = liveGame() || busy;
        }
      }
    } catch (error) {
      online = false;
      if ($('#loading-message')) $('#loading-message').textContent = t('Could not reach the local server. Start Rosenthal Channukah and leave this page open to reconnect automatically.');
      if ($('#board-offline')) $('#board-offline').hidden = false;
    } finally {
      pollBusy = false;
      const connection = $('#connection');
      if (connection) { connection.classList.toggle('offline', !online); $('span:last-child', connection).textContent = t(online ? 'Local server connected' : 'Reconnecting to server'); }
      if (!isBoard && state) {
        updateEventUI();
        if (view === 'setup') { updateShareUI(); updateAnimalSettings(); updateAutoSettings(); }
        else if (view === 'studio') updateAnimalUI();
      }
    }
  }

  async function navigate(next, index) {
    if (busy) { toast(t('Just a moment - finishing your last action.')); return; }
    if (next === view && index === undefined) return;
    if (view === 'editor' && dirty && !window.confirm(t('Leave the editor with unsaved changes? Your changes will remain in this tab until you reload.'))) return;
    if (next === 'editor' && !dirty) setDraft(state.quiz);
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
      if (!event.originConfigured || !['disabled','restored'].includes(event.phase)) return;
      if (!await confirmPhonePIN()) return;
      payload = {action,untilClose:true};
    } else if (action === 'restore') {
      if (event.phase !== 'attention') return;
      if (!window.confirm(t('Restore the original phone routing?'))) return;
    } else return;
    eventBusy = true;
    eventMutationVersion++;
    updateEventUI();
    try {
      const result = await api('/api/event',payload);
      eventMutationVersion++;
      if (result.event) state.status.event = result.event;
      toast(t(action === 'activate' ? 'Activation requested. Watch the event status for confirmation.' : 'Restoration requested. Keep Rosenthal Channukah running until it is confirmed.'));
      await refresh();
    } catch (error) { eventMutationVersion++; eventUnconfirmed = true; toastError(error); await refresh(); }
    finally { eventBusy = false; updateEventUI(); }
  }

  async function gameAction(action) {
    if (busy) return;
    let joinCode;
    if (action === 'lobby') {
      const dialog = $('#confirm-dialog');
      if ($('#lobby-code')) $('#lobby-code').value = state.settings.joinCode || '';
      const answer = await new Promise(resolve => { dialog.returnValue = ''; dialog.addEventListener('close', () => resolve(dialog.returnValue), {once:true}); dialog.showModal(); });
      if (answer !== 'confirm') return;
      joinCode = cloudMode ? undefined : $('#lobby-code').value.trim();
    }
    if (action === 'finish' && state.game.phase !== 'leaderboard' && !window.confirm(t('Finish this game now? The current results will be saved.'))) return;
    busy = true;
    if (isBoard) { const button = $('.board-start'); if (button) button.disabled = true; }
    else if (view === 'studio') updateStudio();
    try {
      if (dirty && action === 'lobby') toast(t('Starting with the saved quiz. Your unsaved draft is still in the editor.'));
      await api('/api/game', {action,...(joinCode !== undefined ? {joinCode} : {})});
      await refresh();
    } catch (error) { toastError(error); }
    finally {
      busy = false;
      if (isBoard) { const button = $('.board-start'); if (button) button.disabled = !online; }
      else if (view === 'studio') updateStudio();
    }
  }

  const editorLangs = () => Array.isArray(draft?.languages) && draft.languages.length ? draft.languages : ['he','en'];
  const TITLE_FIELD = { he:['quiz-title-he','Quiz title - Hebrew','titleHe'], en:['quiz-title','Quiz title - English','title'], yi:['quiz-title-yi','Quiz title - Yiddish','titleYi'], fr:['quiz-title-fr','Quiz title - French','titleFr'] };
  const TEXT_FIELD = { he:['question-text-he','Question - Hebrew','textHe'], en:['question-text','Question - English','text'], yi:['question-text-yi','Question - Yiddish','textYi'], fr:['question-text-fr','Question - French','textFr'] };
  const ANSWER_FIELD = { he:['answer-he','data-answer-he','answersHe','Answer {number} - Hebrew','Hebrew'], en:['answer','data-answer','answers','Answer {number} - English','English'], yi:['answer-yi','data-answer-yi','answersYi','Answer {number} - Yiddish','Yiddish'], fr:['answer-fr','data-answer-fr','answersFr','Answer {number} - French','French'] };
  const ANSWER_HINT = { he: n => `תשובה ${n}`, en: n => `Answer ${n}`, yi: n => `ענטפער ${n}`, fr: n => `Réponse ${n}` };
  function answerInput(q, l, index) {
    const [id, attr, field, placeholder, name] = ANSWER_FIELD[l], dir = ['en','fr'].includes(l) ? 'ltr' : 'rtl';
    // The label and the hint follow the field's own language, so Hebrew sits on the right and English on the left.
    return `<label for="${id}-${index}" class="answer-language-label" dir="${dir}">${h(name)}</label><input id="${id}-${index}" lang="${l}" dir="${dir}" type="text" ${attr}="${index}" value="${e(q[field]?.[index] ?? '')}" maxlength="300" placeholder="${e(ANSWER_HINT[l](index+1))}" aria-label="${h(placeholder,{number:index+1})}">`;
  }
  async function saveQuiz() {
    if (busy || liveGame()) return;
    const filled = value => Boolean(String(value ?? '').trim());
    for (const q of draft.questions) {
      // Rows the host left completely blank are dropped, keeping the marked answer.
      const keep = q.answers.map((answer,index)=>filled(answer)||filled(q.answersHe[index])||filled(q.answersYi?.[index])||filled(q.answersFr?.[index]));
      if (!keep.some(Boolean)) continue;
      const correct = rightAnswers(q).filter(i => keep[i]).map(i => keep.slice(0,i).filter(Boolean).length);
      q.answers = q.answers.filter((_,index)=>keep[index]); q.answersHe = q.answersHe.filter((_,index)=>keep[index]); q.answersYi = (q.answersYi||[]).filter((_,index)=>keep[index]); q.answersFr = (q.answersFr||[]).filter((_,index)=>keep[index]); setRight(q, correct);
    }
    if(!filled(draft.title)&&!filled(draft.titleHe)&&!filled(draft.titleYi)&&!filled(draft.titleFr)){renderEditor();toast(t('Give the quiz a title.'),true);$('#'+TITLE_FIELD[editorLangs()[0]][0])?.focus();return;}
    for(let index=0;index<draft.questions.length;index++){
      const q=draft.questions[index];let selector,key;
      if(!filled(q.text)&&!filled(q.textHe)&&!filled(q.textYi)&&!filled(q.textFr)){selector='#'+TEXT_FIELD[editorLangs()[0]][0];key='Question {number} needs text.';}
      else if(!q.answers.some((answer,i)=>filled(answer)||filled(q.answersHe[i])||filled(q.answersYi?.[i])||filled(q.answersFr?.[i]))){selector='#'+ANSWER_FIELD[editorLangs()[0]][0]+'-0';key='Question {number} needs at least one answer.';}
      if(selector){selectedQuestion=index;renderEditor();toast(t(key,{number:index+1}),true);$(selector)?.focus();return;}
    }
    busy=true;$('#editor-fields').disabled=true;$('#save-quiz').disabled=true;
    try{const result=await api('/api/quiz',draft,'PUT');setDraft(result.quiz);state.quiz=cloneQuiz(result.quiz);dirty=false;await refresh();toast(t('Quiz saved. Ready for its big moment.'));}catch(error){toastError(error);}finally{busy=false;renderEditor();}
  }
  function editorAction(action, answerIndex) {
    if (liveGame() || busy) return;
    if (action === 'upload') { $('#image-upload').click(); return; }
    if (action === 'add') { if (draft.questions.length >= 100) { toast(t('One quiz can have up to 100 questions.'),true); return; } draft.questions.push(blankQuestion()); selectedQuestion = draft.questions.length-1; }
    if (action === 'delete') { if (draft.questions.length < 2 || !window.confirm(t('Delete this question from your draft? Save the quiz to make this change permanent.'))) return; draft.questions.splice(selectedQuestion,1); selectedQuestion = Math.max(0,selectedQuestion-1); }
    if (action === 'up' || action === 'down') { const target = selectedQuestion + (action === 'up' ? -1 : 1); if (!draft.questions[target]) return; [draft.questions[selectedQuestion],draft.questions[target]] = [draft.questions[target],draft.questions[selectedQuestion]]; selectedQuestion = target; }
    if (action === 'remove-image') draft.questions[selectedQuestion].image = null;
    if (action === 'add-answer') { const q = draft.questions[selectedQuestion]; if (q.answers.length >= 4) return; q.answers.push(''); q.answersHe.push(''); (q.answersYi ||= []).push(''); (q.answersFr ||= []).push(''); }
    if (action === 'remove-answer') {
      const q = draft.questions[selectedQuestion], index = Number(answerIndex);
      if (q.answers.length <= 1 || !(index >= 0 && index < q.answers.length)) return;
      q.answers.splice(index,1); q.answersHe.splice(index,1); q.answersYi?.splice(index,1); q.answersFr?.splice(index,1);
      setRight(q, rightAnswers(q).filter(i => i !== index).map(i => i > index ? i-1 : i));
    }
    markDirty();
    renderEditor();
    if (action === 'add') $('#question-text-he').focus();
  }

  async function uploadImage(file) {
    if (!file || busy || liveGame()) return;
    if (!['image/jpeg','image/png','image/webp','image/gif'].includes(file.type)) { toast(t('Choose a JPG, PNG, WebP or GIF image.'),true); return; }
    if (file.size > 8*1024*1024) { toast(t('That image is too large. Choose one under 8 MB.'),true); return; }
    const target = draft.questions[selectedQuestion];
    busy = true;
    $('#editor-fields').disabled = true;
    $('#save-quiz').disabled = true;
    try {
      const data = await new Promise((resolve,reject) => { const reader = new FileReader(); reader.onload = () => resolve(String(reader.result).split(',')[1]); reader.onerror = () => reject(new Error(t('Could not read that image. Try another file.'))); reader.readAsDataURL(file); });
      const result = await api('/api/upload',{name:file.name,type:file.type,data});
      target.image = result.url;
      markDirty();
      toast(t('Image added. Save your quiz to keep it.'));
    } catch(error) { toastError(error); }
    finally { busy = false; renderEditor(); }
  }

  function beginRename(id) {
    const player = state.game.players.find(item => item.id === id);
    const row = [...document.querySelectorAll('[data-player]')].find(item => item.dataset.player === id);
    if (!player || !row) return;
    const name = $('.player-name',row);
    const input = document.createElement('input');
    input.className = 'rename-input'; input.value = player.hostName ? '' : player.name; input.placeholder = player.name; input.maxLength = 40; input.dir='auto'; input.setAttribute('aria-label',t('Rename {name}',{name:player.hostName || player.name})+'. '+t('Player name; press Enter to save, Escape to cancel'));
    name.replaceWith(input); input.focus(); input.select();
    let done = false;
    const finish = async save => { if (done) return; done = true; const value = input.value.trim(); input.disabled = true; if (save && value && value !== player.name) { try { await api('/api/player',{id,name:value}); await refresh(); } catch(error) { toastError(error); } } input.blur(); delete $('#player-list').dataset.playersKey; updateStudio(); };
    input.addEventListener('keydown', event => { if (event.key === 'Enter') { event.preventDefault(); finish(true); } if (event.key === 'Escape') finish(false); });
    input.addEventListener('blur', () => finish(true));
  }

  document.addEventListener('click', async event => {
    const language = event.target.closest('[data-locale]');
    if(language) { changeLocale(language.dataset.locale); return; }
    const nav = event.target.closest('[data-nav]');
    if (nav && state) { event.preventDefault(); navigate(nav.dataset.nav); return; }
    const eventButton = event.target.closest('[data-event-action]');
    if (eventButton) { eventAction(eventButton.dataset.eventAction); return; }
    const animal = event.target.closest('[data-demo-animal]');
    if(animal) { chooseDemoAnimal(Number(animal.dataset.demoAnimal)); return; }
    const action = event.target.closest('[data-action]');
    if (action) { gameAction(action.dataset.action); return; }
    const edit = event.target.closest('[data-edit-question]');
    if (edit) { navigate('editor',Number(edit.dataset.editQuestion)); return; }
    const questionButton = event.target.closest('[data-question]');
    if (questionButton) { if (!busy) { selectedQuestion = Number(questionButton.dataset.question); renderEditor(); } return; }
    const editAction = event.target.closest('[data-editor-action]');
    if (editAction) { editorAction(editAction.dataset.editorAction, editAction.dataset.answerIndex); return; }
    if (event.target.closest('#suggest-translations')) { await suggestTranslations(); return; }
    if (event.target.closest('#choose-quiz-file')) { $('#quiz-file').click(); return; }
    if (event.target.closest('#save-quiz')) { saveQuiz(); return; }
    const rename = event.target.closest('[data-rename]');
    if (rename) { beginRename(rename.dataset.rename); return; }
    const answer = event.target.closest('[data-demo-answer]');
    if (answer && !busy) {
      busy = true; updateDemo();
      try { await api('/api/demo/answer',{playerId:demoPlayer,answer:Number(answer.dataset.demoAnswer)}); await refresh(); toast(t('Answer locked in!')); } catch(error) { toastError(error); }
      finally { busy = false; updateDemo(); }
      return;
    }
    if (event.target.closest('[data-demo-disconnect]') && demoPlayer && !busy) {
      busy = true;
      try { await api('/api/demo/disconnect',{playerId:demoPlayer}); await refresh(); toast(t('Demo player disconnected.')); } catch(error) { toastError(error); }
      finally { busy = false; updateDemo(); }
    }
    if (event.target.closest('[data-fullscreen]')) {
      try { if (document.fullscreenElement) await document.exitFullscreen(); else await document.documentElement.requestFullscreen(); } catch { toast(t('Full screen is unavailable here. Try the browser full screen shortcut.')); }
    }
  });

  // N or Page Down (what most presentation clickers send) moves to the next step.
  document.addEventListener('keydown', event => {
    if (event.defaultPrevented || event.ctrlKey || event.metaKey || event.altKey || !state || busy) return;
    if (event.target.closest?.('input,textarea,select,[contenteditable="true"],dialog')) return;
    if (!isBoard && view !== 'studio') return;
    if (!['n','N','PageDown'].includes(event.key) || !['lobby','question','reveal','leaderboard'].includes(state.game.phase)) return;
    event.preventDefault(); gameAction(state.game.phase === 'lobby' ? 'start' : 'next');
  });
  document.addEventListener('input', event => {
    const node = event.target;
    if(['auto-on','auto-results','auto-board'].includes(node.id)) autoForm.touched=true;
    if(node.id === 'animal-choice-seconds') { animalSettingsForm.value=node.value; animalSettingsForm.touched=true; }
    if (node.dataset.shareField) { shareForm.publicUrl=node.value; shareForm.touched=true; }
    if (node.dataset.quizField) { draft[node.dataset.quizField] = node.value; markDirty(); }
    if (node.dataset.qField) {
      const key = node.dataset.qField;
      draft.questions[selectedQuestion][key] = ['text','textHe','textYi','textFr'].includes(key) ? node.value : Number(node.value);
      markDirty();
      if (['zoom','focusX','focusY'].includes(key)) {
        const output = $(key === 'zoom' ? '#zoom-value' : key === 'focusX' ? '#focus-x-value' : '#focus-y-value');
        output.textContent = `${node.value}${key === 'zoom' ? '×' : '%'}`;
        updateImagePreview();
      }
      if (['text','textHe','textYi','textFr'].includes(key)) { const q=draft.questions[selectedQuestion], langs=editorLangs(); $('.question-item.selected strong').textContent=langs.map(l => q[TEXT_FIELD[l][2]]).find(text => String(text ?? '').trim()) || q.textHe || q.text || q.textYi || q.textFr || t('Untitled question'); }
    }
    if (node.dataset.answerFr !== undefined) { draft.questions[selectedQuestion].answersFr[Number(node.dataset.answerFr)] = node.value; markDirty(); }
    if (node.dataset.answerYi !== undefined) { draft.questions[selectedQuestion].answersYi[Number(node.dataset.answerYi)] = node.value; markDirty(); }
    if (node.dataset.answerHe !== undefined) { draft.questions[selectedQuestion].answersHe[Number(node.dataset.answerHe)] = node.value; markDirty(); }
    if (node.dataset.answer !== undefined) { draft.questions[selectedQuestion].answers[Number(node.dataset.answer)] = node.value; markDirty(); }
    if (node.name === 'correct-answer') {
      // Tick every right answer; at least one must stay ticked.
      const picked = [...document.querySelectorAll('input[name=correct-answer]:checked')].map(box => Number(box.value));
      if (!picked.length) { node.checked = true; return; }
      setRight(draft.questions[selectedQuestion], picked); markDirty();
    }
  });
  document.addEventListener('change', event => {
    if (event.target.id === 'quiz-lang-1' || event.target.id === 'quiz-lang-2') {
      const first = $('#quiz-lang-1').value, second = event.target.id === 'quiz-lang-1' && $('#quiz-lang-2').value === first ? '' : $('#quiz-lang-2').value;
      const list = second ? [first, second] : [first];
      draft.languages = list.join(',') === 'he,en' ? undefined : list; markDirty();
      renderEditor(); // show the boxes for the chosen languages only
    }
    if (event.target.id === 'quiz-file') { const file = event.target.files[0]; event.target.value = ''; importQuizFile(file); }
    if(event.target.id === 'demo-animal-player') { demoAnimalPlayer=event.target.value; updateAnimalUI(); }
    if (event.target.id === 'image-upload') uploadImage(event.target.files[0]);
    if (event.target.id === 'demo-select') { rememberDemo(event.target.value); updateDemo(); }
  });
  document.addEventListener('submit', async event => {
    if(event.target.id === 'auto-settings-form') { event.preventDefault(); saveAutoSettings(); return; }
    if(event.target.id === 'animal-settings-form') { event.preventDefault(); saveAnimalSettings(); return; }
    if (event.target.id === 'share-form') { event.preventDefault(); saveShare(); return; }
    if (event.target.id === 'editor-form') { event.preventDefault(); return; }
    if (event.target.id !== 'demo-join') return;
    event.preventDefault();
    if (busy || !state.status.demoEnabled) return;
    const name = $('#demo-name').value.trim();
    if (!name) { $('#demo-name').focus(); return; }
    busy = true; updateDemo();
    try { const result = await api('/api/demo/join',{name}); rememberDemo(result.playerId); $('#demo-name').value = ''; await refresh(); toast(t('{name} is on the line!',{name})); }
    catch(error) { toastError(error); }
    finally { busy = false; updateDemo(); }
  });
  window.addEventListener('beforeunload', event => { if (dirty) { event.preventDefault(); event.returnValue = ''; } });
  applyLocale();
  if (isBoard) renderBoard(); else renderShell();
  refresh();
  setInterval(refresh,500);
  setInterval(updateTimer,100);
})();
