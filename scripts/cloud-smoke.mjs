// End-to-end check of the online version against `wrangler dev` (see CLOUD.md):
//   BASE=http://localhost:8787 MAINT_KEY=<from .dev.vars> TELNYX_TEST_KEY_FILE=<ed25519 private key PEM matching TELNYX_PUBLIC_KEY> DEV_LOG=<file with the output of wrangler dev> node scripts/cloud-smoke.mjs
// wrangler dev does not send email: it prints each message, and DEV_LOG is where the sign-up codes are read from.
import { readFileSync } from 'node:fs';
const RUN = Date.now();
import { createPrivateKey, sign } from 'node:crypto';
const B = process.env.BASE || 'http://localhost:8787';
const priv = createPrivateKey(readFileSync(process.env.TELNYX_TEST_KEY_FILE));
let failures = 0;
const ok = (cond, msg, extra) => { console.log(`${cond ? 'ok  ' : 'FAIL'} ${msg}`, cond ? '' : JSON.stringify(extra ?? '')); if (!cond) failures++; };
function client() {
  const jar = new Map();
  return async (path, body, method, headers = {}) => {
    const h = { ...headers, cookie: [...jar].map(([k, v]) => `${k}=${v}`).join('; ') };
    if (body !== undefined && !(body instanceof Uint8Array)) h['content-type'] = 'application/json';
    const r = await fetch(B + path, { method: method ?? (body === undefined ? 'GET' : 'POST'), headers: h, body: body === undefined ? undefined : body instanceof Uint8Array ? body : JSON.stringify(body), redirect: 'manual' });
    for (const c of r.headers.getSetCookie()) { const [kv] = c.split(';'); const [k, v] = kv.split('='); if (v) jar.set(k, v); else jar.delete(k); }
    const text = r.headers.get('content-type')?.includes('json') ? await r.json() : r.headers.get('content-type')?.includes('zip') ? new Uint8Array(await r.arrayBuffer()) : await r.text();
    return { status: r.status, body: text, location: r.headers.get('location') };
  };
}
async function telnyx(event_type, payload, id = crypto.randomUUID()) {
  const body = JSON.stringify({ data: { id, event_type, occurred_at: new Date().toISOString(), payload } });
  const ts = String(Math.floor(Date.now() / 1000));
  const sig = sign(null, Buffer.from(`${ts}|${body}`), priv).toString('base64');
  const r = await fetch(`${B}/api/telnyx`, { method: 'POST', headers: { 'content-type': 'application/json', 'telnyx-timestamp': ts, 'telnyx-signature-ed25519': sig }, body });
  return { status: r.status, body: await r.json().catch(() => null) };
}

// Signs up and types the emailed code, if one was asked for.
async function signUp(who, email, password, name) {
  const r = await who('/api/account/signup', { email, password, name });
  if (r.body?.step !== 'email') return r;
  let code;
  for (let i = 0; i < 20 && !code; i++) {
    await new Promise(done => setTimeout(done, 250));
    code = readFileSync(process.env.DEV_LOG, 'utf8').split(`To: ${email}\n`)[1]?.match(/Subject: (\d{6}) /)?.[1];
  }
  return who('/api/account/signup/verify', { check: r.body.check, code });
}

const admin = client(), alice = client(), bob = client(), guest = client(), player = client();
const A = { 'x-maint-key': process.env.MAINT_KEY };
let r = await admin('/api/games', undefined, 'GET', A);
ok(r.body.games?.some(g => g.slug === 'rosenthal' && g.owner === 'admin' && g.players === 1000 && g.phone), 'admin sees rosenthal with 1000 players and phone', r.body);

r = await signUp(alice, `alice${RUN}@example.com`, 'secret12', 'Alice');
ok(r.status === 200, 'alice signs up', r.body);
r = await alice('/api/account/signup', { email: `alice${RUN}@example.com`, password: 'secret12' });
ok(r.status === 409, 'duplicate email refused');
r = await bob('/api/account/signin', { email: `alice${RUN}@example.com`, password: 'wrong' });
ok(r.status === 403, 'wrong password refused');
await signUp(bob, `bob${RUN}@example.com`, 'secret34');
r = await alice('/api/me');
ok(r.body.user?.email === `alice${RUN}@example.com` && !r.body.admin, '/api/me shows alice', r.body);

r = await alice('/api/games', { title: 'Alice party', titleHe: 'מסיבה', theme: 'animals' });
ok(r.status === 201 && r.body.slug, 'alice makes a game', r.body);
const slug = r.body.slug;
r = await alice('/api/games');
ok(r.body.games.length === 1 && r.body.games[0].players === 20 && !r.body.games[0].phone, 'alice sees only her game, free limits', r.body);
r = await bob('/api/games');
ok(r.body.games.length === 0, 'bob sees none of alice games');
r = await bob(`/g/${slug}/`);
ok(r.status === 302 && r.location.startsWith('/login'), 'bob cannot open alice host page', r);
r = await bob(`/g/${slug}/api/state?view=host`);
ok(r.status === 401, 'bob cannot read host state', r.status);
r = await alice(`/g/${slug}/`);
ok(r.status === 200, 'alice opens her host page', r.status);

r = await alice(`/g/${slug}/api/game`, { action: 'lobby' });
ok(r.status === 200, 'alice opens a lobby', r.body);
r = await alice(`/g/${slug}/api/state?view=host`);
const code = r.body.cloud?.code;
ok(/^\d{6}$/.test(code ?? '') && r.body.animalChoices?.theme === 'animals' && r.body.animalChoices?.count === 20, 'lobby has 6-digit code, animals theme, 20 characters', r.body.cloud);
r = await player(`/api/code/${code}`);
ok(r.body.slug === slug, 'code finds the game', r.body);
r = await player(`/j/${code}`);
ok(r.status === 302 && r.location === `/g/${slug}/join`, '/j/<code> redirects to join', r);
r = await player(`/g/${slug}/api/web/join`, { name: 'Dana' });
ok(r.status === 201 && r.body.token, 'player joins on the web', r.body);

// Phone call to a free game: told it is web only.
const call1 = `v3:${crypto.randomUUID()}`;
r = await telnyx('call.initiated', { call_control_id: call1, direction: 'incoming', from: '+972501234567', to: '+972555077780', connection_id: 'c1' });
ok(r.status === 200 && r.body?.answered, 'phone line answers a call', r);
await telnyx('call.answered', { call_control_id: call1 });
r = await telnyx('call.gather.ended', { call_control_id: call1, digits: code, client_state: btoa('route') });
ok(r.status === 200 && !r.body?.routed, 'free game: caller is not routed', r);

// Admin gives alice a 100-player pass: phone works.
r = await admin(`/api/admin/games/${slug}/pass`, { players: 100, days: 3 }, 'POST', A);
ok(r.status === 200 && r.body.players === 100 && r.body.phone, 'admin grants a 100 player pass', r.body);
const call2 = `v3:${crypto.randomUUID()}`;
await telnyx('call.initiated', { call_control_id: call2, direction: 'incoming', from: '+972501234568', to: '+972555077780', connection_id: 'c1' });
await telnyx('call.answered', { call_control_id: call2 });
r = await telnyx('call.gather.ended', { call_control_id: call2, digits: '999999', client_state: btoa('route') });
ok(r.status === 200 && !r.body?.routed, 'wrong code: not routed', r);
r = await telnyx('call.gather.ended', { call_control_id: call2, digits: code, client_state: btoa('route') });
ok(r.status === 200 && r.body?.routed, 'right code: caller routed to the game', r);
r = await alice(`/g/${slug}/api/state?view=host`);
ok(r.body.game.players.length === 2 && r.body.cloud.phone && r.body.animalChoices.count === 100, 'caller joined the game; lobby now 100 characters with phone', { players: r.body.game.players.length, cloud: r.body.cloud, count: r.body.animalChoices.count });
const caller = r.body.game.players.find(p => p.name.startsWith('Caller'));
// Choose character 57 by keypad (3 digits now possible)
for (const d of ['5', '7', '#']) await telnyx('call.dtmf.received', { call_control_id: call2, digit: d });
r = await alice(`/g/${slug}/api/state?view=host`);
ok(r.body.game.players.find(p => p.id === caller.id)?.avatar === 56, 'caller picks character 57 by phone', r.body.game.players);
r = await telnyx('call.hangup', { call_control_id: call2 });
ok(r.status === 200, 'hangup forwarded');
// Phone minutes: the call is charged in whole minutes against the pass.
await new Promise(res => setTimeout(res, 300));
r = await alice('/api/games');
ok(r.body.games[0]?.phoneMinutes === 1999 && r.body.games[0].phoneMinutesUsed === 1, 'one minute taken off the pass (2000 -> 1999)', r.body.games[0]);
// A pass with no minutes left: callers are turned away, extra minutes let them in.
await admin(`/api/admin/games/${slug}/pass`, { players: 100, days: 0 }, 'POST', A);
r = await admin(`/api/admin/games/${slug}/pass`, { players: 100, days: 3, minutes: 0 }, 'POST', A);
ok(r.status === 200 && r.body.phoneSeconds === 0, 'pass with 0 minutes', r.body);
const call3 = `v3:${crypto.randomUUID()}`;
await telnyx('call.initiated', { call_control_id: call3, direction: 'incoming', from: '+972501234569', to: '+972555077780', connection_id: 'c1' });
await telnyx('call.answered', { call_control_id: call3 });
r = await telnyx('call.gather.ended', { call_control_id: call3, digits: code, client_state: btoa('route') });
r = await alice(`/g/${slug}/api/state?view=host`);
ok(r.body.game.players.length === 2 && r.body.cloud.phoneMinutesLeft === 0, 'no minutes: caller not let in', { n: r.body.game.players.length, cloud: r.body.cloud });
r = await admin(`/api/admin/games/${slug}/minutes`, { minutes: 1000 }, 'POST', A);
ok(r.status === 200 && r.body.phoneSeconds === 60000, 'admin adds 1000 extra minutes', r.body);
const call4 = `v3:${crypto.randomUUID()}`;
await telnyx('call.initiated', { call_control_id: call4, direction: 'incoming', from: '+972501234570', to: '+972555077780', connection_id: 'c1' });
await telnyx('call.answered', { call_control_id: call4 });
r = await telnyx('call.gather.ended', { call_control_id: call4, digits: code, client_state: btoa('route') });
ok(r.body?.routed, 'with extra minutes the caller is routed', r.body);
await telnyx('call.hangup', { call_control_id: call4 });
await new Promise(res => setTimeout(res, 300));
r = await alice('/api/games');
ok(r.body.games[0]?.phoneMinutes === 999, 'extra minutes used after the pass is empty (1000 -> 999)', r.body.games[0]);

// Guest game
r = await guest('/api/guest', {});
ok(r.status === 201 && r.body.slug, 'guest game created', r.body);
const gslug = r.body.slug;
r = await guest(`/g/${gslug}/`);
ok(r.status === 200, 'guest can host their game');
r = await alice(`/g/${gslug}/`);
ok(r.status === 302, 'alice cannot host the guest game');
r = await guest('/api/games');
ok(r.body.games.length === 1 && r.body.games[0].owner === 'guest' && r.body.games[0].players === 20, 'guest sees their game', r.body);
// Zip round trip
const quiz = { title: 'Guest quiz', titleHe: 'חידון', questions: [{ text: 'Two plus two?', textHe: 'שתיים ועוד שתיים?', answers: ['3', '4'], answersHe: ['3', '4'], correctIndex: 1, seconds: 20 }] };
r = await guest(`/g/${gslug}/api/quiz`, quiz, 'PUT');
ok(r.status === 200, 'guest saves a quiz', r.body);
r = await guest(`/g/${gslug}/api/quiz/file`);
ok(r.status === 200 && r.body instanceof Uint8Array && r.body[0] === 0x50, 'quiz downloads as zip', r.status);
const zip = r.body;
r = await guest(`/g/${gslug}/api/quiz`, { ...quiz, questions: [{ ...quiz.questions[0], text: 'Changed?' }] }, 'PUT');
r = await guest(`/g/${gslug}/api/quiz/file`, zip, 'POST', { 'content-type': 'application/zip' });
ok(r.status === 200 && r.body.quiz?.questions?.[0]?.text === 'Two plus two?', 'zip opens back into the game', r.body);
r = await guest(`/g/${gslug}/api/game`, { action: 'lobby' });
r = await guest(`/g/${gslug}/api/state?view=host`);
ok(/^\d{6}$/.test(r.body.cloud?.code ?? '') && r.body.cloud.code !== code, 'guest lobby has its own code');

// Prices
r = await player('/api/pricing');
ok(r.body.pricing?.passes?.length === 4, 'pricing readable', r.body);
r = await alice('/api/buy', { kind: 'member' });
ok(r.status === 503, 'buying says payments are not set up (no PayPal keys)', r.body);
// Membership via admin
r = await admin('/api/admin/users', undefined, 'GET', A);
const bobUser = r.body.users?.find(u => u.email === `bob${RUN}@example.com`);
ok(bobUser, 'admin lists accounts', r.body);
r = await admin(`/api/admin/users/${bobUser.id}`, { memberDays: 30, addPhoneMinutes: 1500 }, 'POST', A);
ok(r.body.user?.memberUntil > Date.now(), 'admin makes bob a member', r.body);
r = await bob('/api/games', { title: 'Bob game' });
r = await bob('/api/games');
ok(r.body.games[0]?.players === 50 && r.body.games[0].phone && r.body.games[0].phoneMinutes === 1500, 'member game: 50 players, phone, 1500 minutes', r.body);
// Owner moderation
r = await bob(`/api/submit/${slug}`, { author: 'Bob', text: 'Q?', answers: ['a', 'b'], answersHe: ['', ''], correctIndex: 0 });
ok(r.status === 201, 'anyone can send a question');
r = await bob(`/api/admin/submissions?slug=${slug}&status=pending`);
ok(r.status === 403, 'bob cannot see alice submissions', r.status);
r = await alice(`/api/admin/submissions?slug=${slug}&status=pending`);
ok(r.status === 200 && r.body.submissions.length === 1, 'alice sees her submissions', r.body);
r = await alice(`/api/admin/submissions/${r.body.submissions[0].id}/approve`, {});
ok(r.status === 200, 'alice approves', r.body);
// Rosenthal still intact
r = await admin('/g/rosenthal/api/state?view=host', undefined, 'GET', A);
ok(r.status === 200 && r.body.cloud.phone === true, 'rosenthal still hostable with phone', r.status);
console.log(failures ? `${failures} FAILED` : 'ALL OK');
