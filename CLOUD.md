# Rosenthal Channukah online (Cloudflare)

The same game, hosted on Cloudflare so it runs from a link with no laptop server.

| Page | Address | Who |
| --- | --- | --- |
| Choose your game | `/` | everyone |
| Play on a phone | `/g/<game>/join` | players |
| Send a question | `/g/<game>/submit` | anyone with the link |
| Host screen | `/g/<game>/` | password |
| Projector board | `/g/<game>/board` | password |
| Approve questions, make games | `/admin` | password |
| Phone calls (Telnyx webhook) | `/api/telnyx` | Telnyx, signed |

The first game, `rosenthal`, is created automatically on the first visit.
The host/admin password is `ADMIN_PASSWORD` in `wrangler.jsonc` (1212).
Approved questions are added to the end of that game's quiz; a game already in
progress picks them up at its next lobby.

## How it works

- `cloud/worker.mjs` routes pages and checks the host sign-in cookie.
- `cloud/room.mjs` is one Durable Object per game. It runs the unchanged game
  rules from `lib/` (scores, characters, phone calls, history) and saves after
  every change. Question timers use Durable Object alarms.
- `cloud/hub.mjs` is one Durable Object holding the games list, the question
  submissions and uploaded pictures.
- `public/cloud.js` lets the existing host, board and phone pages work under
  `/g/<game>/` and receive live updates over one websocket instead of polling.
- Everything fits the Workers free plan (Durable Objects with SQLite storage).

## Deploy

Needs `CLOUDFLARE_API_TOKEN` (Edit Cloudflare Workers) and `CLOUDFLARE_ACCOUNT_ID`.

```sh
npx wrangler@4 deploy
```

The game is then at `https://kosherkahoot.<your-subdomain>.workers.dev`.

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
Phone calls go to the game named by `PHONE_GAME` (`rosenthal`).

## Local test

```sh
npx wrangler@4 dev     # http://localhost:8787
```

Put test secrets in `.dev.vars` (ignored by git).
