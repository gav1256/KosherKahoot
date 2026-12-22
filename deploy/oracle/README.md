# Run KavPop! on an Oracle Cloud free VM with Cloudflare Tunnel

The same site that runs on Cloudflare Workers today (`cloud/*.mjs`) runs here on
plain Node (`host/server.mjs`). Each game and the site data are SQLite files in
`/var/lib/kosherkahoot/data`, backed up every night. Cloudflare Tunnel brings
`https://quiz.<your domain>` to the VM, so the VM needs **no open web ports**.

| Part | On Cloudflare Workers | On the VM |
| --- | --- | --- |
| Pages, accounts, games, phone line, PayPal | `cloud/worker.mjs` + Durable Objects | the same files, run by `host/server.mjs` |
| Saved data | Durable Object storage | `/var/lib/kosherkahoot/data/*/*.sqlite` |
| Live screens (websockets), question timers | Durable Objects | `host/runtime.mjs` |
| Auto-translation | Google Translate (`GOOGLE_TRANSLATE_API_KEY` secret), off without it | Google Translate API key, off without it |
| Backups | none | every night 04:00, last 14 days in `/var/lib/kosherkahoot/backups` |

## 1. Make the Oracle VM (about 15 minutes)

1. Sign up at <https://www.oracle.com/cloud/free/>. Pick a **home region** near
   you (for example *Israel Central (Jerusalem)* or *Germany Central (Frankfurt)*).
   It can't be changed later, and free VMs only run in the home region.
2. Menu **Compute → Instances → Create instance**.
   - **Image:** Canonical Ubuntu 24.04.
   - **Shape:** Ampere `VM.Standard.A1.Flex`, 2 OCPU and 12 GB memory (free up to
     4 OCPU / 24 GB). If it says *out of capacity*, try another availability
     domain, try again later, or pick `VM.Standard.E2.1.Micro` (also free, 1 GB,
     enough for this site).
   - **Networking:** create a new virtual cloud network with a public subnet and
     *Assign a public IPv4 address*.
   - **SSH keys:** *Generate a key pair for me* → **Save private key**.
   - Create. Copy the **Public IP address** when it shows *Running*.
3. Optional but recommended: **upgrade the account to Pay As You Go** (Billing →
   Upgrade). Always Free things stay free, and Oracle stops reclaiming free VMs that look idle
   (a quiz site is idle most of the week).

## 2. Connect and install (5 minutes)

In Windows **PowerShell** (change the key file name and IP):

```powershell
$key = "$HOME\Downloads\ssh-key-2026-12-13.key"
icacls $key /inheritance:r /grant:r "$($env:USERNAME):(R)"
ssh -i $key ubuntu@<public IP>
```

On the VM:

```bash
curl -fsSL https://raw.githubusercontent.com/gav1256/KosherKahoot/claude/project-thread-xfln8z/deploy/oracle/install.sh | sudo BRANCH=claude/project-thread-xfln8z bash
```

It installs Node 24, the site (in `/opt/kosherkahoot`), the services and
`cloudflared`, and ends with *The server answers on http://127.0.0.1:8787*.

## 3. Settings (secrets stay on the VM)

```bash
sudo nano /etc/kosherkahoot.env
```

- **Telnyx:** copy the 6 `TELNYX_...` lines from the `.env` file in the Windows
  portable folder.
- **PayPal:** the sandbox Client ID and Secret from developer.paypal.com (leave
  `PAYPAL_ENV` empty until you want real payments).
- **Translation:** `GOOGLE_TRANSLATE_API_KEY` = a Google Cloud API key whose
  project has *Cloud Translation API* enabled (and billing turned on; the first
  500,000 characters a month are free). If the key has API restrictions, allow
  *Cloud Translation API*.

Save (Ctrl+O, Enter, Ctrl+X), then `sudo systemctl restart kosherkahoot`.

## 4. Cloudflare Tunnel (5 minutes)

1. Cloudflare dashboard → **Zero Trust → Networks → Tunnels → Create a tunnel**
   → *Cloudflared* → name it `kosherkahoot`.
2. Choose *Debian* and *arm64* (or *64-bit* for the E2 Micro). Copy only the line
   `sudo cloudflared service install eyJ...` and run it on the VM.
3. **Public hostname:** subdomain `quiz`, your domain (e.g. `gematriaconnect.com`),
   service **HTTP** `localhost:8787`. Save.

Open `https://quiz.<your domain>/`: the site is up, with an empty Rosenthal game.

## 5. Move the games over from Cloudflare

1. On the old site, sign in with the site password, then open
   `https://kosherkahoot.nb-jobs.workers.dev/api/admin/backup`. It downloads
   `party-quiz-backup-<date>.jsonl`: every game, account, sent question, order and picture.
2. In PowerShell: `scp -i $key $HOME\Downloads\party-quiz-backup-*.jsonl ubuntu@<public IP>:~/`
3. On the VM: `sudo bash /opt/kosherkahoot/deploy/oracle/restore.sh ~/party-quiz-backup-<date>.jsonl --force`
   (`--force` replaces the empty game the new site made on its first visit).

Sign-ins keep working, because the backup includes the site's cookie key.

## 6. Move the phone number (when no game is running)

On the new site: **Admin → Phone line → Online**. Telnyx now sends calls to
`https://quiz.<your domain>/api/telnyx`. To go back, press the same button on
the old site. Only one place gets calls at a time.

Keep the Cloudflare Worker for a week as a fallback, then delete it.

## Everyday commands (on the VM)

| What | Command |
| --- | --- |
| Is it running? | `systemctl status kosherkahoot cloudflared` |
| Latest log lines | `journalctl -u kosherkahoot -n 50` |
| Get new code from GitHub | `sudo bash /opt/kosherkahoot/deploy/oracle/update.sh` |
| Back up now | `sudo systemctl start kosherkahoot-backup` |
| Copy backups to your PC (PowerShell) | `scp -r -i $key ubuntu@<IP>:/var/lib/kosherkahoot/backups .` |

## Try it on your own PC first

Double-click `Start-Server-Preview.bat` in the repository folder (needs Node.js
22.13 or newer). It runs the same server at <http://localhost:8787> with its data
in `host-data\`. Settings can go in a `.env.server` file next to it (same lines as
above). Phone calls need the public address, so they only work on the VM.
