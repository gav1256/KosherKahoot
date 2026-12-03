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

**Temporarily using an existing number:** PartyLine can switch a number to its own independent Voice API application for an event, then restore its previous connection. During that event, incoming calls go to the game. The previous application's settings and code stay untouched. See “Temporary event controls” below. Use a separate number if both services must receive calls simultaneously.

1. Copy `.env.example` to `.env` in the app folder.
2. Set `TELNYX_API_KEY` to your Telnyx API key, `TELNYX_PUBLIC_KEY` to your account's Ed25519 webhook verification public key, and `TELNYX_PHONE_NUMBER` to the number you bought in international format. Do not paste these into public issues or commit `.env`.
3. Restart the app after editing `.env`.
4. Install [cloudflared](https://developers.cloudflare.com/tunnel/get-started/) using Cloudflare's instructions, or place the official Windows executable at `.tools/cloudflared.exe`. Double-click **Start-Phone-Tunnel.bat** (or run `npm run tunnel`). This starts a dedicated webhook-only listener, normally on port 3001, and tunnels that listener. Keep its window open.

5. Copy the generated HTTPS address, for example `https://your-random-host.trycloudflare.com`.
6. In Telnyx Mission Control, create or select a **Voice API / Call Control application**, set its webhook API version to **v2**, and set the webhook URL to:

   ```text
   https://your-random-host.trycloudflare.com/api/telnyx
   ```

7. For a permanently dedicated number, assign it to this Voice API application. For temporary use, leave its existing assignment alone and configure the event controls below. Use **RFC 2833** DTMF mode. Allow enough inbound channels for your expected simultaneous players. Disable this game's application's automatic hang-up on inactivity, or set it long enough for your event's pauses.
8. Open a lobby on the host. Call your number with two real phones, check that both join, and test answers, a reveal, and the next question before your guests arrive.

Quick Tunnel addresses change whenever you restart the tunnel; update the Telnyx webhook then. Cloudflare documents Quick Tunnels as testing/development tools with no uptime guarantee. For an event where reliability matters, configure a named tunnel with a stable hostname and test that exact setup beforehand. Do not put an interactive login challenge in front of the webhook.

The dedicated public listener accepts only signature-verified `POST /api/telnyx`; all other routes return 404. It cannot serve the editor, host controls, exports or photos. The main host server also restricts those routes to direct localhost requests. Point the tunnel at the dedicated listener, never at the host port.

Telnyx calling charges and account channel limits still apply. This app does not make outbound calls. Callers should remain connected throughout the game; use the projected board to read the questions and answers.

Provider references: [Call Control setup](https://support.telnyx.com/en/articles/4374050-configuring-call-control-texml-applications-voice-api), [answering calls](https://developers.telnyx.com/api-reference/call-commands/answer-call), [gathering keypad input](https://developers.telnyx.com/api-reference/call-commands/gather-using-speak), [signed webhooks](https://developers.telnyx.com/docs/development/api-fundamentals/webhooks/receiving-webhooks), [Quick Tunnels](https://developers.cloudflare.com/tunnel/get-started/quick-tunnels/).

## Temporary event controls

Configure these private `.env` values in addition to the API key, verification key and phone number:

```dotenv
TELNYX_PHONE_NUMBER_ID=
TELNYX_GAME_CONNECTION_ID=
TELNYX_RESTORE_CONNECTION_ID=
TELNYX_EVENT_END_AT=
```

The phone-number ID is the number's Telnyx resource ID. The game connection ID is the dedicated Voice API application's ID. The restore connection ID is the number's original connection/application ID. The two connection IDs must be different. Set the end time as an ISO timestamp including its timezone. Keep these real identifiers in `.env`, not in public source files.

1. Start PartyLine and its tunnel. Opening either does **not** claim the number.
2. In **Phone setup**, enter the tunnel's HTTPS origin and confirm the cutoff time.
3. Click **Activate phone line** when you are ready to use the number for the party. The app checks the current assignment, updates only the game application's webhook, then switches and verifies the number assignment. Wait for confirmed active status before inviting callers.
4. Play one or more quizzes. **End game** finishes only the current quiz.
5. Click **End event & restore number** to disable game joining, close game calls, and restore the previous number assignment. Wait for confirmed restoration before testing the other project.

The running server also attempts restoration at the cutoff and on normal shutdown. A hard crash, sleeping/offline laptop or unavailable provider can prevent an immediate account-side change. On restart the app reconciles its saved event ownership; it never claims a number on ordinary startup. A changed assignment belonging to another project is left untouched, and an uncertain write is not blindly repeated. If status says attention, inspect the number assignment in Telnyx before proceeding.

**Restore-Phone-Number.bat** is an additional recovery control: it asks an already-running host to restore, or safely loads the event's saved ownership after acquiring the data lock. The scheduled helper `node --env-file-if-exists=.env scripts/restore-event.mjs` respects the configured cutoff; the BAT file intentionally requests immediate restoration. These controls never activate an event.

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
- **Port already in use:** stop your other copy, or set `PORT` and a different `WEBHOOK_PORT` in `.env`. The provided tunnel launcher uses the dedicated webhook port automatically.
- **Data folder already owned:** only one instance can use a data folder, even on different ports. Normal crash locks recover only when the recorded process is positively gone. If startup reports an interrupted `data/startup.guard`, confirm no PartyLine instance or startup remains before inspecting and manually removing that guard. Never remove a live or uncertain instance's lock.
- **No callers appear:** open the lobby; check setup status, confirmed event activation (in temporary mode), tunnel terminal, assigned number, v2 webhook URL, API key and verification key. A drafted application or placeholder URL is not a working phone setup.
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

Delivery validation: 63 automated tests passed, covering game persistence, event activation/restoration, cutoff/recovery, connection isolation and the dedicated webhook listener. Frontend syntax, the original 24 simulated UI checks, and 24 additional event/uncertain-request checks passed. An isolated two-player HTTP game retained saved quiz, image, answers and scores across an actual process restart. Browser visual QA and real phone calls were not completed. Existing Telnyx account routing was not changed.
