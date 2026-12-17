# Kid test: the day-of checklist

One kid, Matt's MacBook, Chrome, everything real (`pnpm kid-test`). Do the rehearsal (roadmap A10) with this same list first, with an adult playing the kid, a day or more before.

## The day before

- [ ] **Top up the Anthropic account** at console.anthropic.com, Plans & Billing (roadmap gate G1). Budget for one kid: one or two launches at about $1-2.50 each, changes at about $0.25, Pixel's chat in cents, so $20 covers the test with room to spare. "Your credit balance is too low" is an empty account and doesn't fix itself by waiting. "You have reached your specified API usage limits" is the monthly spend limit: raise it under Settings, Limits.
- [ ] **Ludo credits:** one kid's "Make my own" takes up to 34 (hero 18, land 4, three things 12). `pnpm kid-test` prints how many kids the balance covers; top up at app.ludo.ai if it says it's low.
- [ ] **Pull main:** `git checkout main && git pull`.
- [ ] **Keys** in `.env.kid-test` at the repo root (ignored by git): `SPARKPLAY_ANTHROPIC_API_KEY`, `OPENAI_API_KEY`, `LUDO_API_KEY`. The first run of `pnpm kid-test` makes the file if it's missing.
- [ ] **Install, build and check the keys:** `pnpm kid-test` (no `--quick`, so it installs and builds main). It checks Claude with one tiny request (this is what catches an account out of credit), OpenAI and Ludo for free, then starts the app. Fix any line marked ✗ before going on.
- [ ] **Voice files** (for the microphone button): `pnpm voice:model` once, if `apps/web/public/voice/` is empty.
- [ ] **Make the parent account and the kid** in Chrome at http://localhost:3000/parent (consent box, then add the kid under Kids). Use a first name or a nickname only.
- [ ] **Run the rehearsal end to end** as the kid would: talk to Pixel, "Make my own" hero and world, build, play, ask for one change. Write it up like `benchmark/results/rehearsal-*` (time to live, cost, Tripo or Ludo credits, anything odd).

## On the day

- [ ] **Chrome, not Safari.** 3D games don't load in Safari until the lockdown fix merges (roadmap B1). Close other heavy apps; plug the MacBook in.
- [ ] **Start the app:** `pnpm kid-test --quick` (skips install and build when main hasn't changed since the last build; it rebuilds anyway if the build is older than the last commit). Wait for every key to show ✓.
- [ ] **Note the start time** (Pacific): the report starts from it.
- [ ] **Open http://localhost:3000**, sign in as the parent, pick the kid, and hand over the laptop.
- [ ] **Stay hands-off.** Write down, with the time: where the kid hesitated, what they said they wanted that the app didn't offer, waits that felt long, and anything they found funny or boring. These are what the report can't see.
- [ ] **If something breaks:** let the kid say what they expected first, then help. The server log is `apps/web/.data/logs/web.log`. A failed build offers "Try again", which rebuilds exactly what failed.

## Right after

- [ ] **Open `/admin/report`** (any signed-in parent counts as an admin in a kid test), set the start time, and download the Markdown. Look at:
  - **Summary:** builds passed, the wait for a build (median and longest), wins and losses, errors, safety events, AI cost.
  - **Speed:** the slowest taps and page openings on the MacBook.
  - **Play signals:** per game version, load failures, time to first frame, frame rate, quits within 20 s and no progress for 60 s.
  - **Rescue:** whether a launch needed the rescue, which step saved it, and whether the full idea finished in the background (shown once that report section merges).
  - **The kid's section:** the chat with Pixel, each build with QA's reasons for any failure, play, voice and errors.
- [ ] **Safety:** check `/admin` for any safety flag from the session, and act on a wellbeing flag the same day.
- [ ] **Server speed:** `pnpm perf --since 2h` for freezes while builds ran.
- [ ] **Export the games:** `pnpm export-games --with-models --out kid-test-<date>.tar.gz` (no names, emails or ages; never commit it). It feeds the QA flake run and the failure sort (`benchmark/FAILURES.md`).
- [ ] **Hand the findings over:** the downloaded report, your notes and the export go to the orchestrator thread, which turns them into Phase A follow-ups (`docs/ROADMAP.md`).

## The internal server

The kid test runs on the MacBook, so the server isn't needed. To keep it in step after merges, run `deploy/update.sh` on it (`docs/hosting.md`) and add any new settings to `/etc/sparkplay.env`.
