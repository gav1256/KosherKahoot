import { randomUUID } from 'node:crypto';
import { AppError, requireThat } from './store.mjs';
import { webhookKeyReady } from './telnyx.mjs';

function normalizedNumber(value) {
  const number = typeof value === 'string' ? value.trim().replace(/[ ().-]/g, '') : '';
  return /^\+[1-9]\d{6,14}$/.test(number) ? number : null;
}

const messages = {
  disabled: 'Event routing is ready to activate.', active: 'Event phone routing is active.',
  restored: 'The original phone routing has been restored.', activating: 'Checking and activating event phone routing.',
  restoring: 'Joining is disabled. Restoring the original phone routing.',
  attention: 'Phone routing needs attention. Check the number assignment in Telnyx before continuing.'
};
export function eventInput(publicUrl, endsAt, now, untilClose = false) {
  let url;
  try { url = new URL(typeof publicUrl === 'string' ? publicUrl.trim() : ''); } catch { throw new AppError('Enter the HTTPS tunnel origin.'); }
  requireThat(url.protocol === 'https:' && !url.username && !url.password && !url.search && !url.hash && url.pathname === '/', 'Use an HTTPS origin with no path, credentials, query or fragment.');
  if (untilClose) return { publicUrl: url.origin, endsAt: null, untilClose: true };
  requireThat(typeof endsAt === 'string' && /T.*(?:Z|[+-]\d{2}:\d{2})$/.test(endsAt) && Number.isFinite(Date.parse(endsAt)) && Date.parse(endsAt) > now, 'Choose a future event end time with a timezone.');
  return { publicUrl: url.origin, endsAt: new Date(endsAt).toISOString() };
}

export class Event {
  constructor(store, { env = {}, fetchImpl = (...args) => globalThis.fetch(...args), now = Date.now, timeoutMs = 2000, onDisable = () => {}, trustSaved = false, adoptGameAssignment = false } = {}) {
    Object.assign(this, { store, fetchImpl, now, timeoutMs, onDisable, trustSaved, adoptGameAssignment });
    this.apiKey = env.TELNYX_API_KEY ?? '';
    this.gameId = env.TELNYX_GAME_CONNECTION_ID ?? '';
    this.numberId = env.TELNYX_PHONE_NUMBER_ID ?? '';
    this.restoreId = env.TELNYX_RESTORE_CONNECTION_ID ?? '';
    this.phoneNumber = normalizedNumber(env.TELNYX_PHONE_NUMBER);
    this.activationReady = Boolean(this.phoneNumber && webhookKeyReady(env.TELNYX_PUBLIC_KEY));
    this.fallbackEnd = env.TELNYX_EVENT_END_AT;
    this.defaultOrigin = env.TELNYX_WEBHOOK_ORIGIN;
    this.managed = Boolean(this.apiKey && this.gameId && this.numberId && this.restoreId && this.gameId !== this.restoreId);
    this.gated = Boolean(this.gameId || this.numberId || this.restoreId || env.PAID_FEATURES_PASSWORD_HASH || env.PAID_FEATURES_LOCK_REQUIRED === 'true' || store.data.event?.owned);
    this.verified = false; this.running = null; this.stopRequested = false; this.restoreQueued = false; this.closing = false;
    this.ready = this.startup();
  }
  bound(e = this.store.data.event) {
    return Boolean(e?.owned && this.managed && e.gameId === this.gameId && e.numberId === this.numberId && e.originalConnectionId === this.restoreId);
  }
  status() {
    const e = this.store.data.event;
    if (!this.gated) return { managed: false, phase: 'disabled', endsAt: null, message: 'Automatic event routing is not configured.' };
    const phase = this.persistenceFailed || !this.managed ? 'attention' : e?.phase ?? 'disabled';
    return { ...(this.lastError ? { lastError: this.lastError } : {}), managed: this.managed, phase, untilClose: e?.untilClose === true, originConfigured: Boolean(this.defaultOrigin), endsAt: e ? e.endsAt : (Number.isFinite(Date.parse(this.fallbackEnd)) ? new Date(this.fallbackEnd).toISOString() : null), message: this.persistenceFailed ? 'Phone routing data could not be saved. Check disk space and verify the number assignment in Telnyx.' : !this.managed ? 'Complete the private event routing settings before using phone players.' : e?.message ?? messages[phase] };
  }
  allowsCalls(connectionId = this.gameId) {
    if (!this.gated) return true;
    const e = this.store.data.event;
    return this.verified && this.activationReady && !this.persistenceFailed && !this.stopRequested && !this.closing && this.bound(e) && e.phase === 'active' && (e.untilClose === true || Date.parse(e.endsAt) > this.now()) && connectionId === this.gameId;
  }
  controlsConnection(connectionId) {
    return this.managed && connectionId === this.gameId && (!this.store.data.event?.owned || this.bound());
  }
  save(change) { this.store.transact(d => { change(d.event); }); }
  phase(phase, extra = {}) { this.save(e => Object.assign(e, { phase, message: messages[phase], updatedAt: this.now() }, extra)); }
  attention(message = messages.attention, uncertain = false) {
    this.verified = false;
    this.phase('attention', { message, uncertain });
  }
  launch(work) {
    const previous = this.running ?? Promise.resolve();
    const task = previous.catch(() => {}).then(work).catch(error => {
      try { this.attention('Phone routing could not be verified. Check Telnyx and the local data folder before continuing.', true); this.lastError = String(error?.stack ?? error).slice(0, 800); }
      catch (error) { this.persistenceFailed = true; throw error; }
    });
    this.running = task;
    void task.finally(() => { if (this.running === task) this.running = null; }).catch(() => {});
    return task;
  }
  async api(method, resource, body) {
    const controller = new AbortController(); let timeout;
    const request = (async () => {
      const response = await this.fetchImpl(`https://api.telnyx.com/v2/${resource}`, { method, headers: { Authorization: `Bearer ${this.apiKey}`, 'Content-Type': 'application/json' }, ...(body === undefined ? {} : { body: JSON.stringify(body) }), signal: controller.signal });
      if (!response.ok) { await response.body?.cancel?.(); throw new Error('Provider request failed'); }
      const result = await response.json();
      if (!result?.data || typeof result.data !== 'object') throw new Error('Provider response invalid');
      return result.data;
    })();
    try {
      return await Promise.race([request, new Promise((_, reject) => { timeout = setTimeout(() => { controller.abort(); reject(new Error('Provider request timed out')); }, this.timeoutMs); })]);
    } finally { clearTimeout(timeout); }
  }
  async read(resource) {
    for (let attempt = 1; ; attempt++) {
      try { return await this.api('GET', resource); }
      catch (error) {
        if (attempt === 3 || (error.cause?.code ?? error.code) !== 'ECONNRESET') throw error;
      }
    }
  }
  number() { return this.read(`phone_numbers/${encodeURIComponent(this.numberId)}`); }
  application() { return this.read(`call_control_applications/${encodeURIComponent(this.gameId)}`); }
  async startup() {
    const e = this.store.data.event;
    if (!e?.owned) return;
    if (!this.bound(e)) {
      this.attention('Saved event ownership does not match the private routing settings. Restore the saved configuration before continuing.');
      return;
    }
    if (e.phase === 'restored') return;
    // A reloaded cloud game object keeps an already confirmed event as it was.
    if (this.trustSaved && e.phase === 'active' && (e.untilClose === true || Date.parse(e.endsAt) > this.now())) { this.verified = true; return; }
    const wasActive = e.phase === 'active' && !e.untilClose && Date.parse(e.endsAt) > this.now() && this.activationReady;
    this.phase(wasActive ? 'activating' : 'restoring');
    return this.launch(async () => {
      if (!wasActive) { this.stopRequested = true; this.onDisable(e.id); await this.runRestore(); return; }
      const number = await this.number();
      if (number.connection_id === e.originalConnectionId) { this.phase('restored', { intent: null, uncertain: false }); return; }
      if (!this.matchesNumber(number)) { this.attention('The configured number does not match the provider number record. It was left untouched.'); return; }
      if (number.connection_id !== this.gameId) { this.attention('The number assignment changed outside this event. It was left untouched.'); return; }
      const app = await this.application();
      if (!this.correctApplication(app, e)) { this.attention('The game application settings changed. Check its webhook before continuing.'); return; }
      if (this.stopRequested || Date.parse(e.endsAt) <= this.now()) { await this.runRestore(); return; }
      this.verified = true; this.phase('active', { intent: null, uncertain: false });
    });
  }
  correctApplication(app, e) {
    return app.webhook_event_url === `${e.publicUrl}/api/telnyx` && app.webhook_api_version === '2' && app.active === true;
  }
  matchesNumber(number) { return this.phoneNumber !== null && normalizedNumber(number.phone_number) === this.phoneNumber; }
  activate(input) {
    requireThat(!this.closing && !this.running, 'A phone routing operation is already in progress.', 409);
    requireThat(!this.persistenceFailed, 'Resolve the data storage error and restart before activating phone routing.', 503);
    requireThat(this.managed, 'Configure all private event routing settings first.', 409);
    requireThat(this.activationReady, 'Configure a valid webhook verification key and international phone number before activating.', 409);
    const untilClose = input.untilClose === true;
    const valid = eventInput(input.publicUrl ?? this.defaultOrigin, input.endsAt ?? this.fallbackEnd, this.now(), untilClose);
    const previous = this.store.data.event;
    requireThat(!previous?.uncertain, 'The previous operation is uncertain. Verify and restore routing before starting another event.', 409);
    requireThat(!previous?.owned || this.bound(previous), 'Saved ownership does not match the private routing settings.', 409);
    this.stopRequested = false; this.verified = false; this.restoreQueued = false;
    try {
      this.store.transact(d => {
        d.event = { id: randomUUID(), phase: 'activating', message: messages.activating, ...valid, owned: Boolean(previous?.owned), gameId: this.gameId, numberId: this.numberId, originalConnectionId: previous?.originalConnectionId ?? null, intent: 'activate', step: 'inspect', assignAttempted: false, restoreAttempted: false, uncertain: false, updatedAt: this.now() };
      });
    } catch (error) { this.persistenceFailed = true; throw error; }
    this.launch(() => this.runActivate());
    return this.status();
  }
  async runActivate() {
    let e = this.store.data.event;
    const number = await this.number();
    if (this.stopRequested) return;
    if (!this.matchesNumber(number)) { this.attention('The configured number does not match the provider number record. No routing was changed.'); return; }
    // A number already on the game application (left there by an earlier event) counts as ours.
    const alreadyOwned = number.connection_id === this.gameId && (e.owned ? this.bound(e) : this.adoptGameAssignment);
    if (number.connection_id !== this.restoreId && !alreadyOwned) { this.attention('The number is assigned somewhere else. No routing was changed.'); return; }
    this.save(state => Object.assign(state, { owned: true, originalConnectionId: state.originalConnectionId ?? (number.connection_id === this.gameId ? this.restoreId : number.connection_id), step: 'webhook' }));
    e = this.store.data.event;
    const app = await this.application();
    if (this.stopRequested) return;
    if (typeof app.application_name !== 'string' || !app.application_name || app.webhook_api_version !== '2' || app.active !== true) {
      this.attention('Enable the dedicated game application and choose webhook API version 2 before activating.'); return;
    }
    if (!this.correctApplication(app, e)) {
      this.save(state => { state.webhookAttempted = true; });
      // The provider requires the name on update. Preserve its exact value.
      try { await this.api('PATCH', `call_control_applications/${encodeURIComponent(this.gameId)}`, { application_name: app.application_name, webhook_event_url: `${e.publicUrl}/api/telnyx` }); }
      catch { /* Reconcile an uncertain mutation with a read, never another PATCH. */ }
      const confirmedApp = await this.application();
      if (this.stopRequested) return;
      if (!this.correctApplication(confirmedApp, e)) { this.attention('The game webhook update could not be confirmed. The number was not reassigned.', true); return; }
    }
    const current = await this.number();
    if (this.stopRequested) return;
    if (!this.matchesNumber(current)) { this.attention('The provider number identity changed during activation. Its assignment was left untouched.'); return; }
    if (current.connection_id !== e.originalConnectionId && !(e.owned && current.connection_id === this.gameId)) { this.attention('The number assignment changed during activation. It was left untouched.'); return; }
    if (current.connection_id !== this.gameId) {
      this.save(state => { state.assignAttempted = true; state.step = 'assign'; });
      try { await this.api('PATCH', `phone_numbers/${encodeURIComponent(this.numberId)}`, { connection_id: this.gameId }); }
      catch { /* GET below is authoritative for this attempt. */ }
    }
    const confirmedNumber = await this.number();
    if (this.stopRequested) return;
    if (!this.matchesNumber(confirmedNumber) || confirmedNumber.connection_id !== this.gameId) { this.attention('Event routing could not be confirmed. Check the number assignment before retrying.', true); return; }
    if (!e.untilClose && Date.parse(e.endsAt) <= this.now()) { this.restore(); return; }
    this.verified = true; this.phase('active', { intent: null, step: 'confirmed', uncertain: false });
  }
  restore() {
    this.stopRequested = true; this.verified = false;
    const e = this.store.data.event;
    if (!e?.owned) {
      // Ownership is committed before the first provider mutation. With no
      // ownership, cancelling cannot strand a number assignment.
      if (e) this.phase('restored', { intent: null, uncertain: false });
      return this.status();
    }
    if (e.phase === 'restored') return this.status();
    if (!this.bound(e)) { this.attention('Saved event ownership does not match the private routing settings. Restore it manually in Telnyx.'); return this.status(); }
    if (this.restoreQueued) return this.status();
    this.restoreQueued = true;
    try {
      this.phase('restoring', { intent: 'restore' });
      this.onDisable(e.id);
      this.launch(async () => { try { await this.runRestore(); } finally { this.restoreQueued = false; } });
    } catch (error) { this.restoreQueued = false; this.persistenceFailed = true; throw error; }
    return this.status();
  }
  async runRestore() {
    const e = this.store.data.event;
    if (!this.bound(e)) { this.attention('Saved event ownership does not match the private routing settings. Restore it manually in Telnyx.'); return; }
    const current = await this.number();
    if (current.connection_id === e.originalConnectionId) { this.phase('restored', { intent: null, step: 'restored', uncertain: false }); return; }
    if (current.connection_id !== this.gameId) { this.attention('The number assignment changed outside this event. It was left untouched.'); return; }
    if (e.restoreAttempted) { this.attention('A previous restore attempt is still unconfirmed. Inspect the number assignment in Telnyx; no write was repeated.', true); return; }
    this.phase('restoring', { intent: 'restore', step: 'restore', restoreAttempted: true });
    try { await this.api('PATCH', `phone_numbers/${encodeURIComponent(this.numberId)}`, { connection_id: e.originalConnectionId }); }
    catch { /* Never retry a write; reconcile the assignment once. */ }
    const confirmed = await this.number();
    if (confirmed.connection_id === e.originalConnectionId) this.phase('restored', { intent: null, step: 'restored', uncertain: false });
    else this.attention('Restoration could not be confirmed. Check the number assignment in Telnyx now.', true);
  }
  tick() {
    const e = this.store.data.event;
    const needsCutoff = e && (['active', 'activating'].includes(e.phase) || e.phase === 'attention' && e.intent !== 'restore');
    if (this.managed && e?.owned && !e.untilClose && needsCutoff && Date.parse(e.endsAt) <= this.now()) this.restore();
  }
  async close() {
    this.closing = true;
    this.restore();
    await this.running;
    if (this.store.data.event?.owned && this.store.data.event.phase !== 'restored') throw new AppError('Phone routing needs attention. Verify the original number assignment in Telnyx.', 503);
  }
}
