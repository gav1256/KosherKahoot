#!/usr/bin/env bash
# Sets up the Party Quiz server on a fresh Ubuntu VM (Oracle Cloud Always Free, Ampere/arm64 or x86).
# Run on the VM:
#   curl -fsSL https://raw.githubusercontent.com/gav1256/KosherKahoot/<branch>/deploy/oracle/install.sh | sudo BRANCH=<branch> bash
# Safe to run again: it updates the code and keeps your settings and data.
set -euo pipefail
BRANCH="${BRANCH:-main}"
REPO="${REPO:-https://github.com/gav1256/KosherKahoot.git}"
APP=/opt/kosherkahoot
DATA=/var/lib/kosherkahoot

if [ "$(id -u)" -ne 0 ]; then echo "Run with sudo."; exit 1; fi
echo "== 1/6 System packages"
apt-get update -y
apt-get install -y ca-certificates curl git sqlite3

echo "== 2/6 Node.js 24"
# The server needs Node 22.13 or newer (built-in SQLite without a flag).
if ! command -v node >/dev/null || ! node -e 'const [a, b] = process.versions.node.split(".").map(Number); process.exit(a > 22 || (a === 22 && b >= 13) ? 0 : 1)'; then
  curl -fsSL https://deb.nodesource.com/setup_24.x | bash -
  apt-get install -y nodejs
fi
node -v

echo "== 3/6 App user and code ($BRANCH)"
id kosherkahoot >/dev/null 2>&1 || useradd --system --home "$DATA" --shell /usr/sbin/nologin kosherkahoot
mkdir -p "$DATA/data" "$DATA/backups"
chown -R kosherkahoot:kosherkahoot "$DATA"
if [ -d "$APP/.git" ]; then
  git -C "$APP" fetch --depth 1 origin "$BRANCH"
  git -C "$APP" checkout -q -B "$BRANCH" FETCH_HEAD
else
  git clone --depth 1 --branch "$BRANCH" "$REPO" "$APP"
fi
cd "$APP"
npm ci --omit=dev --no-audit --no-fund

echo "== 4/6 Settings (/etc/kosherkahoot.env)"
if [ ! -f /etc/kosherkahoot.env ]; then
  cp deploy/oracle/kosherkahoot.env.example /etc/kosherkahoot.env
  echo "   Made /etc/kosherkahoot.env from the example. Fill it in: sudo nano /etc/kosherkahoot.env"
fi
chown root:kosherkahoot /etc/kosherkahoot.env
chmod 640 /etc/kosherkahoot.env

echo "== 5/6 Services"
cp deploy/oracle/kosherkahoot.service deploy/oracle/kosherkahoot-backup.service deploy/oracle/kosherkahoot-backup.timer /etc/systemd/system/
systemctl daemon-reload
systemctl enable --now kosherkahoot-backup.timer
systemctl enable kosherkahoot
systemctl restart kosherkahoot
sleep 2
if curl -fsS -o /dev/null http://127.0.0.1:8787/api/pricing; then echo "   The server answers on http://127.0.0.1:8787"; else echo "   The server did not answer yet. Look: journalctl -u kosherkahoot -n 50"; fi

echo "== 6/6 cloudflared (Cloudflare Tunnel)"
if ! command -v cloudflared >/dev/null; then
  ARCH="$(dpkg --print-architecture)"
  curl -fsSL -o /tmp/cloudflared.deb "https://github.com/cloudflare/cloudflared/releases/latest/download/cloudflared-linux-${ARCH}.deb"
  dpkg -i /tmp/cloudflared.deb && rm -f /tmp/cloudflared.deb
fi
cloudflared --version
if systemctl is-active --quiet cloudflared; then echo "   The tunnel is running."
else echo "   Next: connect the tunnel with the command from the Cloudflare dashboard:  sudo cloudflared service install <token>"; fi
echo "Done."
