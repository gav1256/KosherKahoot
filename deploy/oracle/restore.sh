#!/usr/bin/env bash
# Loads a whole-site backup (from the old site's /api/admin/backup) into this server.
#   sudo bash /opt/kosherkahoot/deploy/oracle/restore.sh ~/party-quiz-backup.jsonl [--force]
set -euo pipefail
FILE="${1:?Give the backup file, e.g. ~/party-quiz-backup-2026-12-13.json}"
APP=/opt/kosherkahoot
DATA=/var/lib/kosherkahoot
install -o kosherkahoot -g kosherkahoot -m 600 "$FILE" "$DATA/import.json"
systemctl stop kosherkahoot
cd "$APP"
sudo -u kosherkahoot node --disable-warning=ExperimentalWarning --env-file=/etc/kosherkahoot.env host/restore.mjs "$DATA/import.json" ${2:-} || { systemctl start kosherkahoot; exit 1; }
rm -f "$DATA/import.json"
systemctl start kosherkahoot
echo "Restored and restarted."
