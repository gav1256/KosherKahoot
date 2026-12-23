// The one shared place for everything that is not a single live game:
// the list of games, question submissions waiting for approval, uploaded
// pictures and the host sign-in check.
import { DurableObject } from 'cloudflare:workers';
import { AppError, requireThat, validateQuiz, cleanText, sampleQuiz, cleanLanguages } from '../lib/store.mjs';
import { json, errorResponse, qrSvgFor, MAX_IMAGE_BYTES } from './common.mjs';
import { DEFAULT_FINANCE, cleanFinance, monthReport, monthOf, lastMonths, ordersCsv, orderFee, orderInIls } from './finance.mjs';
import { finishHold } from './stripe.mjs';
import { feedMonth, feedSubmission, hubFeed, cleanFeedback, customerCounts } from './hubfeed.mjs';
import { DEFAULT_PRICING, cleanPricing, callersIncluded, entitlement, effectiveTheme, splitUsage, MAX_CALLERS, BASE_CURRENCY, pricingIn, phoneRates, phonesPrice } from './plans.mjs';
import { cleanBusiness, cleanEntry, taxYear, taxCsv, taxPdf, deadlines, checklist, QUESTIONS, CATEGORIES, BUSINESSES, rateFor } from './tax.mjs';
import { customerRecord, pageOf } from './customers.mjs';
import { hashPassword, checkPassword, sameText } from './auth.mjs';
import { cleanLanding, hasCampaign } from './traffic.mjs';
import { googleTranslate } from './translate.mjs';
import { sendCode, CODE_MINUTES } from './mail.mjs';
import { newSecret, totpStep, totpUri, newBackupCodes, useBackupCode, isDigitCode, cleanCode, callCode, savedPhone } from './twostep.mjs';
import { phoneNumbersFrom, formatPhone } from '../lib/telnyx.mjs';

const EMAIL = /^[^\s@]{1,64}@[^\s@]{1,190}\.[^\s@]{2,}$/;
const GUEST_HOURS = 24;
const CODE_HOURS = 24;
const FREE_GAME_LIMIT = 10;
const CHECK_MS = 10 * 60000; // how long a two-step sign-in waits for the call and the code
const EMAIL_CHECK_MS = CODE_MINUTES * 60000; // how long an emailed code works
const EMAIL_KEEP_MS = 24 * 3600000; // how long an unfinished email check is kept, to count the emails sent
const EMAILS_AN_HOUR = 5, EMAILS_A_DAY = 10; // code emails to one address; with 5 tries a code, also a limit on guessing

const CHUNK = 1024 * 1024;
const SLUG = /^[a-z0-9](?:[a-z0-9-]{0,38}[a-z0-9])?$/;

export const DEFAULT_GAME = {
  slug: 'rosenthal', title: 'Rosenthal Channukah', titleHe: 'חנוכה של רוזנטל'
};

export function submittedQuestion(input) {
  requireThat(input && typeof input === 'object', 'A question is required.');
  const list = value => Array.isArray(value) ? value : [];
  const answers = list(input.answers), answersHe = list(input.answersHe), answersYi = list(input.answersYi), answersFr = list(input.answersFr);
  requireThat(answers.length === answersHe.length, 'Every answer needs a Hebrew and an English box.');
  requireThat([answersYi, answersFr].every(a => !a.length || a.length === answers.length), 'Every answer needs a box in each language.');
  // Answers left completely blank in every language are dropped.
  const cell = (a, i) => String(a[i] ?? '').trim();
  const keep = answers.map((_, index) => [cell(answers, index), cell(answersHe, index), cell(answersYi, index), cell(answersFr, index), index]).filter(row => row.slice(0, 4).some(Boolean));
  // One or more answers can be marked right (correctIndexes); correctIndex alone still works.
  const wanted = Array.isArray(input.correctIndexes) && input.correctIndexes.length ? input.correctIndexes : [input.correctIndex];
  const correct = keep.map((row, i) => wanted.includes(row[4]) ? i : -1).filter(i => i >= 0);
  requireThat(correct.length > 0, 'Choose which answer is correct.');
  const seconds = input.seconds === undefined || input.seconds === null || input.seconds === '' ? 20 : Number(input.seconds);
  // A picture question: an uploaded image that starts zoomed in on a chosen spot.
  const picture = input.image ? { image: input.image, zoom: Number(input.zoom ?? 3), focusX: Number(input.focusX ?? 50), focusY: Number(input.focusY ?? 50) } : {};
  const extra = {};
  if (String(input.textYi ?? '').trim() || keep.some(row => row[2])) Object.assign(extra, { textYi: input.textYi ?? '', answersYi: keep.map(row => row[2]) });
  if (String(input.textFr ?? '').trim() || keep.some(row => row[3])) Object.assign(extra, { textFr: input.textFr ?? '', answersFr: keep.map(row => row[3]) });
  const [q] = validateQuiz({ title: 'x', questions: [{ text: input.text ?? '', textHe: input.textHe ?? '', answers: keep.map(row => row[0]), answersHe: keep.map(row => row[1]), ...extra, correctIndex: correct[0], correctIndexes: correct, seconds, ...picture }] }).questions;
  delete q.id;
  const result = { text: q.text, textHe: q.textHe, answers: q.answers, answersHe: q.answersHe, correctIndex: q.correctIndex, ...(q.correctIndexes ? { correctIndexes: q.correctIndexes } : {}), seconds: q.seconds };
  for (const key of ['textYi', 'answersYi', 'textFr', 'answersFr']) if (q[key] !== undefined) result[key] = q[key];
  if (q.image) Object.assign(result, { image: q.image, zoom: q.zoom, focusX: q.focusX, focusY: q.focusY });
  return result;
}

// Fills in whichever language is missing (Hebrew <-> English) with Google Translate
// (cloud/translate.mjs). Best effort: with no translator, or if Google fails, the
// blank side stays blank for the host to fill.
export async function translateMissing(translate, q) {
  if (!translate) return q;
  // Numbers (and other text that reads the same in both) are shown once: no translation.
  const fields = [[q.text, q.textHe, 2000], ...q.answers.map((answer, i) => [answer, q.answersHe[i], 300])];
  const jobs = fields.flatMap(([en, he], index) => (en && !he) || (he && !en) ? (/^[\d\s.,:%+\-/]+$/.test(en || he) ? [] : [{ index, source: en ? 'en' : 'he', text: en || he }]) : []);
  if (!jobs.length) return q;
  let result;
  try { result = await translate({ items: jobs.map(({ source, text }) => ({ source, text })) }); } catch { return q; }
  const filled = fields.map(([en, he]) => [en, he]);
  let translated = false;
  jobs.forEach((job, n) => {
    const text = String(result?.[n] ?? '').trim().slice(0, fields[job.index][2]);
    if (text) { filled[job.index][job.source === 'en' ? 1 : 0] = text; translated = true; }
  });
  const [[text, textHe], ...answers] = filled;
  return { ...q, text, textHe, answers: answers.map(a => a[0]), answersHe: answers.map(a => a[1]), ...(translated ? { translated: true } : {}) };
}

// The landing page sent with a purchase, kept with the order only if it names a campaign.
function orderLanding(input) {
  const landing = cleanLanding(input);
  return hasCampaign(landing) ? JSON.stringify(landing) : null;
}

// Orders for phones whose hold has arrived: open, charged, let go, or lost at Stripe.
const HOLD_DONE = ['held', 'paid', 'released', 'hold-lost', 'refunded'];
// The game as it was before its hold ran out or was being charged.
const whileOpen = game => ({ ...game, hold: { ...game.hold, settling: false, until: Infinity } });
const today = () => new Date().toISOString().slice(0, 10);
export class Hub extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.sql = ctx.storage.sql;
    this.sql.exec(`CREATE TABLE IF NOT EXISTS submissions (id TEXT PRIMARY KEY, slug TEXT NOT NULL, status TEXT NOT NULL, created_at INTEGER NOT NULL, decided_at INTEGER, author TEXT, data TEXT NOT NULL)`);
    try { this.sql.exec(`ALTER TABLE submissions ADD COLUMN question_id TEXT`); } catch { /* already there */ }
    this.sql.exec(`CREATE TABLE IF NOT EXISTS images (name TEXT NOT NULL, idx INTEGER NOT NULL, type TEXT NOT NULL, data BLOB NOT NULL, PRIMARY KEY (name, idx))`);
    // The game a picture was uploaded for. NULL: uploaded before 24 Dec 2026 (see assignOldPictures).
    try { this.sql.exec(`ALTER TABLE images ADD COLUMN slug TEXT`); } catch { /* already there */ }
    this.sql.exec(`CREATE TABLE IF NOT EXISTS users (id TEXT PRIMARY KEY, email TEXT NOT NULL UNIQUE, name TEXT NOT NULL DEFAULT '', pass TEXT NOT NULL, created_at INTEGER NOT NULL, member_until INTEGER NOT NULL DEFAULT 0, is_admin INTEGER NOT NULL DEFAULT 0)`);
    try { this.sql.exec(`ALTER TABLE users ADD COLUMN phone_seconds INTEGER NOT NULL DEFAULT 0`); } catch { /* already there */ }
    // Launch-offer phone time left (NULL = not used yet, the full grant).
    try { this.sql.exec(`ALTER TABLE users ADD COLUMN promo_seconds INTEGER`); } catch { /* already there */ }
    // Launch-offer phone time used on one day (UTC). promo_seconds, above, is from the older once-only offer.
    for (const column of ['promo_day TEXT', 'promo_day_seconds INTEGER NOT NULL DEFAULT 0']) try { this.sql.exec(`ALTER TABLE users ADD COLUMN ${column}`); } catch { /* already there */ }
    // Two-step sign-in: the phone to call from (digits with country code; NULL = off), backup code hashes, and a
    // number that signs out older sessions when it goes up.
    for (const column of ['two_step_phone TEXT', 'two_step_codes TEXT', 'session_version INTEGER NOT NULL DEFAULT 0']) try { this.sql.exec(`ALTER TABLE users ADD COLUMN ${column}`); } catch { /* already there */ }
    // 1 = one of the owner's own accounts: left out of the customer list (cloud/customers.mjs).
    try { this.sql.exec(`ALTER TABLE users ADD COLUMN not_customer INTEGER NOT NULL DEFAULT 0`); } catch { /* already there */ }
    // When the person typed the code sent to their email address (NULL = never confirmed).
    try { this.sql.exec(`ALTER TABLE users ADD COLUMN email_confirmed_at INTEGER`); } catch { /* already there */ }
    // Emailed codes waiting to be typed. kind 'signup': the account to make (name, pass), which does not exist until
    // then; 'confirm': an existing account (user_id). Deleted after a day, so not part of the backup.
    this.sql.exec(`CREATE TABLE IF NOT EXISTS email_checks (id TEXT PRIMARY KEY, kind TEXT NOT NULL, email TEXT NOT NULL, user_id TEXT, name TEXT, pass TEXT, code TEXT NOT NULL, language TEXT, sends INTEGER NOT NULL DEFAULT 1, tries INTEGER NOT NULL DEFAULT 0, created_at INTEGER NOT NULL)`);
    // Sign-ins (and phone set-ups) waiting for a call. Short-lived, so not part of the backup.
    this.sql.exec(`CREATE TABLE IF NOT EXISTS call_checks (id TEXT PRIMARY KEY, user_id TEXT NOT NULL, kind TEXT NOT NULL, phone TEXT NOT NULL, code TEXT, calls INTEGER NOT NULL DEFAULT 0, tries INTEGER NOT NULL DEFAULT 0, created_at INTEGER NOT NULL)`);
    this.sql.exec(`CREATE TABLE IF NOT EXISTS orders (id TEXT PRIMARY KEY, user_id TEXT, kind TEXT NOT NULL, slug TEXT, pass_id TEXT, players INTEGER, amount REAL NOT NULL, currency TEXT NOT NULL, status TEXT NOT NULL, provider_id TEXT, created_at INTEGER NOT NULL, paid_at INTEGER, note TEXT)`);
    for (const column of ['fee REAL', 'refunded REAL NOT NULL DEFAULT 0', 'refunded_at INTEGER', 'provider TEXT', 'hold TEXT']) try { this.sql.exec(`ALTER TABLE orders ADD COLUMN ${column}`); } catch { /* already there */ }
    this.sql.exec(`CREATE TABLE IF NOT EXISTS expenses (id TEXT PRIMARY KEY, month TEXT NOT NULL, category TEXT NOT NULL, note TEXT NOT NULL DEFAULT '', amount REAL NOT NULL, currency TEXT NOT NULL, created_at INTEGER NOT NULL)`);
    // kind: expense, income or payment (tax paid); day: YYYY-MM-DD; biz: kavpop, callkav or shared; tax_year: for payments.
    for (const column of ["kind TEXT NOT NULL DEFAULT 'expense'", 'day TEXT', "biz TEXT NOT NULL DEFAULT 'kavpop'", 'tax_year INTEGER']) try { this.sql.exec(`ALTER TABLE expenses ADD COLUMN ${column}`); } catch { /* already there */ }
    this.sql.exec(`CREATE TABLE IF NOT EXISTS phone_usage (month TEXT PRIMARY KEY, seconds INTEGER NOT NULL)`);
    // The dashboard hub: which payment provider took an order, games played each month, and notes users send.
    try { this.sql.exec(`ALTER TABLE orders ADD COLUMN provider TEXT`); } catch { /* already there */ }
    // Site statistics: the landing page (referrer host and utm_* values) of the visit that led to the order, so a
    // paid order counts for its campaign (cloud/stats.mjs). No id that follows a person.
    try { this.sql.exec(`ALTER TABLE orders ADD COLUMN landing TEXT`); } catch { /* already there */ }
    this.sql.exec(`CREATE TABLE IF NOT EXISTS activity (month TEXT NOT NULL, slug TEXT NOT NULL, lobbies INTEGER NOT NULL, PRIMARY KEY (month, slug))`);
    this.sql.exec(`CREATE TABLE IF NOT EXISTS feedback (id TEXT PRIMARY KEY, kind TEXT NOT NULL, text TEXT NOT NULL, name TEXT NOT NULL DEFAULT '', created_at INTEGER NOT NULL)`);
    this.attempts = new Map();
    this.settling = new Set();
  }
  finance() { return cleanFinance(this.ctx.storage.kv.get('finance') ?? DEFAULT_FINANCE); }
  business() { return cleanBusiness(this.ctx.storage.kv.get('business') ?? {}); }
  pricing() { return cleanPricing(this.ctx.storage.kv.get('pricing') ?? DEFAULT_PRICING); }
  saveGames(games) { this.ctx.storage.kv.put('games', games); }
  game(slug) { return this.games().find(g => g.slug === slug); }
  ownerOf(game) { return game.owner ?? 'admin'; }
  user(id) {
    const row = id ? [...this.sql.exec(`SELECT * FROM users WHERE id = ?`, id)][0] : null;
    return row ? { id: row.id, email: row.email, name: row.name, memberUntil: row.member_until, isAdmin: Boolean(row.is_admin), createdAt: row.created_at, phoneSeconds: row.phone_seconds ?? 0, promoUsedToday: row.promo_day === today() ? row.promo_day_seconds : 0, twoStep: Boolean(row.two_step_phone), emailConfirmed: Boolean(row.email_confirmed_at), sessionVersion: row.session_version ?? 0 } : null;
  }
  // Free (launch-offer) phone seconds used by everyone this month.
  promoUsed(month = monthOf(Date.now())) { return this.ctx.storage.kv.get(`promoUsed:${month}`) ?? 0; }
  entitlementOf(game) {
    const owner = this.ownerOf(game), pricing = this.pricing();
    return entitlement(pricing, { ...game, owner }, owner === 'admin' || owner === 'guest' ? null : this.user(owner), Date.now(), { promoCapReached: this.promoUsed() >= pricing.promo.monthlyCap * 60 });
  }
  // Who may run (host) a game: the site admin, its owner, or the guest who made it.
  canHost(game, who) {
    if (!game || !who) return false;
    if (who.admin) return true;
    const owner = this.ownerOf(game);
    if (who.uid && owner === who.uid) return true;
    return owner === 'guest' && who.guest === game.slug;
  }
  async pushEntitlement(game) {
    const e = this.entitlementOf(game);
    await this.room(game.slug).fetch('https://room/internal/entitlement', { method: 'POST', body: JSON.stringify({ players: e.players, callers: e.callers, under: e.under ?? null, plan: e.reason, hold: e.reason === 'phones' ? game.hold.order : null, phone: e.phone, phoneSeconds: e.phoneSeconds, theme: effectiveTheme(game.theme), themeChoice: game.theme ?? 'auto' }) }).catch(() => {});
    return e;
  }
  room(slug) { return this.env.ROOM.get(this.env.ROOM.idFromName(slug)); }
  games() { return this.ctx.storage.kv.get('games') ?? []; }

  secret() {
    let secret = this.ctx.storage.kv.get('secret');
    if (!secret) {
      secret = Buffer.from(crypto.getRandomValues(new Uint8Array(32))).toString('base64url');
      this.ctx.storage.kv.put('secret', secret);
    }
    return secret;
  }

  limit(key, max, windowMs) {
    const now = Date.now();
    for (const [k, v] of this.attempts) if (now - v.start > v.window * 2) this.attempts.delete(k);
    let entry = this.attempts.get(key);
    if (!entry || now - entry.start > windowMs) { entry = { start: now, count: 0, window: windowMs }; this.attempts.set(key, entry); }
    return ++entry.count <= max;
  }

  // Like limit(), but saved, so waiting for the Hub to go idle does not reset it. For guessing sign-in codes.
  strike(key, max, windowMs) {
    const now = Date.now(), saved = this.ctx.storage.kv.get(`strike:${key}`);
    const entry = saved && now - saved.start <= windowMs ? saved : { start: now, count: 0 };
    if (entry.count >= max) return false;
    this.ctx.storage.kv.put(`strike:${key}`, { ...entry, count: entry.count + 1 });
    return true;
  }
  clearStrikes(key) { this.ctx.storage.kv.delete(`strike:${key}`); }

  async createGame({ slug, title, titleHe = '', origin = '', quiz, owner = 'admin', theme = 'auto', languages }) {
    if (!slug) do { slug = `g${Buffer.from(crypto.getRandomValues(new Uint8Array(6))).toString('hex').slice(0, 9)}`; } while (this.game(slug));
    requireThat(typeof slug === 'string' && SLUG.test(slug), 'The game link name can use small English letters, numbers and dashes.');
    requireThat(['auto', 'hanukkah', 'animals'].includes(theme), 'Unknown character theme.');
    if (owner !== 'admin' && owner !== 'guest') {
      const user = this.user(owner);
      requireThat(user, 'Sign in again.', 401);
      requireThat(user.isAdmin || this.games().filter(g => g.owner === owner).length < FREE_GAME_LIMIT, `You can have up to ${FREE_GAME_LIMIT} games. Delete one first.`, 409);
    }
    const [en, he] = [typeof title === 'string' ? title.trim() : '', typeof titleHe === 'string' ? titleHe.trim() : ''];
    requireThat((en || he) && en.length <= 120 && he.length <= 120, 'Give the game a name in Hebrew or English.');
    requireThat(!this.games().some(g => g.slug === slug), 'A game with this link name already exists.', 409);
    // The game's main and second language, chosen when the game is made. The name
    // is written once, in any language, and goes in each chosen language's title.
    const langs = languages === undefined ? null : cleanLanguages(languages);
    const name = en || he, titleSlot = { en: 'title', he: 'titleHe', yi: 'titleYi', fr: 'titleFr' };
    // New games start with no questions (gav): the host writes or collects their own.
    const startQuiz = quiz ?? (langs ? { title: '', titleHe: '', ...Object.fromEntries(langs.map(l => [titleSlot[l], name])), languages: langs, questions: [] } : { title: name, titleHe: he, questions: [] });
    const record = { slug, title: en, titleHe: he, createdAt: Date.now(), owner, theme, ...(owner === 'guest' ? { guestUntil: Date.now() + GUEST_HOURS * 3600000 } : {}) };
    const response = await this.room(slug).fetch('https://room/internal/init', { method: 'POST', body: JSON.stringify({ slug, title: en, titleHe: he, origin, quiz: startQuiz }) });
    if (!response.ok && response.status !== 409) throw new AppError((await response.json().catch(() => ({}))).error || 'Could not create the game.', response.status);
    // The account can be deleted while the game is being set up.
    if (owner !== 'admin' && owner !== 'guest' && !this.user(owner)) {
      await this.room(slug).fetch('https://room/internal/destroy', { method: 'POST' });
      throw new AppError('Sign in again.', 401);
    }
    this.saveGames([...this.games(), record]);
    await this.pushEntitlement(record);
    if (owner === 'guest') await this.scheduleAlarm();
    return { slug };
  }
  async ensureDefault(origin) {
    if (this.games().length) return;
    await this.createGame({ ...DEFAULT_GAME, origin, quiz: { ...sampleQuiz(), title: DEFAULT_GAME.title, titleHe: DEFAULT_GAME.titleHe } });
  }
  async listGames(who) {
    const pending = Object.fromEntries([...this.sql.exec(`SELECT slug, COUNT(*) AS n FROM submissions WHERE status = 'pending' GROUP BY slug`)].map(r => [r.slug, r.n]));
    const mine = this.games().filter(g => this.canHost(g, who) && (who.admin || this.ownerOf(g) !== 'guest' || who.guest === g.slug));
    return Promise.all(mine.map(async game => {
      const response = await this.room(game.slug).fetch('https://room/internal/summary');
      const summary = response.ok ? await response.json() : {};
      const e = this.entitlementOf(game);
      const { hold, ...info } = game, used = hold ? await this.phonesUsed(game.slug, hold.order).catch(() => ({ phones: 0, players: 0 })) : null;
      const open = hold && { callers: hold.callers, until: hold.until, held: hold.amount, currency: hold.currency, settling: Boolean(hold.settling), ...(hold.charge ?? this.holdCharge(game, used)) };
      return { ...info, hold: open ?? null, owner: this.ownerOf(game), ownerEmail: who.admin && game.owner && game.owner !== 'guest' && game.owner !== 'admin' ? this.user(game.owner)?.email : undefined, theme: game.theme ?? 'auto', players: e.players, callers: e.callers, under: e.under ?? null, included: hold ? undefined : callersIncluded(e), phone: e.phone, phoneMinutes: e.phone && e.phoneSeconds !== null ? Math.floor(e.phoneSeconds / 60) : null, phoneMinutesUsed: Math.round((game.phoneUsedSeconds ?? 0) / 60), plan: e.reason, passUntil: e.until, code: game.code, questionCount: summary.questionCount ?? 0, phase: summary.phase ?? 'idle', playing: summary.players ?? 0, gamesPlayed: summary.gamesPlayed ?? 0, samples: summary.samples ?? 0, pending: pending[game.slug] ?? 0 };
    }));
  }

  async linkOldApprovals() {
    // Questions approved before 8 Dec 2026 evening have no game question id or name in the game.
    if (this.ctx.storage.kv.get('linked-v1')) return;
    const rows = [...this.sql.exec(`SELECT id, slug, author, data FROM submissions WHERE status = 'approved' AND question_id IS NULL`)];
    for (const slug of new Set(rows.map(r => r.slug))) {
      const items = rows.filter(r => r.slug === slug).map(r => ({ key: r.id, author: r.author, ...JSON.parse(r.data) }));
      const response = await this.room(slug).fetch('https://room/internal/link-submissions', { method: 'POST', body: JSON.stringify({ items }) });
      if (!response.ok) continue;
      for (const [id, questionId] of Object.entries((await response.json()).links ?? {})) this.sql.exec(`UPDATE submissions SET question_id = ? WHERE id = ?`, questionId, id);
    }
    this.ctx.storage.kv.put('linked-v1', true);
  }
  submissions(slug, status, who) {
    if (!who?.admin) requireThat(slug && this.canHost(this.game(slug), who), 'Only the game owner can see its questions.', 403);
    const rows = [...this.sql.exec(`SELECT * FROM submissions WHERE (?1 IS NULL OR slug = ?1) AND (?2 IS NULL OR status = ?2) ORDER BY created_at DESC LIMIT 500`, slug ?? null, status ?? null)];
    return rows.map(r => ({ id: r.id, slug: r.slug, status: r.status, createdAt: r.created_at, decidedAt: r.decided_at, author: r.author, question: JSON.parse(r.data) }));
  }
  async submit(slug, input, ip) {
    requireThat(this.games().some(g => g.slug === slug), 'This game does not exist.', 404);
    requireThat(input && typeof input === 'object', 'A question is required.');
    // One send can hold many questions; each becomes its own submission to approve or reject.
    const list = Array.isArray(input.questions) ? input.questions : [input];
    requireThat(list.length >= 1, 'Add at least one question.');
    requireThat(list.length <= 50, 'Up to 50 questions in one send. Please send the rest separately.');
    requireThat(this.limit(`submit:${ip}`, 40, 3600000), 'Too many questions from here in one hour. Please try again later.', 429);
    const pendingCount = this.sql.exec(`SELECT COUNT(*) AS n FROM submissions WHERE slug = ? AND status = 'pending'`, slug).one().n;
    requireThat(pendingCount + list.length <= 1000, 'This game has too many questions waiting. Please try again later.', 429);
    const questions = list.map((item, index) => {
      try { return submittedQuestion(item); } catch (error) {
        if (list.length > 1 && error instanceof AppError) throw new AppError(`שאלה ${index + 1} · Question ${index + 1}: ${error.message}`, error.status ?? 400);
        throw error;
      }
    });
    const author = typeof input.author === 'string' ? input.author.trim().slice(0, 60) : '';
    const translatedQuestions = await Promise.all(questions.map(q => translateMissing(googleTranslate(this.env), q)));
    const now = Date.now();
    const ids = translatedQuestions.map((question, index) => {
      const id = crypto.randomUUID();
      this.sql.exec(`INSERT INTO submissions (id, slug, status, created_at, author, data) VALUES (?, ?, 'pending', ?, ?, ?)`, id, slug, now - index, author, JSON.stringify(question));
      return id;
    });
    return { id: ids[0], ids, count: ids.length, translated: translatedQuestions.filter(q => q.translated).length };
  }
  async decide(id, action, input, who) {
    const row = [...this.sql.exec(`SELECT * FROM submissions WHERE id = ?`, id)][0];
    requireThat(row, 'Submission not found.', 404);
    requireThat(this.canHost(this.game(row.slug), who), 'Only the game owner can decide on its questions.', 403);
    if (action === 'delete') { this.sql.exec(`DELETE FROM submissions WHERE id = ?`, id); return { ok: true }; }
    if (action === 'save') {
      // Edit a question that is waiting (or was rejected) without approving it.
      requireThat(row.status !== 'approved', 'This question is already in the game.', 409);
      const question = submittedQuestion(input?.question);
      this.sql.exec(`UPDATE submissions SET data = ? WHERE id = ?`, JSON.stringify(question), id);
      return { ok: true, saved: true };
    }
    if (action === 'update') {
      // Edit a question that was already approved: the game's copy changes too.
      requireThat(row.status === 'approved', 'Approve this question first.', 409);
      requireThat(row.question_id, 'This question was approved before editing here was possible. Edit it on the host screen.', 409);
      const question = submittedQuestion(input?.question);
      const response = await this.room(row.slug).fetch('https://room/internal/edit-question', { method: 'POST', body: JSON.stringify({ id: row.question_id, question: row.author ? { ...question, author: row.author } : question }) });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new AppError(result.error || 'Could not change the question.', response.status);
      this.sql.exec(`UPDATE submissions SET data = ?, decided_at = ? WHERE id = ?`, JSON.stringify(question), Date.now(), id);
      return { ok: true, updated: true };
    }
    if (action === 'unapprove') {
      // Take an approved question back out of the game and put it back in the waiting list.
      requireThat(row.status === 'approved' && row.question_id, 'Only questions approved here can be moved back.', 409);
      const response = await this.room(row.slug).fetch('https://room/internal/remove-question', { method: 'POST', body: JSON.stringify({ id: row.question_id }) });
      if (!response.ok) throw new AppError((await response.json().catch(() => ({}))).error || 'Could not remove the question from the game.', response.status);
      this.sql.exec(`UPDATE submissions SET status = 'pending', decided_at = NULL, question_id = NULL WHERE id = ?`, id);
      return { ok: true };
    }
    if (action === 'reject') { this.sql.exec(`UPDATE submissions SET status = 'rejected', decided_at = ? WHERE id = ?`, Date.now(), id); return { ok: true }; }
    requireThat(action === 'approve', 'Unknown action.');
    requireThat(row.status !== 'approved', 'This question is already in the game.', 409);
    const question = input?.question ? submittedQuestion(input.question) : JSON.parse(row.data);
    const response = await this.room(row.slug).fetch('https://room/internal/add-question', { method: 'POST', body: JSON.stringify(row.author ? { ...question, author: row.author } : question) });
    const result = await response.json().catch(() => ({}));
    if (!response.ok) throw new AppError(result.error || 'Could not add the question.', response.status);
    this.sql.exec(`UPDATE submissions SET status = 'approved', decided_at = ?, data = ?, question_id = ? WHERE id = ?`, Date.now(), JSON.stringify(question), result.questionId ?? null, id);
    return { ok: true, questionCount: result.questionCount };
  }

  // ----- join codes: a random 6-digit code for each lobby -----
  newCode(slug) {
    const games = this.games(), game = games.find(g => g.slug === slug);
    requireThat(game, 'This game does not exist.', 404);
    if (game.code) this.ctx.storage.kv.delete(`code:${game.code}`);
    let code;
    do { code = String(100000 + (crypto.getRandomValues(new Uint32Array(1))[0] % 900000)); } while (this.ctx.storage.kv.get(`code:${code}`));
    this.ctx.storage.kv.put(`code:${code}`, { slug, at: Date.now() });
    game.code = code;
    // One more game played this month, for the dashboard hub.
    this.sql.exec(`INSERT INTO activity (month, slug, lobbies) VALUES (?, ?, 1) ON CONFLICT (month, slug) DO UPDATE SET lobbies = lobbies + 1`, monthOf(Date.now()), slug);
    if (game.owner === 'guest') game.guestUntil = Date.now() + GUEST_HOURS * 3600000;
    this.saveGames(games);
    const e = this.entitlementOf(game);
    return { code, players: e.players, callers: e.callers, under: e.under ?? null, plan: e.reason, hold: e.reason === 'phones' ? game.hold.order : null, phone: e.phone, phoneSeconds: e.phoneSeconds, theme: effectiveTheme(game.theme), themeChoice: game.theme ?? 'auto' };
  }
  findCode(code) {
    const entry = this.ctx.storage.kv.get(`code:${code}`);
    if (!entry || Date.now() - entry.at > CODE_HOURS * 3600000) return null;
    const game = this.game(entry.slug);
    if (!game || game.code !== code) return null;
    return { slug: game.slug, phone: this.entitlementOf(game).phone };
  }

  // ----- accounts -----
  // The account is made once the code sent to its address is typed (finishEmailCheck). If our email is down or not
  // set up, it is made right away and stays unconfirmed, so a mail problem never stops sign-ups.
  async signup({ email, password, name, language, ip }) {
    requireThat(this.limit(`signup:${ip}`, 10, 3600000), 'Too many new accounts from here. Try again later.', 429);
    email = String(email ?? '').trim().toLowerCase();
    requireThat(EMAIL.test(email), 'Enter a valid email address.');
    requireThat(typeof password === 'string' && password.length >= 6 && password.length <= 200, 'The password needs at least 6 characters.');
    this.requireFreeEmail(email);
    const account = { email, name: String(name ?? '').trim().slice(0, 60), pass: await hashPassword(password) };
    const check = this.env.CODE_MAIL ? await this.startEmailCheck({ kind: 'signup', ...account, language }) : null;
    return check ? { check } : { user: this.addUser(account) };
  }
  requireFreeEmail(email) {
    requireThat(![...this.sql.exec(`SELECT id FROM users WHERE email = ?`, email)].length, 'There is already an account with this email. Sign in instead.', 409);
  }
  addUser({ email, name, pass }, confirmedAt = null) {
    this.requireFreeEmail(email);
    const id = `u${crypto.randomUUID().replaceAll('-', '').slice(0, 20)}`;
    this.sql.exec(`INSERT INTO users (id, email, name, pass, created_at, email_confirmed_at) VALUES (?, ?, ?, ?, ?, ?)`, id, email, name, pass, Date.now(), confirmedAt);
    return this.user(id);
  }

  // ----- confirming the email address: a code sent to it (cloud/mail.mjs) -----
  // Sends a code and returns { id, email }, or null when our email is down.
  async startEmailCheck({ kind, email, userId = null, name = null, pass = null, language }) {
    this.sql.exec(`DELETE FROM email_checks WHERE created_at < ?`, Date.now() - EMAIL_KEEP_MS);
    this.requireEmailsLeft(email);
    const id = crypto.randomUUID(), code = callCode();
    language = ['he', 'en', 'yi', 'fr'].includes(language) ? language : 'en';
    // Saved before sending, so that requests at the same moment are all counted.
    this.sql.exec(`INSERT INTO email_checks (id, kind, email, user_id, name, pass, code, language, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`, id, kind, email, userId, name, pass, code, language, Date.now());
    if (!(await this.ctx.storage.getAlarm())) await this.ctx.storage.setAlarm(Date.now() + 3600000);
    const result = await sendCode(this.env, email, code, language);
    if (result === 'sent') return { id, email };
    this.sql.exec(`DELETE FROM email_checks WHERE id = ?`, id);
    requireThat(result !== 'refused', 'We could not send an email to this address. Check it and try again.', 422);
    return null;
  }
  requireEmailsLeft(email) {
    const sent = ms => [...this.sql.exec(`SELECT COALESCE(SUM(sends), 0) AS n FROM email_checks WHERE email = ? AND created_at >= ?`, email, Date.now() - ms)][0].n;
    requireThat(sent(3600000) < EMAILS_AN_HOUR && sent(EMAIL_KEEP_MS) < EMAILS_A_DAY, 'Too many emails to this address. Try again later.', 429);
  }
  emailCheck(id) {
    const row = [...this.sql.exec(`SELECT * FROM email_checks WHERE id = ? AND created_at >= ?`, String(id ?? ''), Date.now() - EMAIL_CHECK_MS)][0];
    requireThat(row, 'This took too long. Start again.', 410);
    return row;
  }
  // The same code again, so an earlier email that arrives late still works.
  async resendEmailCode(id, ip) {
    requireThat(this.limit(`resend:${ip}`, 20, 3600000), 'Too many emails from here. Try again later.', 429);
    const row = this.emailCheck(id);
    this.requireEmailsLeft(row.email);
    this.sql.exec(`UPDATE email_checks SET sends = sends + 1 WHERE id = ?`, row.id);
    const result = await sendCode(this.env, row.email, row.code, row.language);
    requireThat(result !== 'refused', 'We could not send an email to this address. Check it and try again.', 422);
    requireThat(result === 'sent', 'We could not send the email right now. Try again later.', 503);
    return { ok: true };
  }
  // Checks a typed code. A sign-up becomes an account; an existing account is marked as confirmed.
  finishEmailCheck(id, kind, typed, uid) {
    const row = this.emailCheck(id);
    requireThat(row.kind === kind && (kind === 'signup' || (uid && row.user_id === uid)), 'This took too long. Start again.', 410);
    requireThat(row.tries < 5, 'Too many wrong codes. Start again.', 429);
    this.sql.exec(`UPDATE email_checks SET tries = tries + 1 WHERE id = ?`, row.id);
    requireThat(sameText(cleanCode(typed), row.code), 'That code is not right.', 403);
    let user;
    if (kind === 'signup') user = this.addUser(row, Date.now());
    else {
      this.sql.exec(`UPDATE users SET email_confirmed_at = ? WHERE id = ? AND email = ?`, Date.now(), uid, row.email);
      user = this.user(uid);
    }
    this.sql.exec(`DELETE FROM email_checks WHERE email = ?`, row.email);
    return user;
  }
  async confirmEmailStart(uid, { language }) {
    const user = this.user(uid);
    requireThat(user, 'Sign in first.', 401);
    requireThat(!user.emailConfirmed, 'This email address is already confirmed.', 409);
    const check = await this.startEmailCheck({ kind: 'confirm', email: user.email, userId: uid, language });
    requireThat(check, 'We could not send the email right now. Try again later.', 503);
    return { check: check.id, email: check.email };
  }
  async signin({ email, password, ip }) {
    requireThat(this.limit(`signin:${ip}`, 15, 600000), 'Too many tries. Wait 10 minutes and try again.', 429);
    const row = [...this.sql.exec(`SELECT id, pass FROM users WHERE email = ?`, String(email ?? '').trim().toLowerCase())][0];
    requireThat(row && typeof password === 'string' && await checkPassword(password, row.pass), 'The email or password is not right.', 403);
    const user = this.user(row.id);
    // Two-step sign-in is on: the password only opens a check that waits for the call.
    return user.twoStep ? { check: this.startCheck(user.id, 'signin', this.twoStepRow(user.id).phone) } : { user };
  }

  // ----- two-step sign-in for accounts: call from the saved phone and type the code -----
  // The numbers to call, or none when the phone line is not open to the public.
  callNumbers() {
    const env = this.env;
    return env.TELNYX_API_KEY && env.TELNYX_PUBLIC_KEY && env.PHONE_DISPLAY === 'live' ? phoneNumbersFrom(env) : [];
  }
  twoStepRow(id) {
    const row = [...this.sql.exec(`SELECT two_step_phone, two_step_codes FROM users WHERE id = ?`, id)][0];
    return { phone: row?.two_step_phone ?? null, codes: JSON.parse(row?.two_step_codes ?? '[]') };
  }
  startCheck(userId, kind, phone) {
    this.sql.exec(`DELETE FROM call_checks WHERE created_at < ?`, Date.now() - CHECK_MS);
    const id = crypto.randomUUID();
    this.sql.exec(`INSERT INTO call_checks (id, user_id, kind, phone, created_at) VALUES (?, ?, ?, ?, ?)`, id, userId, kind, phone, Date.now());
    return { id, numbers: this.callNumbers() };
  }
  // The phone line asks: does this caller have a sign-in waiting? The newest one gets the code. Without
  // the right password on the site there is nothing waiting, so a faked caller ID alone hears nothing.
  codeForCall(phone) {
    const row = [...this.sql.exec(`SELECT id, code, calls FROM call_checks WHERE phone = ? AND created_at >= ? ORDER BY created_at DESC, rowid DESC LIMIT 1`, String(phone ?? ''), Date.now() - CHECK_MS)][0];
    if (!row || row.calls >= 5) return null;
    const code = row.code ?? callCode();
    this.sql.exec(`UPDATE call_checks SET code = ?, calls = calls + 1 WHERE id = ?`, code, row.id);
    return code;
  }
  // Checks a typed code (or, when signing in, a backup code) and closes the check.
  finishCheck(id, kind, typed, uid) {
    const row = [...this.sql.exec(`SELECT * FROM call_checks WHERE id = ? AND kind = ? AND created_at >= ?`, String(id ?? ''), kind, Date.now() - CHECK_MS)][0];
    requireThat(row && (uid === undefined || row.user_id === uid), 'This took too long. Start again.', 410);
    requireThat(row.tries < 5 && this.strike(`call:${row.user_id}`, 15, 3600000), 'Too many wrong codes. Wait a while, then start again.', 429);
    this.sql.exec(`UPDATE call_checks SET tries = tries + 1 WHERE id = ?`, id);
    const code = cleanCode(typed);
    let ok = Boolean(row.code) && isDigitCode(code) && sameText(code, row.code);
    if (!ok && kind === 'signin' && !isDigitCode(code)) {
      const left = useBackupCode(this.twoStepRow(row.user_id).codes, code);
      if (left) { ok = true; this.sql.exec(`UPDATE users SET two_step_codes = ? WHERE id = ?`, JSON.stringify(left), row.user_id); }
    }
    requireThat(ok, 'That code is not right.', 403);
    this.sql.exec(`DELETE FROM call_checks WHERE user_id = ?`, row.user_id);
    this.clearStrikes(`call:${row.user_id}`);
    return row;
  }
  async confirmPassword(uid, password) {
    const row = uid ? [...this.sql.exec(`SELECT pass FROM users WHERE id = ?`, uid)][0] : null;
    requireThat(row, 'Sign in first.', 401);
    requireThat(this.strike(`password:${uid}`, 10, 600000), 'Too many tries. Wait 10 minutes and try again.', 429);
    requireThat(typeof password === 'string' && await checkPassword(password, row.pass), 'The password is not right.', 403);
    this.clearStrikes(`password:${uid}`);
  }
  twoStepStatus(uid) {
    requireThat(this.user(uid), 'Sign in first.', 401);
    const { phone, codes } = this.twoStepRow(uid);
    return { available: this.callNumbers().length > 0, on: Boolean(phone), phoneEnd: phone?.slice(-4) ?? null, codesLeft: codes.length };
  }
  async twoStepStart(uid, { password, dial, phone }) {
    requireThat(this.callNumbers().length, 'The phone line is not open right now.', 503);
    await this.confirmPassword(uid, password);
    const number = savedPhone(dial, phone);
    requireThat(!this.callNumbers().some(n => n.number.replace(/\D/g, '') === number), 'Enter your own phone number.');
    return { ...this.startCheck(uid, 'setup', number), phone: formatPhone(`+${number}`) };
  }
  twoStepConfirm(uid, { check, code }) {
    requireThat(uid, 'Sign in first.', 401);
    const { phone } = this.finishCheck(check, 'setup', code, uid), { codes, hashes } = newBackupCodes();
    this.sql.exec(`UPDATE users SET two_step_phone = ?, two_step_codes = ?, session_version = session_version + 1 WHERE id = ?`, phone, JSON.stringify(hashes), uid);
    return { codes, user: this.user(uid) };
  }
  clearTwoStep(uid) {
    this.sql.exec(`UPDATE users SET two_step_phone = NULL, two_step_codes = NULL WHERE id = ?`, uid);
    this.sql.exec(`DELETE FROM call_checks WHERE user_id = ?`, uid);
  }

  // ----- two-step sign-in for the site password: a code from an authenticator app -----
  // ADMIN_2FA_OFF=1 (a Worker variable) is the way back in when the app and the backup codes are lost.
  adminTwoStepOff() { return String(this.env.ADMIN_2FA_OFF ?? '') === '1'; }
  adminVersion() { return this.ctx.storage.kv.get('adminVersion') ?? 0; }
  bumpAdminVersion() { this.ctx.storage.kv.put('adminVersion', this.adminVersion() + 1); }
  async adminLogin({ password, code, ip }) {
    requireThat(this.limit(`login:${ip}`, 10, 600000) && this.limit('login:all', 60, 600000), 'Too many wrong passwords. Wait 10 minutes and try again.', 429);
    requireThat(this.env.ADMIN_PASSWORD, 'The site password is not set.', 503);
    requireThat(typeof password === 'string' && sameText(password, String(this.env.ADMIN_PASSWORD)), 'That password is not right.', 403);
    this.attempts.delete(`login:${ip}`);
    if (this.adminTwoStepOff()) return { ok: true, temporary: true, version: this.adminVersion() };
    const kv = this.ctx.storage.kv, saved = kv.get('adminTwoStep');
    if (saved) {
      if (code === undefined) return { step: 'code' };
      await this.checkAdminCode(code);
      return { ok: true, version: this.adminVersion() };
    }
    // First time: show a key for the authenticator app, and save it once a code from it is right.
    let pending = kv.get('adminTwoStepPending');
    if (!pending || Date.now() - pending.at > 15 * 60000) { pending = { secret: newSecret(), at: Date.now() }; kv.put('adminTwoStepPending', pending); }
    if (code === undefined) return { step: 'setup', secret: pending.secret, qr: qrSvgFor(totpUri(pending.secret)) };
    requireThat(this.strike('admin-code', 10, 3600000), 'Too many wrong codes. Wait an hour and try again.', 429);
    const step = await totpStep(pending.secret, cleanCode(code));
    requireThat(step !== null, 'That code is not right.', 403);
    requireThat(!kv.get('adminTwoStep'), 'Two-step sign-in was just set up. Sign in again.', 409);
    const { codes, hashes } = newBackupCodes();
    kv.put('adminTwoStep', { secret: pending.secret, lastStep: step, codes: hashes });
    kv.delete('adminTwoStepPending'); this.clearStrikes('admin-code'); this.bumpAdminVersion();
    return { ok: true, codes, version: this.adminVersion() };
  }
  // A code from the app, or one of the backup codes. Each works once.
  async checkAdminCode(typed) {
    const kv = this.ctx.storage.kv, code = cleanCode(typed);
    requireThat(this.strike('admin-code', 10, 3600000), 'Too many wrong codes. Wait an hour and try again.', 429);
    const step = isDigitCode(code) ? await totpStep(kv.get('adminTwoStep')?.secret ?? '', code) : null;
    // Read again: another sign-in may have used the same code while this one was being checked.
    const saved = kv.get('adminTwoStep');
    requireThat(saved, 'Two-step sign-in is not set up.', 409);
    if (step !== null && step > saved.lastStep) kv.put('adminTwoStep', { ...saved, lastStep: step });
    else {
      const left = isDigitCode(code) ? null : useBackupCode(saved.codes, code);
      requireThat(left, 'That code is not right.', 403);
      kv.put('adminTwoStep', { ...saved, codes: left });
    }
    this.clearStrikes('admin-code');
  }
  adminTwoStepStatus() {
    const saved = this.ctx.storage.kv.get('adminTwoStep');
    return { on: Boolean(saved), off: this.adminTwoStepOff(), codesLeft: saved?.codes.length ?? 0 };
  }
  async adminTwoStepChange({ action, code }) {
    requireThat(['codes', 'reset'].includes(action), 'Unknown action.');
    // With the escape hatch on there may be no way to get a code, so none is asked.
    if (!(action === 'reset' && this.adminTwoStepOff())) await this.checkAdminCode(code);
    const kv = this.ctx.storage.kv;
    if (action === 'reset') { kv.delete('adminTwoStep'); kv.delete('adminTwoStepPending'); this.bumpAdminVersion(); return { ok: true }; }
    const { codes, hashes } = newBackupCodes();
    kv.put('adminTwoStep', { ...kv.get('adminTwoStep'), codes: hashes });
    return { ok: true, codes };
  }
  listUsers() {
    return [...this.sql.exec(`SELECT * FROM users ORDER BY created_at DESC LIMIT 1000`)].map(r => ({ id: r.id, email: r.email, name: r.name, memberUntil: r.member_until, isAdmin: Boolean(r.is_admin), twoStep: Boolean(r.two_step_phone), emailConfirmed: Boolean(r.email_confirmed_at), notCustomer: Boolean(r.not_customer), createdAt: r.created_at, phoneMinutes: Math.floor((r.phone_seconds ?? 0) / 60), games: this.games().filter(g => g.owner === r.id).length }));
  }
  async updateUser(id, input) {
    const user = this.user(id);
    requireThat(user, 'Account not found.', 404);
    if (input.memberDays !== undefined) {
      const days = Number(input.memberDays);
      requireThat(Number.isInteger(days) && days >= 0 && days <= 3660, 'Days must be a whole number from 0 to 3660.');
      const until = days === 0 ? 0 : Math.max(Date.now(), user.memberUntil) + days * 86400000;
      this.sql.exec(`UPDATE users SET member_until = ? WHERE id = ?`, until, id);
    }
    // Membership phone minutes: addPhoneMinutes on a purchase, phoneMinutes to set them (admin).
    if (input.addPhoneMinutes !== undefined || input.phoneMinutes !== undefined) {
      const n = Number(input.addPhoneMinutes ?? input.phoneMinutes);
      requireThat(Number.isInteger(n) && n >= 0 && n <= 1000000, 'Minutes must be a whole number from 0 to 1,000,000.');
      // Minutes left from a membership that already ended do not carry over.
      const keep = input.addPhoneMinutes !== undefined && user.memberUntil > Date.now() ? user.phoneSeconds : 0;
      this.sql.exec(`UPDATE users SET phone_seconds = ? WHERE id = ?`, keep + n * 60, id);
    }
    // For someone who lost their phone and their backup codes.
    if (input.twoStep === false) this.clearTwoStep(id);
    if (input.isAdmin !== undefined) this.sql.exec(`UPDATE users SET is_admin = ? WHERE id = ?`, input.isAdmin ? 1 : 0, id);
    if (input.notCustomer !== undefined) this.sql.exec(`UPDATE users SET not_customer = ? WHERE id = ?`, input.notCustomer ? 1 : 0, id);
    if (input.password !== undefined) {
      requireThat(typeof input.password === 'string' && input.password.length >= 6 && input.password.length <= 200, 'The password needs at least 6 characters.');
      this.sql.exec(`UPDATE users SET pass = ? WHERE id = ?`, await hashPassword(input.password), id);
    }
    for (const game of this.games().filter(g => g.owner === id)) await this.pushEntitlement(game);
    return this.user(id);
  }
  // Deletes an account for good, with its games, their questions and pictures, and the questions sent to them.
  // Its orders stay for the accounts and tax, without the name or email address, which are only in the users table.
  async deleteAccount(id) {
    const user = this.user(id);
    requireThat(user, 'Account not found.', 404);
    requireThat(!user.isAdmin, 'Admin accounts cannot be deleted here.', 409);
    // Cards on hold are charged or released before anything goes, so if Stripe doesn't answer the account is still whole.
    for (const game of this.games().filter(g => g.owner === id && g.hold)) await this.settleHold(game.slug);
    // Asked again each time: a game can be made in another tab while these are being deleted (createGame checks too).
    for (let game; (game = this.games().find(g => g.owner === id));) await this.deleteGame(game.slug);
    this.sql.exec(`DELETE FROM call_checks WHERE user_id = ?`, id);
    this.sql.exec(`DELETE FROM email_checks WHERE email = ?`, user.email);
    // The month's sign-up count stays right without the account (hubFeed).
    const month = `deletedSignups:${monthOf(user.createdAt)}`;
    this.ctx.storage.kv.put(month, (this.ctx.storage.kv.get(month) ?? 0) + 1);
    this.sql.exec(`DELETE FROM users WHERE id = ?`, id);
    for (const kind of ['password', 'call']) this.clearStrikes(`${kind}:${id}`);
    return { ok: true };
  }
  // minutes: phone minutes the pass brings (added to what a live pass has left).
  async grantPass(slug, players, days, minutes) {
    const games = this.games(), game = games.find(g => g.slug === slug);
    requireThat(game, 'This game does not exist.', 404);
    requireThat(Number.isInteger(players) && players >= 1 && players <= MAX_CALLERS, `Players must be 1 to ${MAX_CALLERS}.`);
    requireThat(Number.isInteger(days) && days >= 0 && days <= 366, 'Days must be 0 to 366.');
    minutes ??= this.pricing().passes.find(p => p.players === players)?.minutes ?? players * 20;
    requireThat(Number.isInteger(minutes) && minutes >= 0 && minutes <= 1000000, 'Minutes must be a whole number from 0 to 1,000,000.');
    const live = game.pass && game.pass.until > Date.now();
    const seconds = (live ? Math.max(0, game.pass.seconds ?? 0) : 0) + minutes * 60;
    game.pass = days === 0 ? null : { players: live ? Math.max(players, game.pass.players) : players, until: Math.max(Date.now(), game.pass?.until ?? 0) + days * 86400000, seconds };
    this.saveGames(games);
    return this.pushEntitlement(game);
  }

  // ----- orders (Stripe or PayPal) -----
  createOrder({ uid, kind, slug, phones, landing, currency = BASE_CURRENCY }) {
    const user = this.user(uid), pricing = pricingIn(this.pricing(), currency);
    requireThat(user, 'Sign in first.', 401);
    requireThat(pricing, 'Prices are not available in this currency.');
    requireThat(this.limit(`order:${uid}`, 20, 3600000), 'Too many purchases started. Try again later.', 429);
    if (kind === 'member') slug = null;
    requireThat(kind === 'member' || typeof slug === 'string', 'Unknown purchase.');
    let amount, players = null, description, hold = null;
    if (kind === 'member') { amount = pricing.member.price; description = `Membership, ${pricing.member.days} days, ${pricing.member.minutes} phone minutes`; }
    else if (kind === 'minutes') {
      const game = this.game(slug);
      requireThat(game && this.ownerOf(game) === uid, 'You can only buy minutes for your own game.', 403);
      requireThat(this.entitlementOf(game).phone, 'This game has no phone line yet. Choose how many phones first.', 409);
      requireThat(['phones', 'pass', 'member'].includes(this.entitlementOf(game).reason), 'Extra minutes are for games that pay for phones.', 409);
      amount = pricing.extra.price; players = pricing.extra.minutes;
      description = `${pricing.extra.minutes} extra phone minutes for one game`;
    } else {
      requireThat(kind === 'phones', 'Unknown purchase.');
      const game = this.game(slug);
      requireThat(game && this.ownerOf(game) === uid, 'You can only open phones for your own game.', 403);
      requireThat(Number.isInteger(phones) && phones >= 1 && phones <= MAX_CALLERS, `Phones must be a whole number from 1 to ${MAX_CALLERS}.`);
      requireThat(!game.hold, 'This game already has phones open. Finish and pay for them first.', 409);
      const e = this.entitlementOf(game);
      // Callers the membership or pass already covers are not paid for again.
      const included = callersIncluded(e), extra = phones - included;
      requireThat(extra > 0, 'This game can already take that many callers.', 409);
      // The rates of this moment go with the order: changing prices later does not change what this host pays.
      const rates = phoneRates(pricing);
      amount = phonesPrice(rates, extra); players = phones;
      // under: the launch offer as it was when the host decided; free calls stay free if it ends before the charge.
      hold = { rates, seconds: extra * pricing.phone.minutes * 60, days: pricing.phone.days, included, under: e.under ?? null };
      description = `Hold for up to ${phones} phones${included ? ` (${included} are already included)` : ''}. After the game you pay only for the phones that joined.`;
    }
    requireThat(amount > 0, 'This item has no price yet. Ask the site admin.', 409);
    const id = crypto.randomUUID();
    this.sql.exec(`INSERT INTO orders (id, user_id, kind, slug, pass_id, players, amount, currency, status, created_at, landing, hold) VALUES (?, ?, ?, ?, NULL, ?, ?, ?, 'new', ?, ?, ?)`, id, uid, kind, slug, players, amount, pricing.currency, Date.now(), orderLanding(landing), hold && JSON.stringify(hold));
    return { id, hold: Boolean(hold), amount, currency: pricing.currency, description, email: user.email };
  }
  // ----- paying per phone: a hold on the card, charged after the game -----
  // The card is held: open the phones. Order status: sent -> held -> paid (charged) or released.
  async markHeld(id, { amount, currency, paymentId }) {
    const row = this.order(id);
    requireThat(row && row.kind === 'phones', 'Order not found.', 404);
    // The return page and Stripe's webhook both report it.
    if (HOLD_DONE.includes(row.status)) return { ok: true, already: true, slug: row.slug };
    requireThat(Math.abs(Number(amount) - row.amount) < 0.01 && currency === row.currency && typeof paymentId === 'string', 'The held amount does not match the order.', 409);
    const { days, ...terms } = JSON.parse(row.hold), games = this.games(), game = games.find(g => g.slug === row.slug);
    if (!game || game.hold) {
      // The game was deleted, or a second checkout was open for it: let this card go.
      await finishHold(this.env, { paymentId, orderId: id, amount: 0, currency });
      this.sql.exec(`UPDATE orders SET status = 'released' WHERE id = ?`, id);
      return { ok: false, released: true, slug: row.slug };
    }
    game.hold = { ...terms, order: id, paymentId, currency, amount: row.amount, callers: row.players, until: Date.now() + days * 86400000 };
    // Kept with the order too, so a hold can always be found and settled (settleDueHolds).
    this.sql.exec(`UPDATE orders SET status = 'held', hold = ? WHERE id = ?`, JSON.stringify(game.hold), id);
    delete game.lastCharge;
    this.saveGames(games);
    await this.scheduleAlarm();
    await this.pushEntitlement(game);
    return { ok: true, slug: row.slug };
  }
  // What the phones that joined so far come to. Phones a membership or pass covers are not charged, whether it was
  // there before the hold or bought during it. A small game is free when the launch offer was on as the hold was made,
  // unless its calls went past the account's free minutes for the day (freeOver, set in phoneUsage).
  holdCharge(game, used) {
    const hold = game.hold, phones = Math.min(hold.callers, used.phones), included = Math.min(phones, this.holdIncluded(game));
    const free = Boolean(hold.under) && !hold.freeOver && used.players < hold.under;
    return { phones, included, free, amount: free ? 0 : Math.min(hold.amount, phonesPrice(hold.rates, phones - included)) };
  }
  holdIncluded(game) { return Math.max(game.hold.included ?? 0, callersIncluded(this.entitlementOf({ ...game, hold: null }))); }
  // close: 'plan' ends the counting; 'calls' also hangs up on everyone still on the line.
  phonesUsed(slug, order, close = '') { return this.room(slug).fetch(`https://room/internal/phones?hold=${order}&close=${close}`, { method: close ? 'POST' : 'GET' }).then(r => { if (!r.ok) throw new AppError('The game did not answer. Please try again.', 502); return r.json(); }); }
  // Closes the phones, charges for the ones that joined and lets the rest of the hold go.
  async settleHold(slug) {
    const find = () => { const games = this.games(), game = games.find(g => g.slug === slug); return { games, game }; };
    let { games, game } = find();
    requireThat(game?.hold, 'No phones are open in this game.', 409);
    requireThat(!this.settling.has(slug), 'Already on it. Refresh in a moment.', 409);
    this.settling.add(slug);
    try {
      const order = game.hold.order;
      if (!game.hold.charge) {
        // No new callers from here on, so the count is final. The calls end here, unless a membership took them over.
        game.hold.carries ??= this.entitlementOf(whileOpen(game)).reason === 'phones';
        game.hold.settling = true;
        this.saveGames(games);
        await this.pushEntitlement(game);
        const used = await this.phonesUsed(slug, order, game.hold.carries ? 'calls' : 'plan');
        // Read again: the calls that just ended reported their minutes.
        ({ games, game } = find());
        const charge = this.holdCharge(game, used);
        // Saved before Stripe is asked: a retry must ask for the same amount.
        game.hold.charge = charge;
        this.saveGames(games);
      }
      const { paymentId, currency, charge } = game.hold;
      const result = await finishHold(this.env, { paymentId, orderId: order, amount: charge.amount, currency });
      const row = this.order(order), paid = result.charged > 0;
      // Nothing came in although phones were used: the hold ran out or was released in Stripe.
      const status = paid ? 'paid' : charge.amount > 0 ? 'hold-lost' : 'released';
      this.sql.exec(`UPDATE orders SET status = ?, amount = ?, players = ?, paid_at = ?, fee = ?, note = ? WHERE id = ?`, status, paid ? result.charged : row.amount, charge.phones, paid ? Date.now() : null, paid && Number.isFinite(result.fee) ? result.fee : null, `Held ${row.amount} ${currency} for ${row.players} phones`, order);
      ({ games, game } = find());
      if (game) {
        // Paid phones do not use up the account's free minutes.
        if (!charge.free) this.returnPromo(game);
        game.lastCharge = { phones: charge.phones, amount: result.charged, currency, at: Date.now() };
        delete game.hold;
        this.saveGames(games);
        await this.pushEntitlement(game);
      }
      if (paid) await this.countPaid(this.order(order));
      return { ok: true, phones: charge.phones, amount: result.charged, currency };
    } finally { this.settling.delete(slug); }
  }
  // Charge by itself 12 hours after the last call, or when the phones' days are over.
  async settleDueHolds(now = Date.now()) {
    await this.findLostHolds();
    for (const { slug, hold } of this.games().filter(g => g.hold)) {
      try {
        const used = hold.charge || hold.settling || hold.until <= now ? null : await this.phonesUsed(slug, hold.order);
        if (!used || used.phones > 0 && now - used.lastAt > 12 * 3600000) await this.settleHold(slug);
      } catch (error) { console.error('hold', slug, error?.message || error); /* tried again within the hour */ }
    }
  }
  // An order says a card is held, but its game does not know (the games list was saved over, or came from a backup):
  // put the hold back so it is charged as usual, or let the card go when the game is gone or has another hold.
  async findLostHolds() {
    for (const row of [...this.sql.exec(`SELECT * FROM orders WHERE status = 'held'`)]) {
      const games = this.games(), game = games.find(g => g.slug === row.slug), hold = JSON.parse(row.hold ?? '{}');
      if (game?.hold?.order === row.id || this.settling.has(row.slug)) continue;
      try {
        requireThat(hold.paymentId, 'This hold has no payment number.', 409);
        if (game && !game.hold) { game.hold = hold; this.saveGames(games); await this.pushEntitlement(game); continue; }
        const { charged, fee } = await finishHold(this.env, { paymentId: hold.paymentId, orderId: row.id, amount: 0, currency: row.currency });
        this.sql.exec(`UPDATE orders SET status = ?, amount = ?, paid_at = ?, fee = ?, note = 'The game was gone' WHERE id = ? AND status = 'held'`, charged ? 'paid' : 'released', charged || row.amount, charged ? Date.now() : null, charged && Number.isFinite(fee) ? fee : null, row.id);
      } catch (error) { console.error('lost hold', row.id, error?.message || error); }
    }
  }
  // One alarm an hour while there are guest games or email codes to clean up, or cards on hold.
  async scheduleAlarm() {
    const waiting = () => [...this.sql.exec(`SELECT 1 FROM orders WHERE status = 'held' UNION ALL SELECT 1 FROM email_checks LIMIT 1`)].length > 0;
    if ((this.games().some(g => g.owner === 'guest' || g.hold) || waiting()) && !(await this.ctx.storage.getAlarm())) await this.ctx.storage.setAlarm(Date.now() + 3600000);
  }
  // Bought extra minutes belong to one game and do not run out with a pass.
  // (For a 'minutes' order the orders.players column holds the minutes.)
  async addMinutes(slug, minutes) {
    const games = this.games(), game = games.find(g => g.slug === slug);
    requireThat(game, 'This game does not exist.', 404);
    requireThat(Number.isInteger(minutes) && minutes > 0 && minutes <= 1000000, 'Minutes must be a whole number from 1 to 1,000,000.');
    game.extraSeconds = Math.max(0, game.extraSeconds ?? 0) + minutes * 60;
    this.saveGames(games);
    return this.pushEntitlement(game);
  }
  // A game's room reports phone time its calls used (whole minutes).
  async phoneUsage(slug, seconds) {
    requireThat(Number.isInteger(seconds) && seconds > 0 && seconds <= 7 * 86400 * 200, 'Bad usage.');
    const games = this.games(), game = games.find(g => g.slug === slug);
    requireThat(game, 'This game does not exist.', 404);
    const owner = this.ownerOf(game), user = owner === 'admin' || owner === 'guest' ? null : this.user(owner);
    // While a hold is being settled, the last calls still come off its minutes.
    const source = game.hold?.settling && game.hold.carries ? whileOpen(game) : game;
    if (game.hold) game.hold.included = this.holdIncluded(game);
    const split = splitUsage(this.entitlementOf(source), game, user, seconds);
    if (split.pass && game.pass) game.pass.seconds = Math.max(0, (game.pass.seconds ?? 0) - split.pass);
    if (split.hold && game.hold) game.hold.seconds = Math.max(0, game.hold.seconds - split.hold);
    if (split.extra) game.extraSeconds = Math.max(0, (game.extraSeconds ?? 0) - split.extra);
    game.phoneUsedSeconds = (game.phoneUsedSeconds ?? 0) + seconds;
    this.sql.exec(`INSERT INTO phone_usage (month, seconds) VALUES (?, ?) ON CONFLICT(month) DO UPDATE SET seconds = seconds + excluded.seconds`, monthOf(Date.now()), seconds);
    // A small game on a card hold is free too, so it uses the same free minutes. Past the day's minutes it is paid.
    const heldFree = split.hold && user && game.hold?.under && !game.hold.freeOver ? split.hold : 0, promo = split.promo + heldFree;
    if (heldFree) {
      (game.hold.promo ??= {})[today()] = (game.hold.promo[today()] ?? 0) + heldFree;
      if (user.promoUsedToday + heldFree > this.pricing().promo.dayMinutes * 60) game.hold.freeOver = true;
    }
    this.saveGames(games);
    if (promo && user) {
      const pricing = this.pricing(), month = monthOf(Date.now()), before = this.promoUsed(month);
      this.sql.exec(`UPDATE users SET promo_day_seconds = CASE WHEN promo_day = ? THEN promo_day_seconds ELSE 0 END + ?, promo_day = ? WHERE id = ?`, today(), promo, today(), user.id);
      this.ctx.storage.kv.put(`promoUsed:${month}`, before + promo);
      for (const other of games.filter(g => g.owner === user.id && g.slug !== slug)) await this.pushEntitlement(other);
      // The month's free minutes just ran out: turn the phone off on every free game.
      if (before < pricing.promo.monthlyCap * 60 && before + promo >= pricing.promo.monthlyCap * 60) for (const other of games.filter(g => g.slug !== slug)) if (this.entitlementOf(other).reason === 'free') await this.pushEntitlement(other);
    }
    if (split.member && user) {
      this.sql.exec(`UPDATE users SET phone_seconds = MAX(0, phone_seconds - ?) WHERE id = ?`, split.member, user.id);
      // A member's minutes are shared by all their games: tell the others.
      for (const other of games.filter(g => g.owner === user.id && g.slug !== slug)) await this.pushEntitlement(other);
    }
    return { phoneSeconds: this.entitlementOf(game).phoneSeconds };
  }
  // Gives back the free minutes a hold used, once its phones are paid for.
  returnPromo(game) {
    for (const [day, seconds] of Object.entries(game.hold?.promo ?? {})) {
      this.ctx.storage.kv.put(`promoUsed:${day.slice(0, 7)}`, Math.max(0, this.promoUsed(day.slice(0, 7)) - seconds));
      this.sql.exec(`UPDATE users SET promo_day_seconds = MAX(0, promo_day_seconds - ?) WHERE id = ? AND promo_day = ?`, seconds, this.ownerOf(game), day);
    }
  }
  order(id) { return [...this.sql.exec(`SELECT * FROM orders WHERE id = ?`, id)][0] ?? null; }
  async markPaid(id, { amount, currency, providerId, fee }) {
    const row = this.order(id);
    requireThat(row, 'Order not found.', 404);
    // Phones are opened by a hold and charged by settleHold, never here.
    if (row.kind === 'phones' && HOLD_DONE.includes(row.status)) return { ok: true, already: true, kind: row.kind, slug: row.slug };
    // 'giving': the return page and Stripe's webhook can arrive together; give only once.
    if (row.status === 'paid' || row.status === 'giving') return { ok: true, already: true, kind: row.kind, slug: row.slug };
    if (row.status === 'paid-not-given') return { ok: false, needsAdmin: true, kind: row.kind, slug: row.slug };
    requireThat(Math.abs(Number(amount) - row.amount) < 0.01 && currency === row.currency, 'The paid amount does not match the order.', 409);
    this.sql.exec(`UPDATE orders SET status = 'giving' WHERE id = ?`, id);
    const pricing = this.pricing();
    try {
      if (row.kind === 'member') await this.updateUser(row.user_id, { addPhoneMinutes: pricing.member.minutes, memberDays: pricing.member.days });
      else if (row.kind === 'minutes') await this.addMinutes(row.slug, row.players);
      else if (row.kind === 'phones') throw new Error('Stripe took the whole amount instead of holding it.');
      else await this.grantPass(row.slug, row.players, pricing.passDays, pricing.passes.find(p => p.id === row.pass_id)?.minutes);
    } catch (error) {
      // Money taken but nothing to give (the game was deleted): the admin sorts it out.
      this.sql.exec(`UPDATE orders SET status = 'paid-not-given', paid_at = ?, provider_id = ?, note = ?, fee = ? WHERE id = ?`, Date.now(), providerId ?? null, String(error.message).slice(0, 200), Number.isFinite(fee) ? fee : null, id);
      await this.countPaid(row);
      return { ok: false, needsAdmin: true, kind: row.kind, slug: row.slug };
    }
    this.sql.exec(`UPDATE orders SET status = 'paid', paid_at = ?, provider_id = ?, fee = ? WHERE id = ?`, Date.now(), providerId ?? null, Number.isFinite(fee) ? fee : null, id);
    await this.countPaid(row);
    return { ok: true, kind: row.kind, slug: row.slug };
  }
  // Site statistics: a paid order (any provider) counts for the campaign of the visit it came from.
  async countPaid(row) {
    if (!row.landing || !this.env.STATS) return;
    try {
      const stats = this.env.STATS.get(this.env.STATS.idFromName('stats'));
      await stats.fetch('https://stats/paid', { method: 'POST', body: JSON.stringify({ landing: JSON.parse(row.landing), amount: orderInIls(row, this.finance()).amount }) });
    } catch (error) { console.error('stats', error?.message || error); }
  }
  // ----- money: monthly reports, expenses, refunds -----
  paidOrders(month) {
    const [y, mo] = month.split('-').map(Number), from = Date.UTC(y, mo - 1, 1), to = Date.UTC(y, mo, 1);
    return [...this.sql.exec(`SELECT o.*, u.email FROM orders o LEFT JOIN users u ON u.id = o.user_id WHERE o.status IN ('paid', 'paid-not-given', 'refunded') AND o.paid_at >= ? AND o.paid_at < ? ORDER BY o.paid_at DESC`, from, to)];
  }
  // Cards on hold now, and holds that ran out before they could be charged.
  holds() { return [...this.sql.exec(`SELECT o.id, o.slug, o.players, o.amount, o.currency, o.status, o.created_at, u.email FROM orders o LEFT JOIN users u ON u.id = o.user_id WHERE o.status IN ('held', 'hold-lost') ORDER BY o.created_at DESC LIMIT 50`)]; }
  report(month) {
    const expenses = [...this.sql.exec(`SELECT * FROM expenses WHERE month = ? AND kind = 'expense' AND biz != 'callkav'`, month)];
    const phoneSeconds = [...this.sql.exec(`SELECT seconds FROM phone_usage WHERE month = ?`, month)][0]?.seconds ?? 0;
    return monthReport(month, { orders: this.paidOrders(month), expenses, phoneSeconds }, this.finance());
  }
  money(month) {
    requireThat(/^\d{4}-\d{2}$/.test(month), 'Pick a month.');
    const months = lastMonths(12, Date.parse(`${month}-15T00:00:00Z`)).map(m => this.report(m));
    return { month, holds: this.holds(), settings: this.finance(), months, report: months.at(-1), orders: this.paidOrders(month).map(o => { const f = orderFee(o, this.finance()); return { ...o, feeCounted: f.fee, feeEstimated: f.estimated }; }), expenses: [...this.sql.exec(`SELECT * FROM expenses WHERE month = ? AND kind = 'expense' AND biz != 'callkav' ORDER BY created_at DESC`, month)] };
  }
  // ----- the tax pack: one tax year for the accountant -----
  taxData(year) {
    const from = Date.UTC(year, 0, 1), to = Date.UTC(year + 1, 0, 1);
    const orders = [...this.sql.exec(`SELECT o.*, u.email FROM orders o LEFT JOIN users u ON u.id = o.user_id WHERE o.status IN ('paid', 'paid-not-given', 'refunded') AND o.paid_at >= ? AND o.paid_at < ? ORDER BY o.paid_at`, from, to)];
    const entries = [...this.sql.exec(`SELECT * FROM expenses WHERE (kind != 'payment' AND month >= ? AND month <= ?) OR (kind = 'payment' AND tax_year = ?) ORDER BY COALESCE(day, month), created_at`, `${year}-01`, `${year}-12`, year)];
    const phone = [...this.sql.exec(`SELECT month, seconds FROM phone_usage WHERE month >= ? AND month <= ?`, `${year}-01`, `${year}-12`)];
    return { orders, entries, phone };
  }
  tax(year) {
    requireThat(Number.isInteger(year) && year >= 2020 && year <= 2100, 'Pick a year.');
    const data = this.taxData(year), s = this.finance(), biz = this.business();
    const pack = taxYear(year, data, s, biz);
    return { year, business: biz, settings: s, rate: rateFor(year, s), pack, entries: data.entries, deadlines: deadlines(year, biz), checklist: checklist(year, pack, biz), questions: QUESTIONS, categories: CATEGORIES, businesses: BUSINESSES };
  }
  addEntry(input) {
    let entry;
    try { entry = cleanEntry(input); } catch (error) { requireThat(false, error.message); }
    const id = crypto.randomUUID();
    this.sql.exec(`INSERT INTO expenses (id, month, category, note, amount, currency, created_at, kind, day, biz, tax_year) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`, id, entry.month, entry.category, entry.note, entry.amount, entry.currency, Date.now(), entry.kind, entry.day, entry.biz, entry.tax_year);
    return { id };
  }
  addExpense(input) {
    const amount = Math.round(Number(input.amount) * 100) / 100;
    requireThat(/^\d{4}-\d{2}$/.test(input.month ?? ''), 'Pick a month.');
    requireThat(Number.isFinite(amount) && amount > 0 && amount <= 1e6, 'Enter an amount.');
    const id = crypto.randomUUID();
    this.sql.exec(`INSERT INTO expenses (id, month, category, note, amount, currency, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)`, id, input.month, String(input.category ?? 'Other').trim().slice(0, 40) || 'Other', String(input.note ?? '').trim().slice(0, 200), amount, input.currency === 'USD' ? 'USD' : 'ILS', Date.now());
    return { id };
  }
  // The money goes back in PayPal (done there by the admin); this records it.
  refund(id, amount) {
    const row = this.order(id);
    requireThat(row && ['paid', 'paid-not-given', 'refunded'].includes(row.status), 'Only paid orders can be refunded.', 409);
    const value = amount === undefined || amount === '' ? row.amount : Math.round(Number(amount) * 100) / 100;
    requireThat(Number.isFinite(value) && value > 0 && value <= row.amount, 'The refund is more than was paid.');
    this.sql.exec(`UPDATE orders SET status = 'refunded', refunded = ?, refunded_at = ? WHERE id = ?`, value, Date.now(), id);
    return this.order(id);
  }
  // ----- the dashboard hub (cloud/hubfeed.mjs, HUB.md) -----
  hubFeed(count = 24) {
    const s = this.finance(), months = lastMonths(Math.min(Math.max(Math.trunc(count) || 24, 1), 60));
    // Each account's first payment ever (orders refunded in full don't count), for new_customers.
    const firstPaid = new Map([...this.sql.exec(`SELECT user_id, MIN(paid_at) AS at FROM orders WHERE user_id IS NOT NULL AND paid_at IS NOT NULL AND status IN ('paid', 'paid-not-given', 'refunded') AND NOT (status = 'refunded' AND refunded >= amount) GROUP BY user_id`)].map(r => [r.user_id, monthOf(r.at)]));
    const rows = months.map(month => {
      const [y, mo] = month.split('-').map(Number), from = Date.UTC(y, mo - 1, 1), to = Date.UTC(y, mo, 1);
      const orders = this.paidOrders(month).map(o => orderInIls(o, s)).map(o => ({ ...o, feeCounted: orderFee(o, s).fee }));
      const activity = [...this.sql.exec(`SELECT COUNT(*) AS games, COALESCE(SUM(lobbies), 0) AS lobbies FROM activity WHERE month = ?`, month)][0] ?? {};
      const signups = ([...this.sql.exec(`SELECT COUNT(*) AS n FROM users WHERE created_at >= ? AND created_at < ?`, from, to)][0]?.n ?? 0) + (this.ctx.storage.kv.get(`deletedSignups:${month}`) ?? 0);
      return feedMonth(this.report(month), { orders, activity, signups, customers: customerCounts(orders, firstPaid, month) });
    }).filter((r, i, all) => r.gross || r.sessions || r.signups || all.slice(0, i).some(x => x.gross || x.sessions || x.signups));
    const since = Date.UTC(new Date().getUTCFullYear() - 1, 0, 1);
    const pending = [...this.sql.exec(`SELECT id, slug, author, data, created_at FROM submissions WHERE status = 'pending' AND created_at >= ? ORDER BY created_at DESC LIMIT 200`, since)];
    const notes = [...this.sql.exec(`SELECT id, kind, text, name, created_at FROM feedback WHERE created_at >= ? ORDER BY created_at DESC LIMIT 300`, since)].map(r => ({ ...r, source: 'feedback' }));
    const submissions = [...notes, ...pending].map(feedSubmission).sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));
    return hubFeed({ months: rows, submissions });
  }
  // One page of the private customer list (cloud/customers.mjs), in id order, so a page never shifts when accounts
  // come and go. Admin accounts and
  // the owner's own (not_customer) are left out. Only the columns the list needs are read.
  customerPage({ limit, after }) {
    const users = [...this.sql.exec(`SELECT id, email, email_confirmed_at, name, created_at, member_until FROM users WHERE is_admin = 0 AND not_customer = 0 AND id > ? ORDER BY id LIMIT ?`, after, limit + 1)];
    const more = users.length > limit;
    if (more) users.pop();
    const orders = new Map(users.map(u => [u.id, []])), games = new Map(users.map(u => [u.id, []])), s = this.finance();
    if (users.length) {
      for (const o of this.sql.exec(`SELECT user_id, kind, players, amount, currency, paid_at, refunded, refunded_at FROM orders WHERE status IN ('paid', 'paid-not-given', 'refunded') AND user_id >= ? AND user_id <= ?`, users[0].id, users.at(-1).id)) orders.get(o.user_id)?.push(o);
      for (const g of this.games()) games.get(g.owner)?.push(g);
    }
    return { currency: 'ILS', customers: users.map(u => customerRecord(u, { orders: orders.get(u.id), games: games.get(u.id), s })), next: more ? users.at(-1).id : null };
  }
  addFeedback(input, ip) {
    requireThat(this.limit(`feedback:${ip}`, 10, 3600000), 'Too many messages from here in one hour. Please try again later.', 429);
    const f = cleanFeedback(input);
    requireThat(f.text.length >= 3, 'Write a few words first.');
    const id = crypto.randomUUID();
    this.sql.exec(`INSERT INTO feedback (id, kind, text, name, created_at) VALUES (?, ?, ?, ?, ?)`, id, f.kind, f.text, f.name, Date.now());
    return { id };
  }
  listOrders() { return [...this.sql.exec(`SELECT o.*, u.email FROM orders o LEFT JOIN users u ON u.id = o.user_id ORDER BY o.created_at DESC LIMIT 300`)]; }

  // Pictures from before each one was saved with its game: give each to the one game that uses it. A picture
  // that several games name stays without a game, so deleting one of them cannot take it from the others.
  async assignOldPictures() {
    if (this.ctx.storage.kv.get('pictures-v1')) return;
    const users = new Map(), add = (name, slug) => users.set(name, (users.get(name) ?? new Set()).add(slug));
    for (const { slug } of this.games()) {
      const response = await this.room(slug).fetch('https://room/internal/pictures');
      // Without every game's list a shared picture could look like one game's own.
      if (!response.ok && response.status !== 404) throw new AppError('A game did not answer. Please try again.', 502);
      if (response.ok) for (const name of (await response.json()).pictures) add(name, slug);
    }
    for (const row of this.sql.exec(`SELECT slug, data FROM submissions`)) {
      const { image } = JSON.parse(row.data);
      if (image) add(image.replace(/^\/uploads\//, ''), row.slug);
    }
    for (const [name, slugs] of users) if (slugs.size === 1) this.sql.exec(`UPDATE images SET slug = ? WHERE name = ? AND slug IS NULL`, [...slugs][0], name);
    this.ctx.storage.kv.put('pictures-v1', true);
  }
  async deleteGame(slug) {
    requireThat(this.game(slug), 'This game does not exist.', 404);
    requireThat(slug !== DEFAULT_GAME.slug, 'The first game cannot be deleted here.', 409);
    // Phones that joined are paid for before the count goes with the game.
    if (this.game(slug).hold) { await this.settleHold(slug); return this.deleteGame(slug); }
    await this.assignOldPictures();
    const response = await this.room(slug).fetch('https://room/internal/destroy', { method: 'POST' });
    requireThat(response.ok, 'The game could not be deleted. Please try again.', 502);
    // Read only now: other games may have been made or paid for while the room was being emptied.
    const games = this.games(), code = games.find(g => g.slug === slug)?.code;
    if (code) this.ctx.storage.kv.delete(`code:${code}`);
    this.sql.exec(`DELETE FROM submissions WHERE slug = ?`, slug);
    // Every picture uploaded for this game, also ones no longer in it, and no other game's.
    this.sql.exec(`DELETE FROM images WHERE slug = ?`, slug);
    this.saveGames(games.filter(g => g.slug !== slug));
    return { ok: true };
  }
  // Every hour while there is something to do: guest games nobody has used for a day, old email codes, and cards whose game is over.
  async alarm() {
    const now = Date.now();
    for (const game of this.games().filter(g => g.owner === 'guest' && g.guestUntil < now)) await this.deleteGame(game.slug).catch(() => {});
    for (const [key, entry] of this.ctx.storage.kv.list({ prefix: 'code:' })) if (now - entry.at > CODE_HOURS * 3600000) this.ctx.storage.kv.delete(key);
    this.sql.exec(`DELETE FROM email_checks WHERE created_at < ?`, now - EMAIL_KEEP_MS);
    await this.settleDueHolds(now);
    await this.scheduleAlarm();
  }

  // The whole site in one file (games, accounts, orders, sent questions, pictures and
  // every game's own data), to move it to another server: see host/restore.mjs.
  // One JSON record per line, streamed, so a big site never has to fit in memory.
  // The last line is an "end" record: a file without it is cut short. If any game
  // cannot be read, the download fails instead of quietly leaving that game out.
  backupStream() {
    const hub = this;
    async function* records() {
      yield { format: 'partyquiz-site-backup', version: 2, createdAt: Date.now() };
      for (const [key, value] of hub.ctx.storage.kv.list()) yield { type: 'kv', key, value };
      const counts = {};
      for (const table of ['submissions', 'users', 'orders', 'expenses', 'phone_usage']) {
        const ids = [...hub.sql.exec(`SELECT rowid AS r FROM ${table} ORDER BY rowid`)].map(x => x.r);
        for (const r of ids) {
          const row = [...hub.sql.exec(`SELECT * FROM ${table} WHERE rowid = ?`, r)][0];
          if (row) { yield { type: 'row', table, row }; counts[table] = (counts[table] ?? 0) + 1; }
        }
      }
      const parts = [...hub.sql.exec(`SELECT name, idx FROM images ORDER BY name, idx`)].map(x => [x.name, x.idx]);
      for (const [name, idx] of parts) {
        const row = [...hub.sql.exec(`SELECT * FROM images WHERE name = ? AND idx = ?`, name, idx)][0];
        if (!row) continue;
        yield { type: 'row', table: 'images', row: { ...row, data: Buffer.from(new Uint8Array(row.data)).toString('base64') } };
        counts.images = (counts.images ?? 0) + 1;
      }
      const slugs = hub.games().map(g => g.slug);
      for (const slug of slugs) {
        const response = await hub.room(slug).fetch('https://room/internal/backup');
        if (!response.ok) throw new Error(`Game ${slug} could not be read (${response.status}), so the backup was stopped.`);
        yield { type: 'room', slug, kv: (await response.json()).kv };
      }
      yield { type: 'end', rows: counts, rooms: slugs };
    }
    const it = records(), enc = new TextEncoder();
    return new ReadableStream({
      async pull(controller) {
        try {
          const { value, done } = await it.next();
          if (done) controller.close(); else controller.enqueue(enc.encode(JSON.stringify(value) + '\n'));
        } catch (error) { console.error('backup', error?.message || error); controller.error(error); }
      },
      cancel() { void it.return(); }
    });
  }

  putImage(name, type, bytes, slug) {
    requireThat(this.game(slug), 'This game does not exist.', 404);
    requireThat(/^[a-f0-9-]+\.(png|jpg|webp|gif)$/.test(name) && bytes.length > 0 && bytes.length <= MAX_IMAGE_BYTES, 'Invalid image.');
    for (let i = 0, idx = 0; i < bytes.length; i += CHUNK, idx++) {
      this.sql.exec(`INSERT OR REPLACE INTO images (name, idx, type, data, slug) VALUES (?, ?, ?, ?, ?)`, name, idx, type, bytes.subarray(i, i + CHUNK), slug);
    }
  }
  getImage(name) {
    const rows = [...this.sql.exec(`SELECT type, data FROM images WHERE name = ? ORDER BY idx`, name)];
    if (!rows.length) return null;
    const parts = rows.map(r => new Uint8Array(r.data)), size = parts.reduce((n, p) => n + p.length, 0), out = new Uint8Array(size);
    let offset = 0; for (const p of parts) { out.set(p, offset); offset += p.length; }
    return { type: rows[0].type, bytes: out };
  }

  async fetch(request) {
    const url = new URL(request.url), path = url.pathname, method = request.method;
    try {
      if (path === '/secret') return json(200, { secret: this.secret() });
      if (path === '/login' && method === 'POST') return json(200, await this.adminLogin(await request.json()));
      if (path === '/ensure-default' && method === 'POST') { await this.ensureDefault((await request.json()).origin); return json(200, { ok: true }); }
      const who = JSON.parse(request.headers.get('x-kk-who') || '{}');
      let m;
      if ((m = /^\/codes\/(\d{4,8})$/.exec(path)) && method === 'GET') {
        const ip = url.searchParams.get('ip');
        if (ip) requireThat(this.limit(`code:${ip}`, 30, 600000), 'Too many tries. Wait a few minutes.', 429);
        const found = this.findCode(m[1]);
        requireThat(found, 'No game has this code.', 404);
        return json(200, found);
      }
      if ((m = /^\/games\/([a-z0-9-]+)\/lobby$/.exec(path)) && method === 'POST') return json(200, this.newCode(m[1]));
      if ((m = /^\/games\/([a-z0-9-]+)\/access$/.exec(path)) && method === 'GET') {
        const game = this.game(m[1]);
        requireThat(game, 'This game does not exist.', 404);
        return json(200, { host: this.canHost(game, who), title: game.title, titleHe: game.titleHe, owner: this.ownerOf(game) });
      }
      if ((m = /^\/games\/([a-z0-9-]+)\/delete$/.exec(path)) && method === 'POST') {
        requireThat(this.canHost(this.game(m[1]), who), 'Only the owner can delete this game.', 403);
        return json(200, await this.deleteGame(m[1]));
      }
      if ((m = /^\/games\/([a-z0-9-]+)\/finish-phones$/.exec(path)) && method === 'POST') {
        requireThat(this.canHost(this.game(m[1]), who), 'Only the owner can do this.', 403);
        return json(200, await this.settleHold(m[1]));
      }
      if ((m = /^\/games\/([a-z0-9-]+)\/pass$/.exec(path)) && method === 'POST') {
        requireThat(who.admin, 'Admin only.', 403);
        const input = await request.json();
        return json(200, await this.grantPass(m[1], Number(input.players), Number(input.days), input.minutes === undefined || input.minutes === '' ? undefined : Number(input.minutes)));
      }
      if ((m = /^\/games\/([a-z0-9-]+)\/minutes$/.exec(path)) && method === 'POST') {
        requireThat(who.admin, 'Admin only.', 403);
        return json(200, await this.addMinutes(m[1], Number((await request.json()).minutes)));
      }
      // Internal only: the Worker never forwards this path.
      if ((m = /^\/games\/([a-z0-9-]+)\/phone-usage$/.exec(path)) && method === 'POST') return json(200, await this.phoneUsage(m[1], Number((await request.json()).seconds)));
      if (path === '/upload-ok' && method === 'POST') {
        // Pictures and quiz files from hosts: guests get a smaller allowance.
        const { ip } = await request.json();
        requireThat(this.limit(`upload:${ip}`, who.uid || who.admin ? 200 : 40, 3600000), 'Too many pictures from here in one hour. Please try again later.', 429);
        return json(200, { ok: true });
      }
      if (path === '/users/signup' && method === 'POST') return json(201, await this.signup(await request.json()));
      if (path === '/users/signup/verify' && method === 'POST') { const { check, code } = await request.json(); return json(201, { user: this.finishEmailCheck(check, 'signup', code) }); }
      if (path === '/email/resend' && method === 'POST') { const { check, ip } = await request.json(); return json(200, await this.resendEmailCode(check, ip)); }
      if (path === '/email/start' && method === 'POST') return json(200, await this.confirmEmailStart(who.uid, await request.json()));
      if (path === '/email/confirm' && method === 'POST') { const { check, code } = await request.json(); this.finishEmailCheck(check, 'confirm', code, who.uid); return json(200, { ok: true }); }
      if (path === '/users/signin' && method === 'POST') return json(200, await this.signin(await request.json()));
      if (path === '/users/verify' && method === 'POST') { const { check, code } = await request.json(); return json(200, { user: this.user(this.finishCheck(check, 'signin', code).user_id) }); }
      if (path === '/two-step' && method === 'GET') return json(200, this.twoStepStatus(who.uid));
      if (path === '/two-step/start' && method === 'POST') return json(200, await this.twoStepStart(who.uid, await request.json()));
      if (path === '/two-step/confirm' && method === 'POST') return json(200, this.twoStepConfirm(who.uid, await request.json()));
      if (path === '/two-step/off' && method === 'POST') { await this.confirmPassword(who.uid, (await request.json()).password); this.clearTwoStep(who.uid); return json(200, this.twoStepStatus(who.uid)); }
      // Internal only (the phone line): the Worker never forwards this path.
      if (path === '/call-code' && method === 'POST') return json(200, { code: this.codeForCall((await request.json()).phone) });
      if (path === '/admin-version' && method === 'GET') return json(200, { version: this.adminVersion() });
      if (path === '/admin-two-step') { requireThat(who.admin, 'Admin only.', 403); return json(200, method === 'POST' ? await this.adminTwoStepChange(await request.json()) : this.adminTwoStepStatus()); }
      if ((m = /^\/users\/(u[a-f0-9]{20})$/.exec(path)) && method === 'GET') { const user = this.user(m[1]); requireThat(user, 'Account not found.', 404); return json(200, { user }); }
      if (path === '/users' && method === 'GET') { requireThat(who.admin, 'Admin only.', 403); return json(200, { users: this.listUsers() }); }
      if ((m = /^\/users\/(u[a-f0-9]{20})$/.exec(path)) && method === 'POST') { requireThat(who.admin, 'Admin only.', 403); return json(200, { user: await this.updateUser(m[1], await request.json()) }); }
      if ((m = /^\/users\/(u[a-f0-9]{20})\/delete$/.exec(path)) && method === 'POST') { requireThat(who.admin, 'Admin only.', 403); return json(200, await this.deleteAccount(m[1])); }
      // The signed-in person deletes their own account, with their password.
      if (path === '/account/delete' && method === 'POST') {
        await this.confirmPassword(who.uid, (await request.json()).password);
        return json(200, await this.deleteAccount(who.uid));
      }
      if (path === '/backup' && method === 'GET') { requireThat(who.admin, 'Admin only.', 403); return new Response(this.backupStream(), { headers: { 'Content-Type': 'application/x-ndjson; charset=utf-8' } }); }
      if (path === '/pricing' && method === 'GET') return json(200, { pricing: this.pricing(), ...(who.admin ? { promoUsedMinutes: Math.round(this.promoUsed() / 60) } : {}) });
      if (path === '/pricing' && method === 'PUT') {
        requireThat(who.admin, 'Admin only.', 403);
        // A page opened before the other currencies existed sends none: keep the saved ones.
        this.ctx.storage.kv.put('pricing', cleanPricing({ phone: this.pricing().phone, prices: this.pricing().prices, ...(await request.json()) }));
        for (const game of this.games()) await this.pushEntitlement(game);
        return json(200, { pricing: this.pricing() });
      }
      // Internal only: the Worker calls this after reading the hold from Stripe.
      if ((m = /^\/orders\/([a-f0-9-]{36})\/held$/.exec(path)) && method === 'POST') return json(200, await this.markHeld(m[1], await request.json()));
      if (path === '/orders' && method === 'POST') return json(201, this.createOrder({ ...(await request.json()), uid: who.uid }));
      if (path === '/money' && method === 'GET') { requireThat(who.admin, 'Admin only.', 403); return json(200, this.money(url.searchParams.get('month') || monthOf(Date.now()))); }
      if (path === '/money/csv' && method === 'GET') {
        requireThat(who.admin, 'Admin only.', 403);
        const month = url.searchParams.get('month') || monthOf(Date.now());
        requireThat(/^\d{4}-\d{2}$/.test(month), 'Pick a month.');
        return new Response(ordersCsv(this.paidOrders(month), this.finance()), { headers: { 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': `attachment; filename="kavpop-payments-${month}.csv"` } });
      }
      // Internal only (the monthly email): the Worker never forwards this path.
      if (path === '/money/report' && method === 'GET') return json(200, { report: this.report(url.searchParams.get('month')), settings: this.finance() });
      if (path === '/money/settings' && method === 'PUT') { requireThat(who.admin, 'Admin only.', 403); this.ctx.storage.kv.put('finance', cleanFinance(await request.json())); return json(200, { settings: this.finance() }); }
      if (path === '/money/expenses' && method === 'POST') { requireThat(who.admin, 'Admin only.', 403); return json(201, this.addExpense(await request.json())); }
      if (path === '/money/tax' && method === 'GET') { requireThat(who.admin, 'Admin only.', 403); return json(200, this.tax(Number(url.searchParams.get('year')))); }
      if ((path === '/money/tax.csv' || path === '/money/tax.pdf') && method === 'GET') {
        requireThat(who.admin, 'Admin only.', 403);
        const t = this.tax(Number(url.searchParams.get('year'))), name = `${(t.business.legalName || 'business').replace(/[^A-Za-z0-9]+/g, '-')}-tax-pack-${t.year}`;
        if (path.endsWith('.csv')) return new Response(taxCsv(t.pack, t.business, this.taxData(t.year), t.settings), { headers: { 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': `attachment; filename="${name}.csv"` } });
        return new Response(taxPdf(t.pack, t.business), { headers: { 'Content-Type': 'application/pdf', 'Content-Disposition': `attachment; filename="${name}.pdf"` } });
      }
      if (path === '/money/business' && method === 'PUT') { requireThat(who.admin, 'Admin only.', 403); this.ctx.storage.kv.put('business', cleanBusiness(await request.json())); return json(200, { business: this.business() }); }
      if (path === '/money/year-rate' && method === 'PUT') {
        requireThat(who.admin, 'Admin only.', 403);
        const { year, rate } = await request.json(), s = this.finance();
        requireThat(/^20\d\d$/.test(String(year)), 'Pick a year.');
        const yearRates = { ...s.yearRates }; if (Number(rate) > 0) yearRates[year] = Number(rate); else delete yearRates[year];
        this.ctx.storage.kv.put('finance', cleanFinance({ ...s, yearRates })); return json(200, { settings: this.finance() });
      }
      if (path === '/money/entries' && method === 'POST') { requireThat(who.admin, 'Admin only.', 403); return json(201, this.addEntry(await request.json())); }
      if ((m = /^\/money\/expenses\/([a-f0-9-]{36})\/delete$/.exec(path)) && method === 'POST') { requireThat(who.admin, 'Admin only.', 403); this.sql.exec(`DELETE FROM expenses WHERE id = ?`, m[1]); return json(200, { ok: true }); }
      if ((m = /^\/orders\/([a-f0-9-]{36})\/refund$/.exec(path)) && method === 'POST') { requireThat(who.admin, 'Admin only.', 403); return json(200, { order: this.refund(m[1], (await request.json()).amount) }); }
      if (path === '/orders' && method === 'GET') { requireThat(who.admin, 'Admin only.', 403); return json(200, { orders: this.listOrders() }); }
      if ((m = /^\/orders\/([a-f0-9-]{36})$/.exec(path)) && method === 'GET') { const o = this.order(m[1]); requireThat(o, 'Order not found.', 404); return json(200, { order: o }); }
      if ((m = /^\/orders\/([a-f0-9-]{36})\/provider$/.exec(path)) && method === 'POST') { const { providerId, provider } = await request.json(); this.sql.exec(`UPDATE orders SET provider_id = ?, provider = ?, status = 'sent' WHERE id = ? AND status = 'new'`, providerId, /^[a-z0-9_-]{1,32}$/.test(provider ?? '') ? provider : 'paypal', m[1]); return json(200, { ok: true }); }
      // Internal only: the Worker answers /api/hub/v1 with this after checking the hub token.
      if (path === '/hub-feed' && method === 'GET') return json(200, this.hubFeed(Number(url.searchParams.get('months') || 24)));
      // Internal only: the Worker answers /api/hub/v1/customers with this, sealed, after checking the signature.
      if (path === '/hub-customers' && method === 'GET') {
        const page = pageOf(url.searchParams);
        requireThat(page, 'Bad limit or after.');
        return json(200, this.customerPage(page));
      }
      // Internal only: the Worker passes the sender's address for the hourly limit.
      if (path === '/feedback' && method === 'POST') { const { input, ip } = await request.json(); return json(201, this.addFeedback(input, ip)); }
      if ((m = /^\/orders\/([a-f0-9-]{36})\/paid$/.exec(path)) && method === 'POST') return json(200, await this.markPaid(m[1], await request.json()));
      if (path === '/games' && method === 'GET') {
        // gav asked (8 Dec 2026) to remove the 5 sample questions from the Rosenthal game: done once.
        if (!this.ctx.storage.kv.get('rosenthal-samples-removed') && this.games().some(g => g.slug === 'rosenthal')) {
          const response = await this.room('rosenthal').fetch('https://room/internal/remove-samples', { method: 'POST' });
          if (response.ok) this.ctx.storage.kv.put('rosenthal-samples-removed', true);
        }
        return json(200, { games: await this.listGames(who) });
      }
      if (path === '/games' && method === 'POST') {
        const input = await request.json();
        // Signed-in people own what they make; the site password makes admin games; guests get a day.
        const owner = who.admin && !who.uid ? 'admin' : who.uid ? who.uid : 'guest';
        if (owner === 'guest') requireThat(this.limit(`guest:${input.ip}`, 10, 3600000), 'Too many guest games from here. Try again later.', 429);
        return json(201, await this.createGame({ slug: owner === 'admin' ? input.slug : undefined, title: input.title, titleHe: input.titleHe, origin: input.origin, theme: input.theme ?? 'auto', owner, languages: input.languages }));
      }
      let match;
      if ((match = /^\/games\/([a-z0-9-]+)$/.exec(path)) && method === 'GET') {
        const game = this.games().find(g => g.slug === match[1]);
        requireThat(game, 'This game does not exist.', 404);
        // The question form shows a box for each of the game's languages.
        const summary = await this.room(game.slug).fetch('https://room/internal/summary').then(r => r.ok ? r.json() : {}).catch(() => ({}));
        return json(200, { game: { slug: game.slug, title: game.title, titleHe: game.titleHe, languages: Array.isArray(summary.languages) ? summary.languages : ['he', 'en'] } });
      }
      if ((match = /^\/games\/([a-z0-9-]+)\/remove-samples$/.exec(path)) && method === 'POST') {
        requireThat(this.canHost(this.game(match[1]), who), 'Only the owner can change this game.', 403);
        return this.room(match[1]).fetch('https://room/internal/remove-samples', { method: 'POST' });
      }
      if ((match = /^\/games\/([a-z0-9-]+)$/.exec(path)) && method === 'PATCH') {
        const input = await request.json(), games = this.games(), game = games.find(g => g.slug === match[1]);
        requireThat(game, 'This game does not exist.', 404);
        requireThat(this.canHost(game, who), 'Only the owner can change this game.', 403);
        if (input.theme !== undefined) { requireThat(['auto', 'hanukkah', 'animals'].includes(input.theme), 'Unknown character theme.'); game.theme = input.theme; }
        const title = String(input.title ?? game.title).trim().slice(0, 120), titleHe = String(input.titleHe ?? game.titleHe).trim().slice(0, 120);
        requireThat(title || titleHe, 'Give the game a name in Hebrew or English.');
        Object.assign(game, { title, titleHe });
        this.ctx.storage.kv.put('games', games);
        await this.room(game.slug).fetch('https://room/internal/update', { method: 'POST', body: JSON.stringify({ title, titleHe }) });
        await this.pushEntitlement(game);
        const { hold, ...info } = game; // the card hold stays on the server
        return json(200, { game: info });
      }
      if ((match = /^\/submit-image-ok\/([a-z0-9-]+)$/.exec(path)) && method === 'POST') {
        const { ip } = await request.json();
        requireThat(this.games().some(g => g.slug === match[1]), 'This game does not exist.', 404);
        requireThat(this.limit(`image:${ip}`, 60, 3600000), 'Too many pictures from here in one hour. Please try again later.', 429);
        return json(200, { ok: true });
      }
      if ((match = /^\/submit\/([a-z0-9-]+)$/.exec(path)) && method === 'POST') {
        const { input, ip } = await request.json();
        return json(201, await this.submit(match[1], input, ip));
      }
      if (path === '/submissions' && method === 'GET') await this.linkOldApprovals().catch(() => {});
      if (path === '/submissions' && method === 'GET') return json(200, { submissions: this.submissions(url.searchParams.get('slug'), url.searchParams.get('status'), who) });
      if ((match = /^\/submissions\/([a-f0-9-]+)\/(approve|reject|delete|save|update|unapprove)$/.exec(path)) && method === 'POST') {
        return json(200, await this.decide(match[1], match[2], await request.json().catch(() => ({})), who));
      }
      if ((match = /^\/images\/([a-f0-9-]+\.(?:png|jpg|webp|gif))$/.exec(path))) {
        if (method === 'PUT') { this.putImage(match[1], request.headers.get('content-type') || 'application/octet-stream', new Uint8Array(await request.arrayBuffer()), url.searchParams.get('game')); return json(201, { ok: true }); }
        const image = this.getImage(match[1]);
        requireThat(image, 'Image not found.', 404);
        return new Response(image.bytes, { headers: { 'Content-Type': image.type, 'Cache-Control': 'public, max-age=31536000, immutable' } });
      }
      throw new AppError('Route not found.', 404);
    } catch (error) { return errorResponse(error); }
  }
}
