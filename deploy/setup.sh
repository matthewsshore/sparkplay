#!/usr/bin/env bash
# One-time setup of the internal Sparkplay server (Ubuntu 24.04, run as root).
# Expects the repo cloned at /home/sparkplay/sparkplay by the `sparkplay` user (docs/hosting.md).
# Safe to run again.
set -euo pipefail

APP_USER=sparkplay
REPO=/home/$APP_USER/sparkplay
ENV_FILE=/etc/sparkplay.env
PNPM_VERSION=10.20.0

[ "$(id -u)" -eq 0 ] || { echo "Run as root."; exit 1; }
[ -d "$REPO/.git" ] || { echo "Clone the repo to $REPO first (docs/hosting.md)."; exit 1; }
as_app() { sudo -u "$APP_USER" -H bash -lc "cd $REPO && $*"; }

echo "== System packages"
apt-get update -q
apt-get install -y -q git curl ca-certificates gnupg python3 ufw

echo "== Swap (4 GB), so builds and QA's browser fit on a small server"
if ! swapon --show | grep -q .; then
  fallocate -l 4G /swapfile && chmod 600 /swapfile && mkswap /swapfile && swapon /swapfile
  grep -q '^/swapfile' /etc/fstab || echo '/swapfile none swap sw 0 0' >> /etc/fstab
fi

echo "== Let the build sandbox cut off the network (unshare -rn needs user namespaces)"
echo 'kernel.apparmor_restrict_unprivileged_userns=0' > /etc/sysctl.d/60-sparkplay-userns.conf
sysctl -q --system

echo "== Node 24 and pnpm $PNPM_VERSION"
if ! node --version 2>/dev/null | grep -q '^v24'; then
  curl -fsSL https://deb.nodesource.com/setup_24.x | bash -
  apt-get install -y -q nodejs
fi
npm install -g -q "pnpm@$PNPM_VERSION"

echo "== Firewall: SSH only (the app is reached through Cloudflare Tunnel)"
ufw allow OpenSSH >/dev/null
ufw --force enable >/dev/null

echo "== Settings file"
if [ ! -f "$ENV_FILE" ]; then
  cp "$REPO/deploy/sparkplay.env.example" "$ENV_FILE"
  echo "   Created $ENV_FILE: fill in the keys and emails, then: systemctl restart sparkplay"
fi
chown root:root "$ENV_FILE" && chmod 600 "$ENV_FILE"

echo "== Install, browser for QA, build"
as_app "pnpm install --frozen-lockfile"
"$REPO/packages/qa/node_modules/.bin/playwright" install-deps chromium webkit
as_app "cd packages/qa && pnpm exec playwright install chromium webkit"
as_app "pnpm build"
as_app "node scripts/voice-model.ts --if-missing"
as_app "mkdir -p apps/web/.data/logs"

echo "== Log rotation (weekly, 4 kept)"
cat > /etc/logrotate.d/sparkplay <<LOG
$REPO/apps/web/.data/logs/web.log {
  weekly
  rotate 4
  compress
  missingok
  notifempty
  copytruncate
}
LOG

echo "== Service"
cp "$REPO/deploy/sparkplay.service" /etc/systemd/system/sparkplay.service
systemctl daemon-reload
systemctl enable --now sparkplay
systemctl restart sparkplay

echo "== cloudflared"
if ! command -v cloudflared >/dev/null; then
  mkdir -p --mode=0755 /usr/share/keyrings
  curl -fsSL https://pkg.cloudflare.com/cloudflare-main.gpg -o /usr/share/keyrings/cloudflare-main.gpg
  echo 'deb [signed-by=/usr/share/keyrings/cloudflare-main.gpg] https://pkg.cloudflare.com/cloudflared any main' \
    > /etc/apt/sources.list.d/cloudflared.list
  apt-get update -q && apt-get install -y -q cloudflared
fi

echo
echo "Done. The app runs at http://127.0.0.1:3000 on this server (check: curl -I localhost:3000)."
echo "Next: connect the Cloudflare tunnel and Access (docs/hosting.md, steps 4 and 5)."
