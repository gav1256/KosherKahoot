// The one shared phone number. Every call lands here first: we answer, ask
// for the game code, and hand the call to that game. After that, every
// webhook for the call goes straight to the game's room.
import { DurableObject } from 'cloudflare:workers';
import { AppError, requireThat } from '../lib/store.mjs';
import { verifyWebhook, phoneNumbersFrom, isOurNumber } from '../lib/telnyx.mjs';
import { json, errorResponse } from './common.mjs';
import { callerDigits } from './twostep.mjs';

const ROUTE_TTL = 12 * 3600 * 1000;
const MAX_TRIES = 3;
function speech(text) {
  const escaped = text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
  return { payload: `<speak><prosody rate="90%">${escaped}</prosody></speak>`, payload_type: 'ssml', voice: 'AWS.Polly.Matthew-Neural', service_level: 'premium', language: 'en-US' };
}
const ASK = 'Welcome to KavPop! Enter the game code from the screen, then press pound.';

export class PhoneLine extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.kv = ctx.storage.kv;
  }
  hub() { return this.env.HUB.get(this.env.HUB.idFromName('hub')); }
  room(slug) { return this.env.ROOM.get(this.env.ROOM.idFromName(slug)); }

  async command(callId, action, body = {}) {
    try {
      const response = await fetch(`https://api.telnyx.com/v2/calls/${encodeURIComponent(callId)}/actions/${action}`, {
        method: 'POST', headers: { Authorization: `Bearer ${this.env.TELNYX_API_KEY}`, 'Content-Type': 'application/json' },
        body: JSON.stringify(body), signal: AbortSignal.timeout(10000)
      });
      await response.body?.cancel?.();
      return response.ok;
    } catch { return false; }
  }
  ask(callId, prefix = '') {
    return this.command(callId, 'gather_using_speak', { ...speech(`${prefix}${ASK}`), minimum_digits: 4, maximum_digits: 8, valid_digits: '0123456789#', terminating_digit: '#', maximum_tries: 1, timeout_millis: 30000, inter_digit_timeout_millis: 10000, client_state: btoa('route') });
  }
  // Someone signing in with a call hears their code, twice; anyone else (and any failure) gets null
  // and goes on to the game code as always.
  async signInCode(phone) {
    if (!phone) return null;
    try {
      const response = await this.hub().fetch('https://hub/call-code', { method: 'POST', body: JSON.stringify({ phone }) });
      return response.ok ? (await response.json()).code : null;
    } catch (error) { console.error('call code', error?.message || error); return null; }
  }
  async goodbye(callId, text) {
    this.kv.put(`call:${callId}`, { ...(this.kv.get(`call:${callId}`) ?? {}), ending: true });
    await this.command(callId, 'speak', { ...speech(text), client_state: btoa('bye') });
  }
  prune() {
    const now = Date.now();
    for (const [key, value] of this.kv.list({ prefix: 'call:' })) if (now - (value.at ?? 0) > ROUTE_TTL) this.kv.delete(key);
    for (const [key, value] of this.kv.list({ prefix: 'route:' })) if (now - (value.at ?? 0) > ROUTE_TTL) this.kv.delete(key);
    for (const [key, value] of this.kv.list({ prefix: 'event:' })) if (now - (value.at ?? 0) > 3600000) this.kv.delete(key);
  }

  async receive(request) {
    const raw = new Uint8Array(await request.arrayBuffer());
    requireThat(raw.length <= 256 * 1024, 'Request is too large.', 413);
    const headers = Object.fromEntries(request.headers);
    verifyWebhook(Buffer.from(raw), headers, this.env.TELNYX_PUBLIC_KEY);
    let event;
    try { event = JSON.parse(new TextDecoder().decode(raw))?.data; } catch { throw new AppError('Invalid webhook JSON.'); }
    const p = event?.payload ?? {}, callId = p.call_control_id, type = event?.event_type;
    requireThat(typeof callId === 'string' && callId.length > 0 && callId.length <= 500, 'Invalid call ID.');

    // Already handed to a game: pass it on untouched (the game checks the signature again).
    const route = this.kv.get(`route:${callId}`);
    if (route) {
      if (type === 'call.hangup') this.kv.delete(`route:${callId}`);
      return this.room(route.slug).fetch(new Request('https://room/api/telnyx', { method: 'POST', headers: request.headers, body: raw }));
    }

    const key = `call:${callId}`, call = this.kv.get(key);
    // Telnyx retries a webhook it thinks failed: handle each event once.
    if (typeof event.id === 'string') {
      if (this.kv.get(`event:${event.id}`)) return json(200, { duplicate: true });
      this.kv.put(`event:${event.id}`, { at: Date.now() });
    }
    if (type === 'call.initiated') {
      if (p.direction !== 'incoming' || call) return json(200, { ignored: true });
      if (!isOurNumber(phoneNumbersFrom(this.env), p.to)) return json(200, { ignored: true });
      this.prune();
      this.kv.put(key, { from: p.from ?? '', phone: callerDigits(p, p.to), connectionId: p.connection_id ?? null, initiatedAt: Date.parse(event.occurred_at) || Date.now(), tries: 0, at: Date.now() });
      await this.command(callId, 'answer', { send_silence_when_idle: true });
      return json(200, { answered: true });
    }
    if (!call) return json(200, { ignored: true });
    if (type === 'call.hangup') { this.kv.delete(key); return json(200, { ok: true }); }
    if (type === 'call.answered') {
      const code = await this.signInCode(call.phone);
      if (code) {
        if (!this.kv.get(key)) return json(200, { ok: true });
        this.kv.put(key, { ...call, signIn: true });
        const digits = [...code].join(', ');
        await this.ask(callId, `Your KavPop sign-in code is: ${digits}. Again: ${digits}. Never tell this code to anyone. You can hang up now. To play a game instead, stay on the line. `);
      } else await this.ask(callId);
      return json(200, { ok: true }); }
    if (type === 'call.speak.ended' && call.ending) { this.kv.delete(key); await this.command(callId, 'hangup'); return json(200, { ok: true }); }
    if (type === 'call.gather.ended' && !call.ending) {
      const code = String(p.digits ?? '').replace(/\D/g, '');
      // They heard their sign-in code and pressed nothing.
      if (call.signIn && !code) { await this.goodbye(callId, 'Goodbye.'); return json(200, { ok: true }); }
      let found = null;
      if (code.length >= 4) {
        const response = await this.hub().fetch(`https://hub/codes/${code}`);
        if (response.ok) found = await response.json();
      }
      // The caller may have hung up while we looked the code up.
      if (!this.kv.get(key)) return json(200, { ok: true });
      if (found?.slug && found.phone) {
        this.kv.delete(key);
        this.kv.put(`route:${callId}`, { slug: found.slug, at: Date.now() });
        const adopt = await this.room(found.slug).fetch('https://room/internal/phone-adopt', { method: 'POST', body: JSON.stringify({ callId, from: call.from, connectionId: call.connectionId, initiatedAt: call.initiatedAt }) });
        if (!adopt.ok) { this.kv.delete(`route:${callId}`); this.kv.put(key, call); await this.goodbye(callId, adopt.status === 402 ? 'This game has used all its phone minutes. Please join on the website. Goodbye.' : adopt.status === 429 ? 'All the phone places in this game are taken. Please join on the website. Goodbye.' : 'Sorry, that game cannot take calls right now. Goodbye.'); }
        return json(200, { routed: true });
      }
      if (found?.slug) { await this.goodbye(callId, 'This game is for web players only. Please join on the website. Goodbye.'); return json(200, { ok: true }); }
      call.tries = (call.tries ?? 0) + 1;
      this.kv.put(key, call);
      if (call.tries >= MAX_TRIES) await this.goodbye(callId, 'Sorry, that code was not found. Please check the screen and call again. Goodbye.');
      else await this.ask(callId, code ? 'That code was not found. ' : '');
      return json(200, { ok: true });
    }
    return json(200, { ok: true });
  }

  // Point the shared number at this website (or give it back to the PC's tunnel app).
  async telnyx(method, resource, body) {
    const response = await fetch(`https://api.telnyx.com/v2/${resource}`, { method, headers: { Authorization: `Bearer ${this.env.TELNYX_API_KEY}`, 'Content-Type': 'application/json' }, ...(body ? { body: JSON.stringify(body) } : {}), signal: AbortSignal.timeout(10000) });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new AppError(`Telnyx answered ${response.status}.`, 502);
    return data.data;
  }
  async lineStatus(origin) {
    const env = this.env;
    if (!env.TELNYX_API_KEY || !env.TELNYX_PHONE_NUMBER_ID) return { configured: false, number: env.TELNYX_PHONE_NUMBER ?? '' };
    const number = await this.telnyx('GET', `phone_numbers/${encodeURIComponent(env.TELNYX_PHONE_NUMBER_ID)}`);
    const app = env.TELNYX_GAME_CONNECTION_ID ? await this.telnyx('GET', `call_control_applications/${encodeURIComponent(env.TELNYX_GAME_CONNECTION_ID)}`) : null;
    const here = number?.connection_id === env.TELNYX_GAME_CONNECTION_ID && app?.webhook_event_url === `${origin}/api/telnyx`;
    return { configured: true, number: env.TELNYX_PHONE_NUMBER ?? number?.phone_number ?? '', online: here, pc: number?.connection_id === env.TELNYX_RESTORE_CONNECTION_ID };
  }
  async setLine(target, origin) {
    const env = this.env;
    requireThat(env.TELNYX_API_KEY && env.TELNYX_PHONE_NUMBER_ID && env.TELNYX_GAME_CONNECTION_ID, 'The phone settings are missing on the server.', 503);
    // Never move a number that isn't one of the game's own numbers (an old setting
    // can name a number that now belongs to another app on the same account).
    const current = await this.telnyx('GET', `phone_numbers/${encodeURIComponent(env.TELNYX_PHONE_NUMBER_ID)}`);
    const ours = phoneNumbersFrom({ TELNYX_PHONE_NUMBERS: env.TELNYX_PHONE_NUMBERS });
    requireThat(ours.length && isOurNumber(ours, current?.phone_number), 'The saved phone number is not one of the game numbers. Nothing was changed.', 409);
    if (target === 'online') {
      await this.telnyx('PATCH', `call_control_applications/${encodeURIComponent(env.TELNYX_GAME_CONNECTION_ID)}`, { webhook_event_url: `${origin}/api/telnyx`, webhook_api_version: '2' });
      await this.telnyx('PATCH', `phone_numbers/${encodeURIComponent(env.TELNYX_PHONE_NUMBER_ID)}`, { connection_id: env.TELNYX_GAME_CONNECTION_ID });
    } else {
      requireThat(env.TELNYX_RESTORE_CONNECTION_ID, 'There is no PC connection saved.', 503);
      await this.telnyx('PATCH', `phone_numbers/${encodeURIComponent(env.TELNYX_PHONE_NUMBER_ID)}`, { connection_id: env.TELNYX_RESTORE_CONNECTION_ID });
    }
    return this.lineStatus(origin);
  }

  async fetch(request) {
    const url = new URL(request.url);
    try {
      if (url.pathname === '/telnyx' && request.method === 'POST') return await this.receive(request);
      if (url.pathname === '/line' && request.method === 'GET') return json(200, await this.lineStatus(url.searchParams.get('origin')));
      if (url.pathname === '/line' && request.method === 'POST') { const input = await request.json(); return json(200, await this.setLine(input.target, input.origin)); }
      throw new AppError('Route not found.', 404);
    } catch (error) { return errorResponse(error); }
  }
}
