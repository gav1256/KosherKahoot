# KavPop! online (Cloudflare)

A multi-user quiz site on Cloudflare: accounts, guest games, random join codes,
one shared phone number for every game, and paid plans (Stripe and/or PayPal).

| Page | Address | Who |
| --- | --- | --- |
| Home: enter a game code, play as guest | `/` | everyone |
| Join link with a code | `/j/<code>` | players |
| Sign in / new account / site password | `/login` | everyone |
| My games (make, delete, characters, open the phones) | `/games` | account, guest, admin |
| Prices | `/plans` | everyone |
| Play on a phone | `/g/<game>/join` | players |
| Send a question | `/g/<game>/submit` | anyone with the link |
| Host screen, projector board | `/g/<game>/`, `/g/<game>/board` | the game's owner, the guest who made it, or the admin |
| Sent questions | `/admin` | owners see their games; the admin also gets accounts, prices, phone line, payments |
| Phone calls (Telnyx webhook) | `/api/telnyx` | Telnyx, signed |

- **Join codes:** every New lobby gets a random 6-digit code. Players type it on
  the home page; callers dial the shared number and type it then #.
- **Guests:** "Play as a guest" makes a game that is deleted after a day unused.
  Questions are saved and opened as a zip (`quiz.json` + `pictures/`). Old
  `.jsonl` quiz files still open.
- **Plans** (`cloud/plans.mjs`, every amount editable on the admin page): every
  game, guests included, takes up to 200 web players for free. What costs money is
  the phone line. Games made with the site password (like `rosenthal`) have
  everything.
  - *Launch offer:* until its end date, accounts host games of fewer than 20 players
    with free calls, up to a daily limit per account and a monthly limit for the site.
  - *Pay per phone:* the host picks how many phones may call in. The most that can
    cost is held on their card (Stripe only, `capture_method=manual`). The phones
    that connected are charged when the host presses "We are done", 12 hours after
    the last call, or when the 3 days end, whichever is first; the rest is released.
    There is a minimum, and a ceiling by number of phones. A card hold lapses after
    about a week, so the window can't be set above 5 days.
    - Closing the phones hangs up on callers still on the line.
    - Only phones on the line after the card was held count. Hidden numbers can't be
      told apart, so they count by how many were on the line at once.
    - No calls costs nothing. A small game is free if the launch offer covered it when
      the host opened the phones, even if the offer ends before the charge. Its calls
      use the account's free minutes for the day and the site's for the month; past
      the day's minutes the game is paid (and the free minutes are given back).
    - Callers a membership or pass includes are not charged, and its minutes go first.
      A member with no minutes left is treated like a free account.
    - An order that says "held" while its game has no hold (a restored backup, for
      example) is found by the hourly check and settled.
  - *Membership:* 50 callers in every game and a pool of phone minutes for 30 days,
    no automatic renewal.
  - Passes are no longer sold, but the admin can give them, and old ones still work.
  - The host screen (never the board or the players) says when a free game is full
    for callers, and mentions membership after a game.
- **Currencies:** visitors in Israel see shekels, in the UK pounds, everyone else
  dollars (Cloudflare's `cf-ipcountry`), and can switch on the prices page. They pay
  in the currency shown. Each price is set by hand per currency on the admin page. The
  money reports count in shekels, using the rates in the Money tab's settings.
- **Characters:** "By date" shows Greeks vs Maccabees during Hanukkah and plain
  animals the rest of the year; each game can also pick one. After 50, the same
  animals come back in new colours (up to 150).
- **Payments:** Stripe Checkout (cards, Apple Pay, Google Pay) and PayPal Checkout.
  Each is on only when its keys are set as Worker secrets; with both, buyers choose.
  - Stripe: `STRIPE_SECRET_KEY` (`sk_test_…` = test mode, `sk_live_…` = real money)
    and `STRIPE_WEBHOOK_SECRET` (`whsec_…`). In the Stripe dashboard add a webhook
    endpoint `https://kavpop.com/api/stripe` for `checkout.session.completed` and
    `checkout.session.async_payment_succeeded`; it gives a buyer their plan even if
    they close the tab before coming back.
  - PayPal: `PAYPAL_CLIENT_ID` and `PAYPAL_CLIENT_SECRET`; sandbox until `PAYPAL_ENV` is `live`.
  - `PAYMENT_PROVIDERS` (optional, e.g. `stripe,paypal` or `paypal`) switches one off
    or changes which is listed first.
  - A way to pay in test mode is shown only to the site admin. Without any keys,
    buying says payments aren't set up and the admin can give memberships and
    passes by hand.
- **Phone line:** the admin page's Phone line tab points the number at this site
  (or gives it back to the PC program). The per-game "Unlock phone" button is gone.

## How it works

- `cloud/worker.mjs` routes pages and checks the host sign-in cookie.
- `cloud/room.mjs` is one Durable Object per game. It runs the unchanged game
  rules from `lib/` (scores, characters, phone calls, history) and saves after
  every change. Question timers use Durable Object alarms.
- `cloud/hub.mjs` is one Durable Object holding the games list, accounts,
  join codes, orders, prices, the question submissions and uploaded pictures.
- `cloud/phone.mjs` (PhoneLine) answers every call on the shared number, asks
  for the game code, and hands the call to that game's room.
- `cloud/stats.mjs` (Stats) counts site visits without cookies for the business
  dashboard's `traffic` block (see HUB.md). Its binding `STATS` comes with the
  `v3` migration in `wrangler.jsonc`; a normal `wrangler deploy` creates it.
- `public/cloud.js` lets the existing host, board and phone pages work under
  `/g/<game>/` and receive live updates over one websocket instead of polling.
- Everything fits the Workers free plan (Durable Objects with SQLite storage).

## Deploy

Needs `CLOUDFLARE_API_TOKEN` (Edit Cloudflare Workers) and `CLOUDFLARE_ACCOUNT_ID`.

```sh
npx wrangler@4 deploy
```

The game is then at `https://kosherkahoot.<your-subdomain>.workers.dev`.

After a deploy that adds or changes pages, tell Bing and the other IndexNow engines:

```sh
node scripts/indexnow.mjs
```

## Business dashboard hub feed

`GET /api/hub/v1` gives the owner's business dashboard KavPop!'s monthly figures and the notes users sent from
`/suggest` (format: [HUB.md](HUB.md)). It is off until a long random token is set:

```sh
npx wrangler@4 secret put HUB_TOKEN
```

### Customer list

`GET /api/hub/v1/customers` gives the same dashboard one record per account, encrypted (format: [HUB.md](HUB.md)).
It answers 404 until its own key is set. Deploy first and check that https://kavpop.com/privacy shows "Customer
records and use of AI", then make the key in Kav Hub (Customers > Connect and import) and set it:

```sh
npx wrangler@4 secret put HUB_CUSTOMER_KEY
```

To turn the list off again: `npx wrangler@4 secret delete HUB_CUSTOMER_KEY`.

## Deleting an account

People delete their own account at the bottom of My games (it asks for the password). For someone who writes in, use
Admin > Accounts > Delete account. Both delete the account, its games, questions and pictures for good. Its orders stay
for the accounts and tax, without the name or email address. Accounts marked admin cannot be deleted.

## Confirming email addresses

A new account is made only after the person types a 6-digit code sent to their address. Accounts without a confirmed
address see "Confirm your email" in My games; nothing is blocked for them. Admin > Accounts shows which are confirmed,
and the customer list sends it as `email_confirmed`.

The codes go from `do-not-reply@mail.kavpop.com` to the customer only (`cloud/mail.mjs`, binding `CODE_MAIL`), with
Cloudflare Email Sending. Set up once, in the Cloudflare dashboard: Compute > Email Service > Email Sending > Onboard
Domain > `mail.kavpop.com`. It is a subdomain on purpose: setting up `kavpop.com` itself also adds a DMARC
`p=reject` record for it, and replies sent as support@kavpop.com from another mail service could then be refused.

If Cloudflare cannot send (not set up yet, over the account's daily limit, an outage), sign-ups still work: the account is
made without a code and stays not confirmed. The log line `code email <error code>` says why. A code works for 30
minutes and 5 tries; one address gets at most 5 emails an hour and 10 a day.

The only other email the site sends is the owner's monthly money report (`REPORT_MAIL`).

## Two-step sign-in

Admin (site password): after the password comes a 6-digit code from an authenticator app.
It is always on. The first sign-in shows a QR code to scan and then 10 one-time backup
codes. New backup codes or a new phone: Admin > Security.

Lost the phone and the backup codes? In the Cloudflare dashboard open Workers >
`kosherkahoot` > Settings > Variables, add the variable `ADMIN_2FA_OFF` = `1`, sign in with
the password only (it lasts 12 hours), choose Admin > Security > Set up again, delete the
variable, and sign in again to scan a new code. While it is set, the password alone is enough.

Accounts: optional, turned on in My games. The person saves a phone number; to sign in they
type the password, call one of the dial-in numbers from that phone, hear a 6-digit code and
type it. It is offered only when the phone line is set up and `PHONE_DISPLAY=live`. Caller ID can
be faked on networks that do not sign calls, so the code is only read out while a sign-in with
the right password is waiting, and calls the network marks as unconfirmed get no code. Lost
phone: a backup code, or Admin > Accounts > Turn off two-step sign-in. An account marked as
admin has admin rights only while its two-step sign-in is on.

## Phone line (Telnyx)

Set the same values as the Windows `.env` as Worker secrets:

```sh
npx wrangler@4 secret put TELNYX_API_KEY
npx wrangler@4 secret put TELNYX_PUBLIC_KEY
npx wrangler@4 secret put TELNYX_PHONE_NUMBER
# Optional, for borrowing a number from another app during the party:
npx wrangler@4 secret put TELNYX_PHONE_NUMBER_ID
npx wrangler@4 secret put TELNYX_GAME_CONNECTION_ID
npx wrangler@4 secret put TELNYX_RESTORE_CONNECTION_ID
```

With the three optional IDs, the host's **Activate phone line** button points the
Telnyx game application at `https://<worker>/api/telnyx` and moves the number
over, then **End event** gives it back, as before. Without them, set the Telnyx
Voice API application's webhook URL to `https://<worker>/api/telnyx` once.
Phone calls go to whichever game's join code the caller types (one shared number). `PHONE_GAME` is no longer needed.

### More than one dial-in number (Israel, US, UK, Canada...)

List every number in `TELNYX_PHONE_NUMBERS`, e.g.
`IL:+97239707202,US:+18455528767,UK:+44XXXXXXXXXX,CA:+1XXXXXXXXXX` (a Worker variable or secret).
Adding a number is only two steps: in Telnyx, assign it to the same Voice API
application ("KavPop!"), then add it to this list. No code change or deploy is needed
(a running lobby picks up the change when it is reopened).

- Callers on any number type the game code and reach the same games; phone minutes are
  metered the same way whichever number they call.
- Screens show the numbers in the listed order, each with its flag and country name
  (Hebrew and English), written the local way: `+972 3-970-7202`, `+1 845-552-8767`,
  `+44 20 7123 4567`.
- The country code before the colon is optional for +972, +1 and +44. `UK` and `GB`
  both mean the United Kingdom. Canada and the US share +1: a Canadian area code (416,
  604...) is shown as Canada, but write `CA:` anyway (a Canadian toll-free 8xx number needs it). Any other country needs its two-letter code (e.g.
  `FR:+33...`); it gets its name from the browser, no flag, and the number is shown as typed.
- Until `PHONE_DISPLAY=live`, screens show one filler number per listed country.
- Without the list, `TELNYX_PHONE_NUMBER` (one number) is used.

### Later: LiveKit instead of Telnyx call control

Call control costs Telnyx's inbound rate plus $0.002/min and scales without our
servers. At high volume (roughly 20,000+ phone minutes a month) LiveKit SIP on the
Oracle VM `livekit-quiz` saves that $0.002/min. It is installed (`/opt/livekit`,
Docker: redis, livekit-server, livekit/sip) and Telnyx has an IP SIP connection
"Party Quiz LiveKit" pointing at it, with no number yet. Switching needs a phone
agent that speaks the prompts (recorded audio) and reads DTMF, routed by game code
exactly like `cloud/phone.mjs`; moving a number to that SIP connection switches it.

## Local test

```sh
npx wrangler@4 dev     # http://localhost:8787
```

Put test secrets in `.dev.vars` (ignored by git).

## Running it on your own server instead

The same code also runs on plain Node (`host/server.mjs`) on any Linux VM, with
Cloudflare Tunnel in front. Step-by-step for an Oracle Cloud free VM, moving the
data over (`/api/admin/backup`) and the phone line: `deploy/oracle/README.md`.
To try it on a PC: `Start-Server-Preview.bat`.

## Translation suggestions

"Suggest missing translations" in the host's editor, and the automatic Hebrew/English
fill-in for submitted questions, use Google Translate. Turn it on with a Worker secret:

    npx wrangler secret put GOOGLE_TRANSLATE_API_KEY

The key must come from a Google Cloud project with **Cloud Translation API** enabled and
billing on (the first 500,000 characters a month are free). Without the secret the button
is hidden and submitted questions keep only the language they were written in.
