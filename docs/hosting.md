# Internal hosting: one server for the owners

A private copy of Sparkplay that only Matt and Tyler can reach, so both can see the admin pages and play the games. It is not the launch setup: at launch the web app moves to Vercel with a hosted database, object storage for games and a separate build machine (`PLANNING.md`, Hosting).

**What it is:** one DigitalOcean server running the whole app as it runs locally (database, built games and pictures on its disk; builds and QA on the same machine), reached only through Cloudflare Tunnel, with Cloudflare Access letting in only the owners' emails.

**Why not Vercel yet:** builds take 4-14 minutes inside the web server (longer than Vercel allows), the app saves its database and games to local folders (Vercel keeps no files between requests), QA needs Chromium and a network-cut-off sandbox, and Vercel's free Hobby plan is for non-commercial use.

**Cost:** about $24 a month (2 CPUs, 4 GB) or $48 (4 CPUs, 8 GB), plus AI use. Cloudflare Tunnel and Access are free for a few users. Check current prices when signing up.

**Live since 2026-11-25:** https://sparkplay.shorely.tech (server `sparkplay-internal`, 146.190.170.106, DigitalOcean project "Sparkplay Internal Hosting", San Francisco, 2 CPUs / 4 GB; Cloudflare tunnel `sparkplay`; Access policy "Sparkplay Emails"). The steps below are how it was set up, for rebuilding it.

The files are in `deploy/`: `setup.sh` (one-time setup), `update.sh` (pull main and restart), `sparkplay.service` (keeps the app running) and `sparkplay.env.example` (the settings, copied to `/etc/sparkplay.env` on the server).

## 1. Create the server

In DigitalOcean: **Create → Droplets**, a US region (New York or San Francisco), **Ubuntu 24.04**, Basic, 2 CPUs / 4 GB (or 4 CPUs / 8 GB for two builds at once), and add your SSH key. Optional: turn on weekly backups (about 20% of the server's price). Note its IP address.

## 2. Get the code onto it

Log in and make the app's user and a read-only key for GitHub:

```bash
ssh root@<server-ip>
```

```bash
adduser --disabled-password --gecos "" sparkplay
```

```bash
sudo -u sparkplay bash -c 'ssh-keygen -t ed25519 -N "" -f ~/.ssh/id_ed25519 && ssh-keyscan github.com >> ~/.ssh/known_hosts && cat ~/.ssh/id_ed25519.pub'
```

Copy the line it prints. On GitHub, open the repo's **Settings → Deploy keys → Add deploy key**, paste it, name it "internal server" and leave **Allow write access** off. Then clone:

```bash
sudo -u sparkplay git clone git@github.com:matthewsshore/sparkplay.git /home/sparkplay/sparkplay
```

## 3. Run the setup

```bash
bash /home/sparkplay/sparkplay/deploy/setup.sh
```

It takes about 10 minutes. It installs Node 24, pnpm and Chromium and WebKit (Safari) for QA, adds 4 GB of swap, lets the build sandbox cut off the network, turns on a firewall that allows only SSH, builds everything, starts the app on `127.0.0.1:3000` (not reachable from outside) and installs `cloudflared`.

Then fill in the settings and restart:

```bash
nano /etc/sparkplay.env
```

```bash
systemctl restart sparkplay
```

Set at least `SPARKPLAY_ADMIN_EMAILS` (both owners' emails) and `SPARKPLAY_ANTHROPIC_API_KEY`. Without a key, remove the two `=real` lines to use the free fake builder and scripted Pixel. Check it answers:

```bash
curl -I http://127.0.0.1:3000
```

## 4. Connect the tunnel

In the Cloudflare dashboard: **Zero Trust → Networks → Tunnels → Create a tunnel → Cloudflared**, name it `sparkplay`. Pick **Debian** as the operating system, copy the **Install as service** line (`sudo cloudflared service install <token>`) with its copy button and run it on the server (cloudflared is already installed). Never paste the token anywhere else. The tunnel's overview should then show one replica and **Healthy**.

Then **Add route → Published application**: subdomain `sparkplay`, your domain, service URL `http://localhost:3000`. From this moment the app is public, so do step 5 straight away (or `systemctl stop cloudflared` until it's done).

## 5. Let only the owners in

First turn on email codes: **Zero Trust → Settings → Authentication** (or **Integrations → Identity providers**) → **Add new → One-time PIN**. Without it, Access only offers "sign in with Cloudflare", which works only for people with a Cloudflare account.

Then **Zero Trust → Access → Applications → Add an application → Self-hosted and private**. Destination: a **public hostname**, subdomain `sparkplay`, your domain, empty path. Add a policy: action **Allow**, include **Emails** (press Enter after each email). Under **Login methods**, use **One-time PIN**. **Save** the application: nothing is protected until it's saved.

Check in a private window: the address should show a Cloudflare page asking for an email and a code before the app.

**Let the games through (needed, or every game is a black screen).** Games run in a sandboxed frame with no origin of their own, so when a game loads its own code and files the browser sends no cookies, and Access turns those requests away: the game page opens but stays black (2026-12-03). Add a second application for the games' files only: **Add an application → Self-hosted and private**, public hostname `sparkplay` on your domain, path `bundles`, and a policy with action **Bypass**, include **Everyone**. Access uses the most specific path, so the rest of the app stays locked. Game files have long random addresses, hold no personal information, and are the files a public game link will serve anyway. To check: open a game in the app; in Chrome's developer console a blocked game shows errors about origin `null` and `cloudflareaccess.com`.

Do this before sharing the link: the app's sign-in is still the dev stub (`SPARKPLAY_DEV_AUTH=1`: any email, no password), so Access is the only lock.

Open `https://sparkplay.<your-domain>`, enter the code Cloudflare emails you, then sign in to the app with an email in `SPARKPLAY_ADMIN_EMAILS` to see `/admin`.

## Day to day

- **Update to the latest main** (stops builds in progress, so pick a quiet moment):

  ```bash
  bash /home/sparkplay/sparkplay/deploy/update.sh
  ```

- **Logs:** `tail -f /home/sparkplay/sparkplay/apps/web/.data/logs/web.log` (rotated weekly). Service status: `systemctl status sparkplay`.
- **Speed:** the log has `[perf]` lines (every request's time, freezes, a health line a minute). Sum them up with `cd /home/sparkplay/sparkplay && sudo -u sparkplay pnpm perf --since 1d` (last week's log: add `--log apps/web/.data/logs/web.log.1.gz`). What the kids felt (tap and page times on their devices) is in the kid-test report at `/admin/report`. `SPARKPLAY_PERF_LOG=off` in `/etc/sparkplay.env` turns the log lines off.
- **Data** lives in `/home/sparkplay/sparkplay/apps/web/.data/` (database, games, world pictures). It starts empty; local dev data is not copied. Back it up by copying that folder, or with DigitalOcean backups.
- **Kids' games for testing:** `cd /home/sparkplay/sparkplay && sudo -u sparkplay pnpm export-games` packs every game kids made (Pixel conversations, specs, builds with QA reports, the games' files; no names, emails or ages) into `sparkplay-games-<date>.tar.gz` (add `--with-models` for the 3D art, about 10 MB more a game). Copy it to your computer with `scp root@146.190.170.106:/home/sparkplay/sparkplay/sparkplay-games-*.tar.gz .` and delete it on the server afterwards. Safe while the app runs (it reads a copy of the database).
- **Wellbeing flags:** when Pixel flags something a kid said about their safety, every `/admin` page shows a red alert until it is marked reviewed under Moderation → Wellbeing, and the log gets a `[wellbeing]` line. `SPARKPLAY_WELLBEING_EMAIL=on` with `SPARKPLAY_WELLBEING_EMAIL_TO`, `_URL`, `_TOKEN` and `_FROM` (see `sparkplay.env.example`) also emails the trust-and-safety owner at once, with no details about the child. Parents are never alerted automatically.
- **Change a setting:** edit `/etc/sparkplay.env`, then `systemctl restart sparkplay`.
- **Bigger server:** resize the droplet in DigitalOcean (data stays), then set `SPARKPLAY_BUILD_CONCURRENCY=2`.
