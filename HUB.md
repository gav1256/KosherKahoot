# Business dashboard hub feed, format 1

Every program (KavPop!, CallKav, daflingo, and any program added later) works out its own figures and
offers them to the owner's business dashboard in this one format. The dashboard adds the programs up and
works out income tax, Bituach Leumi and maaser for the business as a whole, because those depend on the
total, not on one program.

## The endpoint

`GET https://<program's site>/api/hub/v1` with the header `Authorization: Bearer <HUB_TOKEN>`.

- `HUB_TOKEN` is a long random secret set on the program's server. Each program has its own token.
- With no token set the feed is off (404). A wrong token gets 401.
- Read only. Optional `?months=N` (1 to 60, default 24).

## The answer

```json
{
  "hub": 1,
  "program": { "id": "kavpop", "name": "KavPop!" },
  "currency": "ILS",
  "generated_at": "2026-12-16T13:00:00.000Z",
  "months": [
    {
      "month": "2026-11",
      "gross": 7120.00,
      "refunds": 89.00,
      "vat": null,
      "fees": 402.10,
      "costs": 1210.55,
      "active_users": 132,
      "sessions": 410,
      "signups": 57,
      "paying_customers": 81,
      "by_provider": { "paypal": { "orders": 81, "gross": 7120.00, "refunds": 89.00, "fees": 402.10 } }
    }
  ],
  "submissions": [
    { "id": "kavpop-f-1c2d…", "date": "2026-12-14", "kind": "suggestion", "text": "…", "from_user": "Dov" }
  ]
}
```

| Field | Meaning |
|---|---|
| `month` | `YYYY-MM`, oldest first |
| `gross` | What customers paid in the month, VAT included, all payment providers |
| `refunds` | Money given back for the month's payments |
| `vat` | The VAT inside `gross - refunds`, if the program works it out; `null` lets the dashboard use its VAT setting |
| `fees` | What payment providers kept (PayPal, card processor, Bit…) |
| `costs` | Every other running cost of the month: hosting, phone lines, AI usage, currency conversion, fixed costs |
| `active_users` | People (or, for KavPop!, games) active in the month: each program says what it counts in its own docs |
| `sessions` | Games played, calls taken, lessons done: the program's main unit of use |
| `signups` | New accounts |
| `paying_customers` | Paid orders in the month |
| `by_provider` | The same money split by payment provider, so a new provider needs no change in the dashboard |

Extra fields are allowed (KavPop! adds `phone_minutes`). Amounts are in `currency`, rounded to agorot/cents.

`submissions` are suggestions, bug reports, questions and other things users sent, with no email
addresses or phone numbers: `from_user` is a first name the user typed, or a short id.

`kind` is one of `suggestion`, `bug`, `question`, `feedback`, or a program's own kind such as `quiz question`.

## Customer list

`GET /api/hub/v1/customers?limit=200&after=<cursor>`: one record per account, separate from the monthly figures, which
still carry no names or email addresses. Code: `cloud/customers.mjs` (pure parts) and `customerPage` in `cloud/hub.mjs`.

- Its own secret, `HUB_CUSTOMER_KEY` (not `HUB_TOKEN`), is never sent. With no key, or one under 43 characters: 404.
- Request headers: `Authorization: HubHmac <signature>`, `X-Hub-Time` (unix seconds, within 300 seconds of now) and
  `X-Hub-Nonce` (16 to 64 of `A-Z a-z 0-9 _ -`). The signature is base64url HMAC-SHA-256 of
  `"GET\n" + path and query as received + "\n" + time + "\n" + nonce`, with the key HKDF-SHA-256(`HUB_CUSTOMER_KEY`,
  salt `kav-hub`, info `customers-auth-v1`). Anything else: 401.
- Answer: `{ "hub": 1, "sealed": "v1.<iv>.<ciphertext>" }`, AES-256-GCM with the key from info `customers-seal-v1` and
  additional data `"kav-hub-customers-v1\nkavpop\n" + time + "\n" + nonce`. Inside: `{ currency, customers, next }`.
- `limit` is 1 to 200, `after` is the `next` of the page before. Order is by account id.
- KavPop! sends: `id`, `name`, `email`, `email_confirmed` (`true` only if the person typed a code sent to that address,
  else `false`), `created_at`, `plan` (`Membership`, `Game pass`, also while phones are open on a card hold, or `Free`), `status` (`active` or
  `free`), `orders`, `paid_total`, `refunded_total`, `first_paid_at`, `last_paid_at`, `usage.games` and `events` (`signup`,
  `payment`, `refund`). Amounts are in shekels, converted as on the money page. `marketing_ok` and `marketing_at` are
  `null`: nobody was asked.
- Left out: accounts marked admin, the owner's own accounts (Admin > Accounts > My own account: not a customer), phone numbers, passwords and codes, `source` and landing pages, and what KavPop! does
  not have (`language`, `country`, `last_active_at`) or does not do (`renews_at`: nothing renews by itself).

## Adding a program

1. Give the program `GET /api/hub/v1` in this format, with its own `HUB_TOKEN`.
2. Add it to the dashboard's list of programs and to the refresh routine's list of feeds.

## KavPop! specifics

- Money comes from the money page's own monthly report (`cloud/finance.mjs`): `fees` are the payment providers' fees,
  `costs` are currency conversion, phone minutes, fixed monthly costs and expenses entered on the money page.
- `vat` is `null`: the dashboard works it out from its VAT setting.
- `active_users` counts games that opened at least one lobby in the month; `sessions` counts lobbies opened
  (games played). Counting starts when this feed is deployed.
- Each order records its payment provider (`orders.provider`, PayPal until another provider is added).
- `submissions` holds notes sent from kavpop.com/suggest and quiz questions still waiting for approval.
- Set the secret with `npx wrangler secret put HUB_TOKEN`.
- `traffic` (website figures, Kav Hub's docs/HUB.md "Website figures"): counted without cookies by `public/stats.js`
  (one `navigator.sendBeacon` to `/api/stats` per page view, and per click on a `data-track` button) and the `Stats`
  Durable Object (`cloud/stats.mjs`, pure parts in `cloud/traffic.mjs`). Days are UTC. Visitors are a hash of a
  daily random salt + IP + user agent + site, kept only for the day; IPs are never stored. Rows older than 400 days
  are removed. Every game's own pages count together as `/g/*/join` and `/g/*/submit`; direct visits have source
  `""`. Sign-ups (`/api/account/signup`) and paid orders (any provider, through `markPaid`) count for the campaign in
  the tab's landing page, which `site.js` sends with the sign-up and the checkout. Counting starts at deploy.
- Tracked clicks (`event` / `label`): `join_game` (home, player), `start_game` (signup, guest, create, host-screen,
  plans-free, blog), `buy` (member, member-signup, phones, phones-signup, minutes), `plans` (home), `suggest` (send, footer),
  and `call_phone` for any `tel:` link.
