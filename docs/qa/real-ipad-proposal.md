# Proposal: a nightly run on real iPads and iPhones (roadmap B6)

Written 2026-12-17. A proposal only: nothing has been bought or signed up for. Prices were read from the vendors' public pages in December 2026 and should be checked again before buying.

## Why

Many kids play on an iPad or an iPhone. Since B1, QA opens every game in Playwright's WebKit at iPad and iPhone sizes, which already caught one real Safari-only bug (3D models blocked in the sandboxed frame). But Playwright's WebKit is not Mobile Safari: it runs on Linux with a software renderer, no real GPU, no iOS memory limit, no real touch. The failures it can't see are the ones kids would hit first on a tablet: a 3D game that runs at 8 frames a second on a real GPU, a tab that iOS reloads because the models use too much memory ("A problem repeatedly occurred"), a WebGL or audio difference, a touch that doesn't reach the game. The play signals (B2) and rollback (B3) catch these after kids hit them; a nightly run on real devices would catch them before.

## What it would test

Every night, on **one iPad and one iPhone** (a common, not new, model of each, for example an iPad 9th or 10th generation and an iPhone 13; current and previous iOS alternating weekly):

1. **The 9 reference games** (`games/reference`), as production builds served the way the app serves them (sandboxed frame, pinned CSP, the `pnpm qa --shipped` page).
2. **The 5 games kids played most that day** that have a new version, from the server's hosted bundles (`apps/web/.data/bundles/<game id>/<build id>/dist`). Game bundles hold no names or personal data (a game rule); only the built files leave the server.

For each game, about one minute on each device:

- **Loads and draws:** no page error or failed load within 10 s; a screenshot that isn't black or blank (the same check as the shipped check).
- **Frame rate on a real GPU:** median frames a second over 20 s of play, from the SDK's play signals; flag under 30, fail under 15. This is the frame-rate gate the software renderer can't give us (Stage 3 in `docs/RELIABILITY-PLAN.md`).
- **Survives memory:** the page isn't reloaded by iOS during the run.
- **Touch reaches the game:** a tap and a swipe on the touch controls move the hero (read from the test build's `window.__spark` state, so this part uses the test build).
- **Sound unlocks** after the first tap (no audio error).

Results go to a small report like `benchmark/FLAKE.md` (`benchmark/devices/<date>.md`, with the screenshots), and any failure on a kid's game is flagged in `/admin` next to the play signals. Nothing here fails a kid's build: it's a nightly safety net, not a gate.

**Size:** 14 games x 2 devices x about 1 minute = about 30 device minutes a night, 900 a month.

## Where to run it

Apple doesn't allow iOS in a normal cloud machine, so this needs a real-device cloud. The ones that allow automated Safari on real iPhones and iPads:

| Service                         | How it drives Safari                                                                          | Plan that fits                              | Cost a month                                   | Fit for us                                                             |
| ------------------------------- | --------------------------------------------------------------------------------------------- | ------------------------------------------- | ---------------------------------------------- | ---------------------------------------------------------------------- |
| **BrowserStack Automate**       | **Playwright on real iOS Safari** (since June 2025; iPhones and iPads), also Appium/WebDriver | Device Cloud or Desktop & Mobile, 1 at once | $199 / $175 (billed yearly), unlimited minutes | Best: reuses our Playwright QA code; no new dependency                 |
| TestMu AI (formerly LambdaTest) | Appium/WebDriver on real devices (Playwright on real iOS not listed)                          | Real Device Plus Automation, 1 at once      | $249 monthly, $199 billed yearly               | Works, but needs a second (WebDriver) driver                           |
| Sauce Labs                      | Appium/WebDriver                                                                              | Virtual & Real Devices, 1 at once           | $259 monthly, $209 billed yearly               | Same as TestMu AI                                                      |
| AWS Device Farm                 | Appium (web app tests), run from our own test package                                         | Pay as you go                               | $0.17 a device minute: about $155 for 900 min  | Cheapest to start (first 1,000 minutes free on trial), most setup work |
| TestingBot                      | Appium/WebDriver on real iPhones and iPads                                                    | Automated, 1 at once, 1,000 minutes         | $50 (its own comparison page)                  | Cheapest; WebDriver; smaller device list                               |

The Appium/WebDriver options can do everything above, but QA would need a second browser driver (WebdriverIO or similar, a new dependency) and the checks written twice. BrowserStack runs our existing Playwright code against a real device by changing where Playwright connects, so the nightly run is mostly a new entry point to the shipped check and the smoke layer. Its known gaps on real iOS: no Playwright console log capture and one browser context per session, so page errors are collected by a small listener on the page instead.

## Recommendation

**BrowserStack Automate, 1 parallel test, about $175-199 a month** (billed yearly; a month-to-month price wasn't listed, so ask at sign-up). Start with its free trial to prove the run, then decide. If the cost is too high for now, **AWS Device Farm pay as you go** (about $155 a month at this size, first 1,000 minutes free) is the fallback, at the cost of writing the checks for Appium.

Halving the size (iPad only, or reference games only) halves AWS's cost but not BrowserStack's, which is a flat price per parallel test.

## Setup steps (once the owners say yes)

1. **Owner:** start the BrowserStack trial (an account in the company's name); put `BROWSERSTACK_USERNAME` and `BROWSERSTACK_ACCESS_KEY` in GitHub's repository secrets. Check its data processing terms with the children's privacy lawyer (only game files leave us; no names, accounts or voice).
2. **Builder:** `pnpm qa:devices [--only id,id] [--devices ipad,iphone]`: builds the reference games (production and test builds), serves them as the shipped check does, and opens a BrowserStack Local tunnel so the real devices reach them without making anything public. Connects Playwright to BrowserStack's real-device endpoint for each device and runs the checks above; writes `benchmark/devices/<date>.md`.
3. **Builder:** kid games: a `pnpm export-games`-style step on the server packs the day's most-played new versions (built files only) for the nightly run to download. The internal server is behind Cloudflare Access, so the run fetches them with a service token rather than opening the site.
4. **Builder:** `.github/workflows/devices.yml`, a nightly GitHub Action (about 03:00 Pacific, when no one is testing) and a manual "run now" button; it never runs on pull requests, so a fork or a busy day can't spend minutes.
5. **Builder:** show the latest nightly result in `/admin` beside the play signals, and add a line to the chief of staff's brief when a game fails on a real device.
6. **After a month:** compare what the real devices caught against WebKit in QA and the play signals. If they caught nothing WebKit and the signals didn't, drop it or run it weekly.

## Sources

- BrowserStack: [Playwright on real iOS Safari, launch post](https://www.browserstack.com/blog/browserstack-launches-industry-first-playwright-testing-on-real-ios-devices-with-safari/), [Playwright iOS docs (Node.js)](https://www.browserstack.com/docs/automate/playwright/playwright-ios/nodejs), [Automate pricing](https://www.browserstack.com/pricing?product=automate)
- [TestMu AI (LambdaTest) pricing](https://www.testmuai.com/pricing.md)
- [Sauce Labs pricing](https://saucelabs.com/pricing)
- AWS: [Device Farm pricing](https://aws.amazon.com/device-farm/pricing), [web app tests](https://docs.aws.amazon.com/devicefarm/latest/developerguide/test-types-web-app-tests.html)
- [TestingBot's comparison with Sauce Labs](https://testingbot.com/saucelabs-alternative) (a competitor's page, prices checked by them on 2026-12-08)
