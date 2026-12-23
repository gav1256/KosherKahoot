import { createHash, createPublicKey, verify } from 'node:crypto';
import { AppError, requireThat } from './store.mjs';
import { claimAnimal, joinPlayer, submitAnswer } from './game.mjs';
import { animalPending, characterCount, characterIds } from './animals.mjs';

const MAX_EVENT_RECEIPTS = 2000;
const hash = value => createHash('sha256').update(value).digest('hex');
function speech(text) {
  const escaped = text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
  return { payload: `<speak><prosody rate="90%">${escaped}</prosody></speak>`, payload_type: 'ssml', voice: 'AWS.Polly.Matthew-Neural', service_level: 'premium', language: 'en-US' };
}
const phaseKey = g => `${g.id ?? 'idle'}:${g.questionIndex}:${g.phase}`;
// Dial-in numbers. TELNYX_PHONE_NUMBERS lists several, e.g. "IL:+97225550000,US:+18885550000,UK:+442012345678,CA:+14165550000";
// When set, that list is complete; otherwise TELNYX_PHONE_NUMBER (one number) is used. Every number reaches the same games.
// The country prefix is optional for Israel, the US, Canada and the UK (guessed from +972/+1 and the area code/+44); UK is stored as GB.
// Numbers are shown in the order listed, written the way people there write them.
const COUNTRY_ALIAS = { UK: 'GB' };
const DIAL_CODES = [['972', 'IL'], ['44', 'GB'], ['1', 'US']];
// Canada shares +1 with the US; its area codes tell them apart (CA: in the list also works).
const CANADA_AREA_CODES = new Set('204 226 236 249 250 257 263 289 306 343 354 365 367 368 382 387 403 416 418 428 431 437 438 450 460 468 474 506 514 519 548 579 581 584 587 604 613 639 647 672 683 705 709 742 753 778 780 782 807 819 825 867 873 879 902 905 942'.split(' '));
export function phoneCountry(number) {
  const digits = String(number ?? '').replace(/\D/g, '');
  const country = String(number ?? '').trim().startsWith('+') || digits.length > 10 ? DIAL_CODES.find(([code]) => digits.startsWith(code))?.[1] ?? '' : '';
  return country === 'US' && digits.length === 11 && CANADA_AREA_CODES.has(digits.slice(1, 4)) ? 'CA' : country;
}
// "+97239707202" -> "+972 3-970-7202", "+18455528767" -> "+1 845-552-8767", "+442071234567" -> "+44 20 7123 4567".
// Anything not recognised is returned as it was typed.
export function formatPhone(number) {
  const raw = String(number ?? '').trim(), digits = raw.replace(/\D/g, '');
  const country = phoneCountry(raw);
  if ((country === 'US' || country === 'CA') && digits.length === 11) return `+1 ${digits.slice(1, 4)}-${digits.slice(4, 7)}-${digits.slice(7)}`;
  if (country === 'IL') {
    const n = digits.slice(3);
    if (n.length === 9 && /^[57]/.test(n)) return `+972 ${n.slice(0, 2)}-${n.slice(2, 5)}-${n.slice(5)}`;
    if (n.length === 8 && /^[2-489]/.test(n)) return `+972 ${n[0]}-${n.slice(1, 4)}-${n.slice(4)}`;
    if (n.length === 10 && /^1[78]00/.test(n)) return `+972 ${n.slice(0, 1)}-${n.slice(1, 4)}-${n.slice(4, 7)}-${n.slice(7)}`;
  }
  if (country === 'GB') {
    const n = digits.slice(2);
    if (n.length === 10) {
      if (/^2/.test(n)) return `+44 ${n.slice(0, 2)} ${n.slice(2, 6)} ${n.slice(6)}`; // London 20, Cardiff 29...
      if (/^1(1\d|\d1)/.test(n) || /^[389]/.test(n)) return `+44 ${n.slice(0, 3)} ${n.slice(3, 6)} ${n.slice(6)}`; // 0161, 0121, 0300, 0800...
      if (/^1/.test(n)) return `+44 ${n.slice(0, 4)} ${n.slice(4)}`; // 01632 960000
      if (/^7/.test(n)) return `+44 ${n.slice(0, 4)} ${n.slice(4)}`; // mobile 07xxx
    }
    if (n.length === 9 && /^[18]/.test(n)) return `+44 ${n.slice(0, 4)} ${n.slice(4)}`;
  }
  return raw;
}
export function phoneNumbersFrom(env = {}) {
  const out = [], seen = new Set();
  const add = (country, number) => {
    const digits = String(number ?? '').replace(/\D/g, '');
    if (digits.length < 7 || seen.has(digits)) return;
    seen.add(digits);
    const named = COUNTRY_ALIAS[country] ?? country;
    const code = /^[A-Z]{2}$/.test(named ?? '') ? named : phoneCountry(number) || (digits.startsWith('972') ? 'IL' : digits.startsWith('1') ? 'US' : '');
    out.push({ country: code, number: formatPhone(number) });
  };
  for (const part of String(env.TELNYX_PHONE_NUMBERS ?? '').split(',')) {
    const m = part.trim().match(/^(?:([A-Za-z]{2})\s*[:=]\s*)?(\+?[\d\s()-]+)$/);
    if (m) add(m[1]?.toUpperCase(), m[2]);
  }
  if (!out.length) add('', env.TELNYX_PHONE_NUMBER);
  return out;
}
export function isOurNumber(numbers, to) {
  const destination = typeof to === 'string' ? to.replace(/\D/g, '') : '';
  return !numbers.length || numbers.some(n => n.number.replace(/\D/g, '') === destination);
}
export function roundState(g) { return Buffer.from(`partyline:${g.id}:${g.questionIndex}`).toString('base64'); }
// Keys can arrive before Telnyx applies the question prompt (slow command queue
// with many callers, or a prompt that failed to send). The time window checks
// still stop late keys; only a key tagged with another round is refused.
function currentRoundKey(clientState, g) {
  return clientState == null || clientState === '' || clientState === roundState(g);
}
function webhookPublicKey(value) {
  if (typeof value !== 'string') throw new Error('Invalid key');
  if (value.includes('BEGIN PUBLIC KEY')) return createPublicKey(value.replaceAll('\\n', '\n'));
  if (!/^[A-Za-z0-9+/]{43}=$/.test(value)) throw new Error('Invalid key');
  const bytes = Buffer.from(value, 'base64');
  return createPublicKey({ key: Buffer.concat([Buffer.from('302a300506032b6570032100', 'hex'), bytes]), format: 'der', type: 'spki' });
}
export function webhookKeyReady(value) {
  try { return webhookPublicKey(value).asymmetricKeyType === 'ed25519'; } catch { return false; }
}
export function verifyWebhook(raw, headers, publicKey, now = Date.now()) {
  requireThat(publicKey, 'Webhook public key is not configured.', 503);
  const timestamp = headers['telnyx-timestamp'], signature = headers['telnyx-signature-ed25519'];
  requireThat(typeof timestamp === 'string' && /^\d{1,12}$/.test(timestamp) && Math.abs(now / 1000 - Number(timestamp)) <= 300, 'Invalid or expired webhook timestamp.', 401);
  requireThat(typeof signature === 'string' && /^[A-Za-z0-9+/]{86}==$/.test(signature), 'Invalid webhook signature.', 401);
  let valid = false;
  try {
    const key = webhookPublicKey(publicKey);
    valid = key.asymmetricKeyType === 'ed25519' && verify(null, Buffer.concat([Buffer.from(`${timestamp}|`), raw]), key, Buffer.from(signature, 'base64'));
  } catch { /* configuration and signature failures never expose key material */ }
  requireThat(valid, 'Invalid webhook signature.', 401);
}
function callerPhone(from) {
  const input = typeof from === 'string' ? from.trim() : '';
  const digits = /^\+?[\d ().-]{7,24}$/.test(input) ? input.replace(/\D/g, '') : '';
  return digits.length >= 7 && digits.length <= 15 ? `${input.startsWith('+') ? '+' : ''}${digits}` : null;
}
// A player who joined by phone (see callerIdentity), not on the web.
export const isCaller = player => /^(phone|call):/.test(player.identity);
// A caller with a hidden number who hung up. Calling again makes a new player, so this one must not keep a phone place.
export const goneHidden = player => /^call:/.test(player.identity) && !player.connected;
export function callerIdentity(from, callId) {
  // SIP application notifications are not caller phone numbers. Anonymous callers
  // deliberately cannot reclaim somebody else's score.
  const phone = callerPhone(from), normalized = phone?.replace(/\D/g, '');
  return phone
    ? { identity: `phone:${hash(normalized)}`, name: `Caller •${normalized.slice(-4)}` }
    : { identity: `call:${hash(callId)}`, name: `Caller ${hash(callId).slice(0, 4).toUpperCase()}` };
}
function enqueue(d, callId, action, body, key) {
  const command_id = hash(`${callId}:${key}:${action}`).slice(0, 32);
  if (d.commands.some(c => c.id === command_id)) return command_id;
  d.commands.push({ id: command_id, callId, action, body: { ...body, command_id }, status: 'queued' });
  return command_id;
}
function callKey(d, callId, now) {
  const c = d.calls[callId], player = d.game.players.find(p => p.id === c.playerId);
  const attempt = c.choiceGameId === d.game.id ? c.choiceAttempt ?? 0 : 0;
  const choice = c.capacity ? `full:${now >= c.capacityEndsAt}` : c.joined ? `${player?.avatar}:${player?.animalChoiceEndsAt}:${attempt}` : 'code';
  return `${phaseKey(d.game)}:${c.joined}:${c.attempt ?? 0}:${choice}`;
}
function announceCall(d, callId, now) {
  const c = d.calls[callId];
  if (!c || c.state !== 'answered') return;
  const g = d.game, key = callKey(d, callId, now), player = g.players.find(p => p.id === c.playerId);
  if (c.joined && (!player || player.currentCall !== callId)) {
    c.state = 'ended'; enqueue(d, callId, 'hangup', {}, 'stale-player'); return;
  }
  if (c.phaseKey === key) return;
  c.phaseKey = key;
  const previousGather = d.commands.find(cmd => cmd.id === c.gatherCommandId);
  for (const command of d.commands) if (command.callId === callId && command.status === 'queued' && !['answer', 'gather_stop', 'hangup'].includes(command.action)) command.status = 'cancelled';
  if (previousGather && ['sending', 'sent', 'uncertain'].includes(previousGather.status)) enqueue(d, callId, 'gather_stop', {}, `${key}:stop`);
  c.gatherCommandId = null;
  if (c.capacity) {
    if (now >= c.capacityEndsAt) { c.state = 'ended'; enqueue(d, callId, 'hangup', {}, 'capacity-end'); return; }
    c.capacityState = Buffer.from(`capacity:${hash(callId)}`).toString('base64');
    enqueue(d, callId, 'speak', { ...speech(c.capacity === 'small' ? `Sorry, calling in is free only in games with under ${d.cloud.callersUnder} players. Please join on the website, or ask the host to open more phones.` : c.capacity === 'callers' ? `Sorry, all ${d.cloud.callers} phone places in this game are taken. Please join on the website.` : `Sorry, this game is full. It supports ${characterCount(g)} players. Please contact the host.`), client_state: c.capacityState, stop: 'all' }, key);
  } else if (!c.joined) {
    c.digits = '';
    c.codeState = Buffer.from(`code:${key}`).toString('base64');
    c.gatherCommandId = enqueue(d, callId, 'gather_using_speak', { ...speech('Welcome to the Rosenthal Hanukkah quiz. Enter the code on the screen, then press pound.'), minimum_digits: 1, maximum_digits: 128, valid_digits: '0123456789#*', terminating_digit: '', maximum_tries: 1, timeout_millis: 60000, inter_digit_timeout_millis: 60000, client_state: c.codeState }, key);
  } else if (animalPending(player)) {
    if (c.choiceGameId !== g.id) { c.choiceGameId = g.id; c.choiceAttempt = 0; c.choiceNotice = ''; }
    c.animalDigits = ''; c.animalOverflow = false; c.choiceStartedAt = now;
    c.choiceState = Buffer.from(`animal:${key}:${player.id}:${hash(callId).slice(0, 16)}`).toString('base64');
    const lobby = g.phase === 'lobby', gatherMs = lobby ? 60000 : Math.max(1000, player.animalChoiceEndsAt - now);
    const remaining = lobby ? 'You can choose until the host starts the game.' : `${Math.max(1, Math.ceil((player.animalChoiceEndsAt - now) / 1000))} seconds remaining.`;
    const notice = c.choiceNotice ? `${c.choiceNotice} ` : '';
    c.gatherCommandId = enqueue(d, callId, 'gather_using_speak', { ...speech(`${notice}Enter a character number from the screen, then press pound. ${(d.settings.theme ?? 'hanukkah') === 'hanukkah' && characterCount(g) === 50 ? 'Greek soldiers are 1 to 25. Maccabees are 26 to 50. ' : ''}${remaining}`), minimum_digits: 1, maximum_digits: 128, valid_digits: '0123456789#*', terminating_digit: '', maximum_tries: 1, timeout_millis: gatherMs, inter_digit_timeout_millis: gatherMs, client_state: c.choiceState }, key);
  } else if (g.phase === 'question') {
    // Silent listening: the board shows the question, so the phone says nothing
    // and simply waits for a number key until the timer ends.
    const ms = Math.max(1000, g.endsAt - now);
    c.gatherCommandId = enqueue(d, callId, 'gather', { minimum_digits: 1, maximum_digits: 128, valid_digits: '0123456789#*', terminating_digit: '', timeout_millis: ms, initial_timeout_millis: ms, inter_digit_timeout_millis: ms, client_state: roundState(g) }, key);
  } else if (g.phase === 'reveal' || g.phase === 'leaderboard') {
    // Quiet between questions too; the board shows the answer and the scores.
  } else {
    const text = g.phase === 'finished' ? 'Game over. See your score on the screen. Thanks for playing!' : 'You are in. Stay on the line and watch the screen.';
    const assigned = c.animalAnnouncedGame !== g.id || c.animalAnnouncedAvatar !== player.avatar;
    enqueue(d, callId, 'speak', { ...speech(`${assigned && Number.isInteger(player.avatar) ? `Your character is number ${player.avatar + 1}. ` : ''}${text}`), stop: 'all' }, key);
    c.animalAnnouncedGame = g.id; c.animalAnnouncedAvatar = player.avatar;
  }
}
export class Telnyx {
  constructor(store, game, { apiKey = '', publicKey = '', phoneNumber = '', phoneNumbers = null, fetchImpl = (...args) => globalThis.fetch(...args), now = Date.now, timeoutMs = 3500, event = null } = {}) {
    Object.assign(this, { store, game, apiKey, publicKey, phoneNumber, fetchImpl, now, timeoutMs, event });
    this.phoneNumbers = phoneNumbers ?? (phoneNumber ? [{ country: '', number: phoneNumber }] : []);
    this.running = null; this.closed = false; this.controllers = new Set();
    this.callNumbers = new Map(); this.playerNumbers = new Map();
  }
  pruneHostNames() {
    const players = new Map(this.store.data.game.players.map(player => [player.id, player]));
    for (const [id, value] of this.playerNumbers) {
      const player = players.get(id);
      if (!player || player.nameCustomized || player.name !== value.defaultName) this.playerNumbers.delete(id);
    }
    for (const [id, value] of this.callNumbers) {
      const call = this.store.data.calls[id];
      if (!call || ['ended', 'replaced'].includes(call.state) || call.capacity || this.now() - value.at > 300000) this.callNumbers.delete(id);
    }
    while (this.callNumbers.size > 64) this.callNumbers.delete(this.callNumbers.keys().next().value);
  }
  hostName(playerId) {
    this.pruneHostNames(); return this.playerNumbers.get(playerId)?.number;
  }
  announce() {
    this.game.tick();
    this.pruneHostNames();
    if (this.event && !this.event.allowsCalls()) return;
    const calls = Object.entries(this.store.data.calls).filter(([, c]) => c.state === 'answered');
    if (calls.some(([id, c]) => c.phaseKey !== callKey(this.store.data, id, this.now()))) this.store.transact(d => { for (const [id] of calls) announceCall(d, id, this.now()); });
  }
  receive(raw, headers) {
    verifyWebhook(raw, headers, this.publicKey, this.now());
    let envelope;
    try { envelope = JSON.parse(raw.toString('utf8')); } catch { throw new AppError('Invalid webhook JSON.'); }
    const event = envelope?.data, p = event?.payload;
    requireThat(event && typeof event.id === 'string' && event.id.length > 0 && event.id.length <= 200 && typeof event.event_type === 'string' && event.event_type.length > 0 && p && typeof p === 'object' && !Array.isArray(p), 'Invalid webhook event.');
    const callId = p.call_control_id;
    requireThat(typeof callId === 'string' && callId.length > 0 && callId.length <= 500 && !['__proto__', 'constructor', 'prototype'].includes(callId), 'Invalid call ID.');
    if (this.event?.gated && !this.event.controlsConnection(p.connection_id)) return { ignored: true };
    if (this.store.data.events.includes(event.id)) return { duplicate: true };
    const receivedAt = this.now(); this.game.tick(receivedAt);
    this.store.transact(d => {
      d.events.push(event.id);
      if (d.events.length > MAX_EVENT_RECEIPTS) d.events.splice(0, d.events.length - MAX_EVENT_RECEIPTS);
      let c = Object.hasOwn(d.calls, callId) ? d.calls[callId] : null;
      if (this.event?.gated && !this.event.allowsCalls(p.connection_id) && ['call.initiated', 'call.answered', 'call.dtmf.received'].includes(event.event_type)) {
        if (c || event.event_type === 'call.initiated' && p.direction === 'incoming') {
          c ??= d.calls[callId] = { state: 'ended', joined: false, connectionId: p.connection_id };
          c.state = 'ended';
          for (const command of d.commands) if (command.callId === callId && command.status === 'queued' && command.action !== 'hangup') command.status = 'cancelled';
          if (!d.commands.some(command => command.callId === callId && command.action === 'hangup' && command.status !== 'cancelled')) enqueue(d, callId, 'hangup', {}, 'event-disabled');
          const player = d.game.players.find(x => x.id === c.playerId);
          if (player?.currentCall === callId) { player.connected = false; player.currentCall = null; }
        }
        return;
      }
      if (event.event_type === 'call.initiated') {
        // Never answer outbound/application-created legs, or a terminal call.
        if (p.direction !== 'incoming' || c) return;
        if (!isOurNumber(this.phoneNumbers, p.to)) return;
        const caller = callerIdentity(p.from, callId);
        c = d.calls[callId] = { ...caller, state: 'ringing', joined: false, playerId: null, digits: '', phaseKey: null, connectionId: p.connection_id ?? null, initiatedAt: Date.parse(event.occurred_at) || this.now() };
        enqueue(d, callId, 'answer', { send_silence_when_idle: true }, 'answer');
      } else if (event.event_type === 'call.answered' && c?.state === 'ringing') {
        c.state = 'answered';
        if (!d.settings.joinCode) this.join(d, callId);
        announceCall(d, callId, this.now());
      } else if (event.event_type === 'call.hangup') {
        if (!c) { d.calls[callId] = { state: 'ended', joined: false }; return; }
        c.state = 'ended'; c.providerEnded = true;
        for (const cmd of d.commands) if (cmd.callId === callId && cmd.status === 'queued') cmd.status = 'cancelled';
        const player = d.game.players.find(x => x.id === c.playerId);
        if (player?.currentCall === callId) { player.connected = false; player.currentCall = null; }
      } else if (event.event_type === 'call.speak.ended' && c?.capacity && c.state === 'answered' && p.client_state === c.capacityState) {
        c.state = 'ended'; enqueue(d, callId, 'hangup', {}, 'capacity-end');
      } else if (event.event_type === 'call.dtmf.received' && c?.state === 'answered' && !c.capacity) {
        const digit = p.digit;
        if (!c.joined) {
          if (p.client_state !== c.codeState) return;
          if (/^[0-9]$/.test(digit) && c.digits.length < 8) c.digits += digit;
          else if (digit === '#') {
            if (c.digits === d.settings.joinCode) { this.join(d, callId); announceCall(d, callId, this.now()); }
            else { c.digits = ''; c.attempt = (c.attempt ?? 0) + 1; announceCall(d, callId, this.now()); }
          }
        } else if (animalPending(d.game.players.find(player => player.id === c.playerId))) {
          const player = d.game.players.find(player => player.id === c.playerId), occurred = Date.parse(event.occurred_at);
          // The first keys can reach us before Telnyx applies the prompt's client state.
          const matchingChoice = p.client_state == null || p.client_state === '' || p.client_state === c.choiceState;
          if (player.currentCall !== callId || !matchingChoice || !Number.isFinite(occurred) || occurred < c.choiceStartedAt || d.game.phase !== 'lobby' && occurred >= player.animalChoiceEndsAt || occurred > this.now() + 1000) return;
          if (/^[0-9]$/.test(digit)) {
            if (c.animalDigits.length < 3) c.animalDigits += digit; else c.animalOverflow = true;
          } else if (digit === '#') {
            const code = Number(c.animalDigits);
            try {
              requireThat(!c.animalOverflow && c.animalDigits.length > 0 && characterIds(d.game).includes(code - 1), 'Choose a valid animal number from the screen.');
              claimAnimal(d, c.playerId, code - 1, d.game.id, receivedAt); c.choiceNotice = '';
            } catch (error) {
              if (!(error instanceof AppError)) throw error;
              c.choiceNotice = error.status === 409 ? 'That animal is already taken. Please try another available number.' : 'That number is invalid. Please enter a number from the screen, then press pound.';
              c.choiceAttempt = (c.choiceAttempt ?? 0) + 1;
            }
            announceCall(d, callId, this.now());
          }
        } else if (/^[1-4]$/.test(digit)) {
          const occurred = Date.parse(event.occurred_at), g = d.game;
          // A delayed key from an earlier gather cannot answer the next question.
          if (!currentRoundKey(p.client_state, g) || !Number.isFinite(occurred) || occurred < g.startedAt || occurred > this.now() + 1000 || occurred >= g.endsAt) return;
          const player = g.players.find(x => x.id === c.playerId);
          if (player?.currentCall !== callId) return;
          try { submitAnswer(d, c.playerId, Number(digit) - 1, this.now()); } catch (error) { if (!(error instanceof AppError)) throw error; }
        }
      }
    });
    // Publish transient labels only after the signed event and accepted join
    // have committed successfully. Raw caller numbers never enter the store.
    const committed = this.store.data.calls[callId];
    if (event.event_type === 'call.initiated' && committed?.state === 'ringing') {
      const number = callerPhone(p.from);
      if (number && committed.identity === callerIdentity(p.from, callId).identity) this.callNumbers.set(callId, { number, at: receivedAt });
    }
    const player = committed?.joined && committed.state === 'answered' && this.store.data.game.players.find(player => player.id === committed.playerId && player.currentCall === callId);
    const known = this.callNumbers.get(callId);
    if (player && known && !player.nameCustomized && player.name === committed.name) this.playerNumbers.set(player.id, { number: known.number, defaultName: committed.name });
    this.pruneHostNames();
    return { accepted: true };
  }
  join(d, callId) {
    const c = d.calls[callId];
    const existing = d.game.players.find(p => p.identity === c.identity);
    // Online, the game's plan also limits how many may join by phone (cloud.callers; none = no limit).
    const present = d.game.players.filter(p => !goneHidden(p));
    const callersFull = !existing && Number.isInteger(d.cloud?.callers) && present.filter(isCaller).length >= d.cloud.callers;
    // Free call-in is for small games: no new callers once this one would reach cloud.callersUnder players.
    const tooBig = !existing && Number.isInteger(d.cloud?.callersUnder) && present.length + 1 >= d.cloud.callersUnder;
    if (existing?.animalLegacyOverflow || tooBig || callersFull || !existing && d.game.players.length >= characterCount(d.game)) {
      c.capacity = tooBig ? 'small' : callersFull ? 'callers' : true; c.capacityEndsAt = this.now() + 10000; return;
    }
    const previous = d.game.players.find(p => p.identity === c.identity)?.currentCall;
    if (previous && previous !== callId && d.calls[previous]) {
      if (d.calls[previous].initiatedAt > c.initiatedAt) {
        c.state = 'replaced'; enqueue(d, callId, 'hangup', {}, 'stale-call'); return;
      }
      d.calls[previous].state = 'replaced';
      for (const cmd of d.commands) if (cmd.callId === previous && cmd.status === 'queued') cmd.status = 'cancelled';
      enqueue(d, previous, 'hangup', {}, 'replaced');
    }
    c.playerId = joinPlayer(d, { identity: c.identity, name: c.name, callId, now: this.now() }).id;
    c.joined = true; c.digits = '';
  }
  // A caller who already entered this game's code on the shared phone line
  // (online version): the call is answered, so it joins straight away.
  adopt({ callId, from, connectionId = null, initiatedAt = this.now() }) {
    requireThat(typeof callId === 'string' && callId.length > 0 && callId.length <= 500 && !['__proto__', 'constructor', 'prototype'].includes(callId), 'Invalid call ID.');
    if (Object.hasOwn(this.store.data.calls, callId)) return { duplicate: true };
    this.game.tick();
    this.store.transact(d => {
      d.calls[callId] = { ...callerIdentity(from, callId), state: 'answered', joined: false, playerId: null, digits: '', phaseKey: null, connectionId, initiatedAt };
      this.join(d, callId);
      announceCall(d, callId, this.now());
    });
    const number = callerPhone(from), c = this.store.data.calls[callId];
    if (number) this.callNumbers.set(callId, { number, at: this.now() });
    const player = c.joined && this.store.data.game.players.find(p => p.id === c.playerId && p.currentCall === callId);
    if (player && number && !player.nameCustomized && player.name === c.name) this.playerNumbers.set(player.id, { number, defaultName: c.name });
    return { accepted: true, joined: Boolean(c.joined) };
  }
  endManagedCalls(eventId) {
    if (!this.event?.controlsConnection(this.event.gameId)) return;
    this.endCalls(`event-end:${eventId}`, c => c.connectionId === this.event.gameId);
  }
  // Ends these calls: no more prompts, one hang-up each.
  endCalls(key, which = () => true) {
    this.store.transact(d => {
      for (const [callId, c] of Object.entries(d.calls)) {
        if (c.providerEnded || !which(c)) continue;
        c.state = 'ended';
        for (const cmd of d.commands) if (cmd.callId === callId && cmd.status === 'queued' && cmd.action !== 'hangup') cmd.status = 'cancelled';
        if (!d.commands.some(cmd => cmd.callId === callId && cmd.action === 'hangup' && cmd.status !== 'cancelled')) enqueue(d, callId, 'hangup', {}, key);
        const player = d.game.players.find(p => p.id === c.playerId);
        if (player?.currentCall === callId) { player.connected = false; player.currentCall = null; }
      }
    });
  }
  // The phones are closed or the game is being deleted: end every call that is still open, at once.
  hangUpAll(key = 'game-deleted') {
    this.endCalls(key);
    // A call takes one command at a time: don't wait for a prompt that is still being sent.
    for (const controller of this.controllers) controller.abort();
  }
  drain() {
    if (this.running || this.closed || !this.apiKey) return this.running ?? Promise.resolve();
    const busy = new Set();
    const worker = async () => {
      while (!this.closed) {
        const cmd = this.store.data.commands.find(c => c.status === 'queued' && !busy.has(c.callId) && !(c.retryAt > this.now()));
        if (!cmd) return;
        busy.add(cmd.callId);
        this.store.transact(d => { d.commands.find(c => c.id === cmd.id).status = 'sending'; });
        const controller = new AbortController(); this.controllers.add(controller);
        const timer = setTimeout(() => controller.abort(), this.timeoutMs);
        let status = 'failed', retry = false;
        try {
          const response = await this.fetchImpl(`https://api.telnyx.com/v2/calls/${encodeURIComponent(cmd.callId)}/actions/${cmd.action}`, { method: 'POST', headers: { Authorization: `Bearer ${this.apiKey}`, 'Content-Type': 'application/json' }, body: JSON.stringify(cmd.body), signal: controller.signal });
          status = response.ok ? 'sent' : 'failed';
          // Busy or briefly unavailable provider: the same command_id is safe to resend.
          retry = response.status === 429 || response.status >= 500;
          // Cancel unneeded response bytes; never persist provider errors or tokens.
          if (response.body?.cancel) await response.body.cancel();
        } catch { status = 'uncertain'; retry = true; }
        finally { clearTimeout(timer); this.controllers.delete(controller); busy.delete(cmd.callId); }
        this.store.transact(d => {
          const saved = d.commands.find(c => c.id === cmd.id), call = d.calls[cmd.callId];
          const live = call && !call.providerEnded && (call.state === 'answered' || call.state === 'ringing' || cmd.action === 'hangup');
          if (retry && live && saved.status === 'sending' && (saved.attempts ?? 0) < 2) { saved.status = 'queued'; saved.attempts = (saved.attempts ?? 0) + 1; saved.retryAt = this.now() + 400 * saved.attempts; }
          else if (saved.status === 'sending') saved.status = status;
        });
      }
    };
    this.running = Promise.allSettled(Array.from({ length: 16 }, worker)).then(results => {
      const failure = results.find(result => result.status === 'rejected');
      if (failure) throw failure.reason;
    }).finally(() => { this.running = null; });
    return this.running;
  }
  async close() {
    this.closed = true; for (const controller of this.controllers) controller.abort();
    try { await this.running; } finally { this.callNumbers.clear(); this.playerNumbers.clear(); }
  }
  status(demoEnabled) {
    const webhookReady = webhookKeyReady(this.publicKey);
    return { telnyxConfigured: Boolean(this.apiKey && webhookReady && this.phoneNumber), webhookReady, demoEnabled, commandFailures: this.store.data.commands.filter(c => ['failed', 'uncertain', 'interrupted'].includes(c.status) && !this.store.data.calls[c.callId]?.providerEnded && c.action !== 'hangup' && c.action !== 'gather_stop').length, ...(this.event ? { event: this.event.status() } : {}) };
  }
}
