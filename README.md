# PartyLine

A phone-in party quiz that runs on your laptop. Put the board on a projector; guests call your Telnyx number and press **1, 2, 3, or 4** to answer. Guests do not need a smartphone, app, or website.

An independent quiz game inspired by familiar live trivia mechanics. Not affiliated with Kahoot.

## Start on Windows

1. Install [Node.js](https://nodejs.org/) **22.9 or newer** (tested with Node 24.17).
2. Download this repository and extract it to a normal writable folder.
3. Double-click **Start-PartyLine.bat**. Keep the command window open.
4. Open the local address printed in that window (normally `http://localhost:3000`).

You can also run `npm start` or `node --env-file-if-exists=.env server.mjs` in this folder. There are no npm packages to install. Stop with **Ctrl+C**.

## Play a game without phone setup

Use the built-in demo keypad to test the whole game before connecting Telnyx:

1. Edit the sample quiz, choose each correct answer, and **save**.
2. Open a lobby and add demo players from the keypad panel.
3. Open the **projector board** in another browser window at `/board`; move it to your projector and use fullscreen.
4. Start the first question. Select a demo player and press a numbered answer.
5. Reveal the answer, show the leaderboard, then advance to the next question.
6. Finish to show final standings. Past results remain saved.

The board uses the same laptop as the host. It is not intended to be reached from other devices over your LAN.

## Connect your Telnyx number

The host page stays on localhost. Telnyx needs a **public HTTPS webhook** to send call and keypad events to your laptop. An Internet connection and a running tunnel are required for real phone participation. Local editing and the demo work without a phone service.

**Existing shared number:** do not reassign a number that serves another project. Assigning it to PartyLine redirects its incoming calls. Sharing it requires compatible routing in the existing application's call handler, such as a menu that sends game callers here while preserving other callers. That integration must be reviewed against the existing project and is not configured by this repository. The direct setup below is for a number dedicated to this game.

1. Copy `.env.example` to `.env` in the app folder.
2. Set `TELNYX_API_KEY` to your Telnyx API key, `TELNYX_PUBLIC_KEY` to your account's Ed25519 webhook verification public key, and `TELNYX_PHONE_NUMBER` to the number you bought in international format. Do not paste these into public issues or commit `.env`.
3. Restart the app after editing `.env`.
4. Install [cloudflared](https://developers.cloudflare.com/tunnel/get-started/) using Cloudflare's instructions. Double-click **Start-Phone-Tunnel.bat** (or run `npm run tunnel`). Alternatively, in a second terminal run:

   ```cmd
   cloudflared tunnel --url http://localhost:3000
   ```

5. Copy the generated HTTPS address, for example `https://your-random-host.trycloudflare.com`.
6. In Telnyx Mission Control, create or select a **Voice API / Call Control application**, set its webhook API version to **v2**, and set the webhook URL to:

   ```text
   https://your-random-host.trycloudflare.com/api/telnyx
   ```

7. Assign a number dedicated to this game to that Voice API application. Preserve any number assignments used by other projects. Use the recommended **RFC 2833** DTMF mode. Allow enough inbound channels for your expected simultaneous players. Disable this game's application's automatic hang-up on inactivity, or set it long enough for your event's pauses.
8. Open a lobby on the host. Call your number with two real phones, check that both join, and test answers, a reveal, and the next question before your guests arrive.

Quick Tunnel addresses change whenever you restart the tunnel; update the Telnyx webhook then. Cloudflare documents Quick Tunnels as testing/development tools with no uptime guarantee. For an event where reliability matters, configure a named tunnel with a stable hostname and test that exact setup beforehand. Do not put an interactive login challenge in front of the webhook.

The public tunnel accepts signed Telnyx webhook requests only. The editor, game controls, saved quizzes, exports and uploaded photos are restricted to direct localhost requests. Do not rewrite the tunnel's Host header to localhost or remove its forwarding headers. The application rejects forwarded requests to host routes as an additional check.

Telnyx calling charges and account channel limits still apply. This app does not make outbound calls. Callers should remain connected throughout the game; use the projected board to read the questions and answers.

Provider references: [Call Control setup](https://support.telnyx.com/en/articles/4374050-configuring-call-control-texml-applications-voice-api), [answering calls](https://developers.telnyx.com/api-reference/call-commands/answer-call), [gathering keypad input](https://developers.telnyx.com/api-reference/call-commands/gather-using-speak), [signed webhooks](https://developers.telnyx.com/docs/development/api-fundamentals/webhooks/receiving-webhooks), [Quick Tunnels](https://developers.cloudflare.com/tunnel/get-started/quick-tunnels/).

## Joining, answers and scoring

- No party code is required by default. Anyone calling during the open game can join. An optional lobby code can require callers to enter digits followed by `#`.
- The same caller number reconnects to the same player during a game. Anonymous callers cannot reliably recover identity after redialing.
- The host can replace masked caller labels with guests' names.
- Answers map directly to **1–4** on the projected board. Only the first valid answer in each question counts.
- Correct answers earn **500–1,000 base points**, based on how early the server receives the answer, plus **100 points per previous consecutive correct answer**, capped at a 500-point streak bonus.
- Wrong or missing answers reset the streak. A question closes at its deadline or when the host reveals it early; scores are applied once.
- Phone networks add variable delay, so speed scoring is approximate. Longer question timers are more forgiving.

## Photo questions

Upload a JPG, PNG, WebP or GIF in the quiz editor. Set the initial zoom and focal position to hide most of the picture. During the question, players see the cropped view; revealing the answer animates out to show the whole image. Choose four answers and a correct answer as with any other question. Use your own photos or images you have permission to display.

## Your saved files

The app creates a private `data/` folder beside the program:

- `data/store.json`: quiz, game state, submissions and results.
- `data/uploads/`: uploaded question pictures.

Every accepted change saves automatically on the server; save quiz edits with the editor's Save button. Keep the **whole `data/` folder** when moving the app to another laptop. Stop the app before copying it. Use the export button for a JSON copy of the stored quiz and results; uploaded image files must also be backed up separately.

After an interrupted run, saved answers and results remain. An interrupted question closes safely rather than restarting its clock, and phone connections are marked disconnected. Callers need to redial after a server restart. Never edit the data file while the app is running. Invalid or damaged saved data causes a visible startup error instead of silently replacing it.

Caller identity and call metadata may be stored locally to support reconnection. Keep the data folder and exports private. `.gitignore` excludes `.env`, `data/`, logs and local work notes from source uploads.

## Troubleshooting

- **Cannot start:** use Node 22.9+ and keep the extracted folder writable. The BAT window shows startup errors.
- **Port already in use:** stop your other copy, or set `PORT` in `.env` and use that port in the tunnel command too.
- **Data folder already owned:** only one instance can use a data folder, even on different ports. Normal crash locks recover only when the recorded process is positively gone. If startup reports an interrupted `data/startup.guard`, confirm no PartyLine instance or startup remains before inspecting and manually removing that guard. Never remove a live or uncertain instance's lock.
- **No callers appear:** open the lobby; check the app's setup status, tunnel terminal, assigned number, v2 webhook URL, API key and verification key.
- **Webhook returns 401/403:** check the verification key and laptop clock. Unsigned requests are rejected intentionally.
- **Call connects but answers do not arrive:** check RFC 2833 DTMF, the active question, webhook deliveries and the app terminal. Test a second carrier/phone.
- **Call drops while waiting:** check Telnyx's inactivity timeout and account/channel limits; also check your Internet connection and tunnel.
- **New game:** starts fresh scores. Finish the existing game first if you want a complete final result.

## Development

```cmd
npm test
npm run check
```

Node's built-in test runner checks persistence, scoring, game lifecycle, signed webhook handling, mocked provider commands and HTTP access restrictions. Tests use fake players and local fixtures, not paid calls. A real two-phone rehearsal is still required after configuring your own account and tunnel.

Initial delivery validation: 32 backend tests passed, frontend syntax and 24 simulated UI checks passed, and an isolated two-player HTTP game retained saved quiz, image, answers and scores across an actual process restart. Browser visual QA and real phone calls were not completed. Existing Telnyx account routing was not changed.
