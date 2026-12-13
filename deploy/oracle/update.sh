#!/usr/bin/env bash
# Gets the newest code from GitHub and restarts the server. Data and settings stay.
#   sudo bash /opt/kosherkahoot/deploy/oracle/update.sh [branch]
set -euo pipefail
APP=/opt/kosherkahoot
BRANCH="${1:-$(git -C "$APP" rev-parse --abbrev-ref HEAD)}"
systemctl start kosherkahoot-backup.service || true   # a copy of today's data first
git -C "$APP" fetch --depth 1 origin "$BRANCH"
git -C "$APP" checkout -q -B "$BRANCH" FETCH_HEAD
cd "$APP" && npm ci --omit=dev --no-audit --no-fund
cp deploy/oracle/kosherkahoot.service deploy/oracle/kosherkahoot-backup.service deploy/oracle/kosherkahoot-backup.timer /etc/systemd/system/
systemctl daemon-reload
systemctl restart kosherkahoot
sleep 2
systemctl --no-pager --lines=5 status kosherkahoot
