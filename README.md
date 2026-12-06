# Rosenthal Channukah

A white-and-blue Chanukah party quiz that runs on your laptop. Put the board on a projector; guests join through a link or QR code, or call your Telnyx number and press the answer's number key. Web and phone players share the questions, scores, streaks and final podium.

An independent quiz game inspired by familiar live trivia mechanics. Not affiliated with Kahoot.

## Start on Windows

For the portable Windows x64 ZIP, choose **Extract All** and double-click **Start-PartyLine.bat** in the extracted folder. Node.js and cloudflared are bundled. If the browser does not open, use the local address printed in the command window. Keep the window open while you play.

You can run the extracted folder from a writable USB drive. **Quiz Questions** holds the saved quiz and its photos. Results are stored in `data/`. Press **Ctrl+C** to stop the game before ejecting the drive. Keep any copy with `.env` or party data private.

When using a source checkout, install [Node.js](https://nodejs.org/) **22.9 or newer** and use the same launcher.

You can also run `npm start` or `node --env-file-if-exists=.env server.mjs` in this folder. There are no npm packages to install. Stop with **Ctrl+C**.

## Prepare and transfer a quiz

Open **Quiz workshop** on the host laptop, enter the questions in both languages, add photos, and click **Save quiz**. The program saves the questions, answers and question settings to **Quiz Questions/Quiz.json** and the images to **Quiz Questions/Photos**. On its first run after an upgrade, the program fills this folder from the existing saved quiz.

To transfer the quiz, close the program on both computers. Copy the entire **Quiz Questions** folder into the destination's **Rosenthal Channukah** folder beside **Start-PartyLine.bat** and replace the destination quiz when prompted. Start the program to load the transferred quiz. Use the same steps to bring edits back.

The workshop also offers **Download saved quiz file** and **Import quiz file** to transfer the questions and photos as a single file.

## Host password and online translation

Run **Set-Paid-Password.bat** locally to set a four-character PIN, then restart the app. Choose **Unlock phone** at the top of the host website and enter the PIN. Press **Ctrl+C** in the launcher to close the program and restore the original phone routing.

The browser lock works for trusted hosts using the website. Anyone who can edit the files on the laptop can change the lock or read the service credentials. Keep service keys with the owner when sharing with anyone who should have no access to them.

For optional online English and Hebrew suggestions, enable Cloud Translation API in a billing-enabled Google Cloud project and assign a dedicated service account the **Cloud Translation API User** role. Save the account's private JSON key as `.tools/google-translation.json` or point `GOOGLE_TRANSLATION_CREDENTIALS` at it in `.env`. In the workshop, enter text in one language and click **Suggest missing translations**. Google only receives the source text needed for blank fields in the title and current question. Review or edit the suggestions before applying them. [Google Cloud Translation setup](https://docs.cloud.google.com/translate/docs/setup)

## Guest QR on the host laptop

With `PUBLIC_GUEST_ORIGIN` and the dedicated Cloudflare token configured, **Start-PartyLine.bat** starts the public guest tunnel alongside the quiz. Open a lobby and display the board. Guests open or scan the link and enter their name. Phone callers can still have a separate optional phone code. Keep the laptop online and run only one host with the named tunnel at a time, so the QR points to the correct live game.

## Play a game without phone setup

Use the built-in demo keypad to test the whole game before connecting Telnyx:

1. Edit the sample quiz, choose each correct answer, and **save**.
2. Open a lobby and add demo players from the keypad panel.
3. Open the **projector board** in another browser window at `/board`; move it to your projector and use fullscreen.
4. Start the first question. Select a demo player and press a numbered answer.
5. Reveal the answer, show the leaderboard, then advance to the next question.
6. Finish to show final standings. Past results remain saved.

The board uses the same laptop as the host. It is not intended to be reached from other devices over your LAN.

## Hebrew and English

Hebrew is the default interface language (right-to-left); English is one tap away. In the quiz workshop, Hebrew and English are both optional: each title, question and answer needs text in at least one of them. Whatever is filled in is shown, Hebrew first. Each question can have **1 to 4 answers**; answer rows left completely empty are dropped when you save.

## Smartphone link and QR code

For a local laptop preview, open `/join` in another browser tab. For guests on their own devices:

1. Start the game and open a lobby.
2. Double-click **Start-Guest-Link.bat**, keeping its window open. It uses the same dedicated public listener as the phone tunnel.
3. Copy its generated public HTTPS origin into **Share & join** in the setup screen and save it.
4. Share the join link or show the QR code on the board. Guests enter a name and the optional lobby code.

The guest link works independently of Telnyx activation. A localhost address works only on the host laptop and is never offered as a guest QR code. Keep the host and tunnel running during play. A changed tunnel address needs to be saved again and reshared. Web guests can reconnect using their saved browser identity during the same game; a new lobby starts fresh identities.

The public listener serves only participant pages, restricted participant APIs, the current question image and signed Telnyx events. It does not expose host controls, the editor, exports, future questions or unrevealed correct answers. Guest bearer tokens stay out of links and QR codes. QR generation runs locally using the MIT-licensed generator credited in `vendor/README.md`.

## Connect your Telnyx number

The host page stays on localhost. Telnyx needs a **public HTTPS webhook** to send call and keypad events to your laptop. An Internet connection and a running tunnel are required for real phone participation. Local editing and the demo work without a phone service.

**Temporarily using an existing number:** PartyLine can switch a number to its own independent Voice API application for an event, then restore its previous connection. During that event, incoming calls go to the game. The previous application's settings and code stay untouched. See “Temporary event controls” below. Use a separate number if both services must receive calls simultaneously.

1. Copy `.env.example` to `.env` in the app folder.
2. Set `TELNYX_API_KEY` to your Telnyx API key, `TELNYX_PUBLIC_KEY` to your account's Ed25519 webhook verification public key, and `TELNYX_PHONE_NUMBER` to the number you bought in international format. Do not paste these into public issues or commit `.env`.
3. Restart the app after editing `.env`.
4. Install [cloudflared](https://developers.cloudflare.com/tunnel/get-started/) using Cloudflare's instructions, or place the official Windows executable at `.tools/cloudflared.exe`. Double-click **Start-Phone-Tunnel.bat** (or run `npm run tunnel -- --phone-only`). This starts a dedicated webhook listener, normally on port 3001. Keep its window open.

5. Copy the generated HTTPS address, for example `https://your-random-host.trycloudflare.com`.
6. In Telnyx Mission Control, create or select a **Voice API / Call Control application**, set its webhook API version to **v2**, and set the webhook URL to:

   ```text
   https://your-random-host.trycloudflare.com/api/telnyx
   ```

7. For a permanently dedicated number, assign it to this Voice API application. For temporary use, leave its existing assignment alone and configure the event controls below. Use **RFC 2833** DTMF mode. Allow enough inbound channels for your expected simultaneous players. Disable this game's application's automatic hang-up on inactivity, or set it long enough for your event's pauses.
8. Open a lobby on the host. Call your number with two real phones, check that both join, and test answers, a reveal, and the next question before your guests arrive.

Quick Tunnel addresses change whenever you restart the tunnel; update the Telnyx webhook then. Cloudflare documents Quick Tunnels as testing/development tools with no uptime guarantee. For an event where reliability matters, configure a named tunnel with a stable hostname and test that exact setup beforehand. Do not put an interactive login challenge in front of the webhook.

For a named phone tunnel, route `/api/telnyx` on the Cloudflare hostname to `http://127.0.0.1:3001` (or the configured `WEBHOOK_PORT`). Save only the dedicated tunnel token in `.tools/cloudflare-tunnel.token` and run **Start-Phone-Tunnel.bat** as usual. Keep the token file private. The guest launcher continues to use its own Quick Tunnel.

The phone-only listener accepts signature-verified `POST /api/telnyx`. **Start-Guest-Link.bat** also enables the restricted guest routes described above. Neither launcher exposes the editor, host controls, exports, or arbitrary uploaded photos. Point the tunnel at the dedicated listener, never at the host port.

Telnyx calling charges and account channel limits still apply. This app does not make outbound calls. Callers should remain connected throughout the game; use the projected board to read the questions and answers.

Provider references: [Call Control setup](https://support.telnyx.com/en/articles/4374050-configuring-call-control-texml-applications-voice-api), [answering calls](https://developers.telnyx.com/api-reference/call-commands/answer-call), [gathering keypad input](https://developers.telnyx.com/api-reference/call-commands/gather-using-speak), [signed webhooks](https://developers.telnyx.com/docs/development/api-fundamentals/webhooks/receiving-webhooks), [Quick Tunnels](https://developers.cloudflare.com/tunnel/get-started/quick-tunnels/).

## Temporary event controls

Configure these private `.env` values in addition to the API key, verification key and phone number:

```dotenv
TELNYX_PHONE_NUMBER_ID=
TELNYX_GAME_CONNECTION_ID=
TELNYX_RESTORE_CONNECTION_ID=
TELNYX_WEBHOOK_ORIGIN=
```

The phone-number ID is the number's Telnyx resource ID. The game connection ID is the dedicated Voice API application's ID. The restore connection ID is the number's original connection/application ID. The two connection IDs must be different. Set the webhook origin to the phone tunnel's HTTPS address without a path. Keep the real identifiers in the private `.env` file.

1. Start PartyLine and its tunnel, then open a lobby.
2. Select **Unlock phone** at the top of the host website. Enter your host PIN and select **Connect phone**. Wait for **Phone connected** before inviting callers.
3. Play as many quizzes as you like while the program is running.
4. Press **Ctrl+C** in the launcher to shut down the program and restore the original phone routing.

After a power or network failure, restart the app to reconcile any saved phone routing. If status says **Action needed**, inspect the number assignment in Telnyx and use the recovery control in **Phone setup**.

**Restore-Phone-Number.bat** is an additional recovery control: it asks an already-running host to restore, or safely loads the event's saved ownership after acquiring the data lock. The scheduled helper `node --env-file-if-exists=.env scripts/restore-event.mjs` respects the configured cutoff; the BAT file intentionally requests immediate restoration. These controls never activate an event.

## Joining, answers and scoring

- Web guests join by link/QR; phone guests call the configured number. Both use the same leaderboard.
- No party code is required by default. Anyone calling during the open game can join. An optional lobby code can require callers to enter digits followed by `#`.
- The same caller number reconnects to the same player during a game. Anonymous callers cannot reliably recover identity after redialing.
- The host sees an unnamed caller's number and can replace it with a nickname. The projector and guest screens show only the last four digits until the host renames them. The full caller number stays in memory for the current run. After a restart, it returns when the caller redials.
- Answers map directly to the numbered tiles on the projected board (1 up to 4, depending on the question). Only the first valid answer in each question counts.
- The host moves on with the big **Next question** button (also on the board, or press **N** / **Page Down**, which most presentation clickers send). Next closes the current question and scores it if needed; on the last question it shows the final standings.
- Dropped out mid-game? Phone guests just call back from the same number. Web guests reopen the link on the same browser, or join again with **the same name** from any device once their old screen has been quiet for a few seconds. Score, streak and animal carry on.
- Correct answers earn **500–1,000 base points**, based on how early the server receives the answer, plus **100 points per previous consecutive correct answer**, capped at a 500-point streak bonus.
- Reaching **8 correct answers in a row** earns an additional **800-point Chanukah bonus** and a full-menorah celebration. It is awarded once per continuous streak; another bonus requires a reset followed by a new run of eight.
- Wrong or missing answers reset the streak. A question closes at its deadline or when the host reveals it early; scores are applied once.
- The final podium celebrates first, second and third place with their original cartoon animal mascots and gold, silver and bronze medals. Characters also react to fast correct answers and broken streaks, with animated fire for active streaks. Reduced-motion settings are respected.
- Phones stay quiet during play: no spoken "press 1, 2, 3" and no announcements after answers. Callers just press the number shown on the board.
- Many callers can play at once (up to 50 players in total). The app sends up to 16 phone commands in parallel and retries a command twice if Telnyx is briefly busy. A key pressed before the question prompt reaches a phone still counts; keys from an earlier question never do.
- Phone networks add variable delay, so speed scoring is approximate. Longer question timers are more forgiving.

## Choosing an animal

The shared character pool has **50 different creatures** (animals, birds and insects), so up to 50 people can play. Numbers 1–25 are Greek soldiers and 26–50 are Maccabees. Phone and web guests claim from the same pool; a claimed mascot stays reserved for that player throughout the game, including reconnects.

- Phone guests enter the animal number shown on the board, then press **#**. A taken or invalid choice asks them to try again.
- Web guests choose an available animal on their player screen.
- In the lobby, guests can join and pick an animal for as long as they like. The game starts only when the host presses **Start**.
- Guests who join after the game has started get the choice window from game settings (**20 to 60 seconds**, default 30). When it expires, the server assigns an available animal automatically. Retrying or reconnecting does not restart the clock.
- Pressing Start assigns any remaining animals immediately. Quiz answers then use the number keys, without `#`.

The original animal mascots wear playful Greek-soldier or Chashmonaim costumes. They react to fast correct answers and broken streaks, light menorah candles for their streaks, and celebrate on the medal podium. Reduced-motion preferences are respected.

## Photo questions

Upload a JPG, PNG, WebP or GIF in the quiz editor. Set the initial zoom and focal position to hide most of the picture. The editor shows the starting crop and full image side by side, with live zoom/focus adjustments. During the question, the image gradually zooms out; revealing the answer shows the whole image. Choose four answers and a correct answer as with any other question. Use your own photos or images you have permission to display.

## Your saved files

The app creates a private `data/` folder beside the program:

- `data/store.json`: game state, submissions and results.
- `data/uploads/`: local upload copies.

Use **Save quiz** in the workshop to write questions to **Quiz Questions**. Copy that folder for a quiz transfer. Keep the **data** folder in a separate backup if you also need past submissions and results. Stop the app before copying either folder.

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

Automated checks cover bilingual migration, shared web/phone scoring, reconnects, private-route restrictions, event recovery and QR generation. Local integration checks use simulated signed phone events; real provider calls and a public guest-device rehearsal remain separate setup checks.
