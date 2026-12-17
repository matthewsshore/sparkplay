#!/usr/bin/env bash
# Update the internal server to the latest main and restart (run as root).
# Restarting stops builds in progress; run it when nobody is building.
set -euo pipefail
APP_USER=sparkplay
REPO=/home/$APP_USER/sparkplay
as_app() { sudo -u "$APP_USER" -H bash -lc "cd $REPO && $*"; }

as_app "git fetch -q origin main && git checkout -q main && git merge -q --ff-only origin/main"
as_app "pnpm install --frozen-lockfile"
# WebKit: the builder also checks each game in Safari (its system libraries: `playwright install-deps webkit`, once, as root).
"$REPO/packages/qa/node_modules/.bin/playwright" install-deps webkit >/dev/null
as_app "cd packages/qa && pnpm exec playwright install chromium webkit"
as_app "pnpm build"
as_app "node scripts/voice-model.ts --if-missing"
cp "$REPO/deploy/sparkplay.service" /etc/systemd/system/sparkplay.service
systemctl daemon-reload
systemctl restart sparkplay
echo "Updated to $(as_app 'git log -1 --format="%h %s"')"
