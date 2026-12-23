/**
 * The main flows in a real browser against the built app: a parent signs in and adds a kid;
 * the kid makes a game with Pixel's picture cards, answers the Game Director's question, builds
 * it, changes something and goes back a version; a parent approves a launch; an admin sees the
 * build and safety event.
 */
import { chromium, type Browser, type BrowserContext, type Page } from 'playwright';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startApp, type AppServer } from './server';

let app: AppServer;
let browser: Browser;
beforeAll(async () => {
  [app, browser] = await Promise.all([startApp(), chromium.launch()]);
});
afterAll(async () => {
  await browser?.close();
  await app?.stop();
});

/** A fresh browser (cookies) on a phone-sized screen, collecting page errors. */
async function phone(): Promise<{ context: BrowserContext; page: Page; errors: string[] }> {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const page = await context.newPage();
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.setDefaultTimeout(20_000);
  return { context, page, errors };
}

/** The same, on a laptop-sized screen (computers are the main platform). */
async function laptop(): Promise<{ context: BrowserContext; page: Page; errors: string[] }> {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.setDefaultTimeout(20_000);
  return { context, page, errors };
}

async function signUpFamily(page: Page, email: string, kid: string, age: string) {
  await page.goto(`${app.url}/parent`);
  await page.fill('input[name=email]', email);
  await page.click('button:has-text("Sign in")');
  await page.check('input[name=consent]');
  await page.click('button:has-text("Continue")');
  await page.waitForSelector('text=Needs your OK');
  await page.goto(`${app.url}/parent/kids`);
  await page.fill('input[name=name]', kid);
  await page.selectOption('select[name=age]', age);
  await page.click('button:has-text("Add a kid")');
  await page.waitForSelector(`li:has-text("${kid}")`);
}

/**
 * Taps a journey card. Right after a tap moves to the next step, the journey ignores taps for a
 * moment (the rest of a double tap), so a test waits for that like a kid reading the question.
 */
async function tap(page: Page, selector: string) {
  await page.waitForSelector('[data-testid=journey]:not([data-settling])');
  await page.click(selector);
}

async function say(page: Page, text: string, waitFor: string) {
  await page.fill('#message', text);
  await page.click('button[aria-label="Send"]');
  await page.waitForSelector(`li:has-text("${waitFor}")`);
}

/** "Looks good!", the Game Director's question, then the game card's "Build my game!". */
async function buildIt(page: Page) {
  await page.click('button:has-text("Looks good!")');
  await page.waitForSelector('[data-testid=director-asks]');
  await page.click('[data-testid=director-asks] button:has-text("Just right")');
  await page.waitForSelector('[data-testid=game-card]');
  await page.click('button:has-text("Build my game!")');
}

/** Waits for a built game to draw inside its sandboxed frame. */
async function gameRuns(page: Page): Promise<string> {
  const frame = await page.waitForSelector('iframe[sandbox="allow-scripts"]');
  const src = (await frame.getAttribute('src')) ?? '';
  const content = await frame.contentFrame();
  await content!.waitForSelector('canvas', { timeout: 30_000 });
  return src;
}

describe('kid flow', () => {
  it('make a game by talking and tapping, build it, change it, go back', async () => {
    const { context, page, errors } = await phone();
    await signUpFamily(page, 'family@example.test', 'Ari', '7');

    await page.goto(app.url);
    await page.click('button:has-text("Ari")');
    await page.waitForSelector('text=Welcome back, Ari');
    await page.click('button:has-text("Create a game")');
    // Pixel asks one open question, the same at every age.
    await page.waitForSelector('text=Tell me a little bit about the game you want to play!');
    // Pre-readers can have Pixel's questions read aloud.
    await page.click('button:has-text("Listen") >> nth=0');
    await page.waitForSelector('button[aria-pressed="true"], button:has-text("Listen")');
    await page.fill('#idea', 'a chick that flies');
    await page.click('button[aria-label="Tell Pixel"]');
    // The kind of game is in the kid's words, so Pixel asks the look next, with a gallery.
    await page.waitForSelector('[data-testid=journey] >> text=What should it look like');
    // Each style shows the same little scene drawn in it.
    expect(
      await page.locator('[data-testid=journey] img[src="/cards/style--toy.jpg"]').count(),
    ).toBe(1);
    // The last look is a flat (2D) game, with its own picture.
    expect(
      await page
        .locator('[data-testid=journey] button:has-text("Flat, like a drawing")')
        .locator('img[src="/cards/style--flat.jpg"]')
        .count(),
    ).toBe(1);
    await tap(page, '[data-testid=journey] button:has-text("Toys and clay")');
    await page.waitForSelector('text=How do you win?');
    await tap(page, '[data-testid=journey] button:has-text("Collect stars")');
    await page.waitForSelector('text=How many stars?');
    await tap(page, '[data-testid=counts] button:has-text("10")');
    // The chick the kid named: the gallery opens on our chick, to check it.
    await page.waitForSelector('text=Who are you?');
    expect(await page.locator('[data-testid=journey] li >> nth=0').textContent()).toContain(
      'Chick',
    );
    await tap(page, '[data-testid=journey] button:has-text("Chick")');
    await page.waitForSelector('text=What world are you in?');
    await tap(page, '[data-testid=journey] button:has-text("Up in the clouds")');
    // Nobody said a danger, so Pixel asks: pick one, then "That's it".
    await page.waitForSelector('text=Anything to watch out for?');
    await tap(page, '[data-testid=journey] button:has-text("Meteors")');
    await tap(page, 'button:has-text("That\'s it!")');
    const ready = await (await page.waitForSelector('[data-testid=ready]')).textContent();
    expect(ready).toContain("Chick's Sky Adventure");
    // Pixel filled in the controls from the kind of game.
    expect(ready).toContain('Controls: tap');
    // The cards picked a danger that belongs in the clouds.
    expect(ready).toContain('meteor');

    // No sneak peek: the Game Director asks one thing, then Build makes the real game.
    await buildIt(page);
    await page.waitForSelector("text=Chick's Sky Adventure is live!", { timeout: 30_000 });
    await page.click('a:has-text("Play it")');
    await page.waitForSelector('[data-testid=tweak-card]');
    await page.click('main a[href$="/game"]'); // The Play button (the sidebar's "Sparkplay" also says play)
    // Games load from their own origin.
    expect(await gameRuns(page)).toMatch(/^http:\/\/127\.0\.0\.1:\d+\/bundles\//);
    await page.click('a[aria-label="Close the game"]');

    // Tap a suggestion: Pixel proposes a small change, the kid says yes, it builds.
    await page.click('[data-testid=suggestions] button:has-text("Spooky music")');
    const pending = await page.waitForSelector('[data-testid=pending-edit]');
    expect(await pending.textContent()).toContain('Small change');
    await page.click('button:has-text("Yes, do it!")');
    await page.waitForSelector('[data-testid=change-done]', { timeout: 30_000 });
    await page.click('a[aria-label="Back to the game"]');
    expect(await page.textContent('[data-testid=current-version]')).toContain(
      'Version 2 · Changed: Spooky music',
    );

    await page.click('button:has-text("Undo")');
    await page.waitForSelector('[data-testid=current-version]:has-text("Went back to version 1")');

    // A big change becomes a new game that brings the hero along.
    await page.fill('#change', 'make it a racing game');
    await page.click('button[aria-label="Ask Pixel"]');
    const offer = await page.waitForSelector('[data-testid=new-game-offer]');
    expect(await offer.textContent()).toContain('Bring these with you');
    await page.click('button:has-text("Start the new game")');
    await page.waitForURL(/\/games\/[0-9a-f-]{36}/);
    // The new game starts from the kid's words, on the journey.
    await page.waitForSelector('[data-testid=journey]');

    await page.goto(`${app.url}/games`);
    expect(await page.textContent('main')).toContain("Chick's Sky Adventure");
    expect(errors).toEqual([]);
    await context.close();
  });

  it("a kid can't open another family's game", async () => {
    const owner = await phone();
    await signUpFamily(owner.page, 'owner@example.test', 'Bo', '9');
    await owner.page.goto(app.url);
    await owner.page.click('button:has-text("Bo")');
    await owner.page.click('button:has-text("Create a game")');
    await owner.page.waitForURL(/\/games\/[0-9a-f-]{36}$/);
    const gameUrl = owner.page.url();

    const other = await phone();
    await signUpFamily(other.page, 'other@example.test', 'Cy', '9');
    await other.page.goto(app.url);
    await other.page.click('button:has-text("Cy")');
    await other.page.waitForSelector('text=Welcome back, Cy');
    await other.page.goto(gameUrl);
    await other.page.waitForURL(/\/games$/);
    await owner.context.close();
    await other.context.close();
  });
});

describe('on a computer', () => {
  it('a kid makes up their own hero and world: says each, picks pictures, and the plan shows them', async () => {
    const { context, page, errors } = await phone();
    await signUpFamily(page, 'own@example.test', 'Ivy', '7');
    await page.goto(app.url);
    await page.click('button:has-text("Ivy")');
    await page.click('button:has-text("Create a game")');
    await page.fill('#idea', 'a flying game');
    await page.click('button[aria-label="Tell Pixel"]');
    await tap(page, '[data-testid=journey] button:has-text("Cartoon")');
    await page.waitForSelector('text=How do you win?');
    await tap(page, '[data-testid=journey] button:has-text("Collect stars")');
    await tap(page, '[data-testid=counts] button:has-text("10")');
    // "Make my own" under the gallery: say the hero, then pick one of the pictures Pixel draws.
    await page.fill('#own-words', 'a purple cloud dragon');
    await page.click('button[aria-label="Make it"]');
    await page.waitForSelector('[data-testid=made] img[alt="Picture 1 of your hero"]', {
      timeout: 20_000,
    });
    await page.click('[data-testid=made] button:has(img[alt="Picture 2 of your hero"])');
    // The world too: say it under the gallery, then pick a picture of it.
    await page.waitForSelector('text=What world are you in?');
    await page.fill('#own-words', 'a rainbow candy castle');
    await page.click('button[aria-label="Make it"]');
    await page.waitForSelector('[data-testid=made] img[alt="Picture 1 of your world"]', {
      timeout: 20_000,
    });
    await page.click('[data-testid=made] button:has(img[alt="Picture 1 of your world"])');
    await page.waitForSelector('text=Anything to watch out for?');
    await tap(page, '[data-testid=journey] button:has-text("No dangers")');
    await tap(page, 'button:has-text("That\'s it!")');
    const ready = await (await page.waitForSelector('[data-testid=ready]')).textContent();
    expect(ready).toContain('purple cloud dragon');
    expect(await page.locator('[data-testid=ready] img[alt="Your world"]').count()).toBe(1);
    expect(await page.locator('[data-testid=ready] img[src*="/made/"]').count()).toBeGreaterThan(0);
    expect(errors).toEqual([]);
    await context.close();
  });

  it('uses the wide layout through the whole flow, and games say which keys to press', async () => {
    const { context, page, errors } = await laptop();
    await signUpFamily(page, 'laptop@example.test', 'Eli', '7');
    await page.goto(app.url);
    await page.click('button:has-text("Eli")');
    await page.waitForSelector('text=Welcome back, Eli');
    // The sidebar replaces the bottom nav.
    expect(await page.locator('aside nav[aria-label="Main"]').isVisible()).toBe(true);
    expect(await page.locator('nav.sticky[aria-label="Main"]').isVisible()).toBe(false);

    await page.click('button:has-text("Create a game")');
    await page.waitForSelector('[data-testid=journey]');
    // Kids can also just talk to Pixel.
    await page.click('a:has-text("Tell Pixel more")');
    await page.waitForSelector('text=Tell me a little bit about the game you want to play!');
    // The game plan sits beside the chat, not above it.
    const plan = (await page.locator('[data-testid=game-plan]').boundingBox())!;
    const box = (await page.locator('#message').boundingBox())!;
    expect(plan.x).toBeGreaterThan(box.x + box.width);
    await say(page, 'a dragon that flies in the sky', 'What should it look like');
    await say(page, 'collect stars and dodge clouds', 'dodge clouds');
    // Back to the journey: the look, then pictures of the dragon, then the world.
    await page.goto(page.url().replace(/\?.*$/, ''));
    await tap(page, '[data-testid=journey] button:has-text("Cartoon")');
    // The dragon the kid named isn't one we have ready: Pixel draws it for them to pick,
    // without asking again.
    await page.waitForSelector('[data-testid=made] img[alt="Picture 1 of your hero"]', {
      timeout: 20_000,
    });
    await page.click('[data-testid=made] button:has(img[alt="Picture 1 of your hero"])');
    await page.waitForSelector('text=What world are you in?');
    await tap(page, '[data-testid=journey] li >> nth=0 >> button');
    await page.waitForSelector('[data-testid=ready]');

    await buildIt(page);
    await page.waitForSelector('text=Star Quest is live!', { timeout: 30_000 });
    await page.click('a:has-text("Play it")');
    await page.waitForSelector('[data-testid=tweak-card]');
    // Play on the left, changes on the right.
    const play = (await page.locator('main a[href$="/game"]').boundingBox())!;
    const tweak = (await page.locator('[data-testid=tweak-card]').boundingBox())!;
    expect(tweak.x).toBeGreaterThan(play.x + play.width);
    await page.click('main a[href$="/game"]');
    await gameRuns(page);
    // The game is big: most of the window's height.
    const frame = (await page.locator('iframe[sandbox="allow-scripts"]').boundingBox())!;
    expect(frame.height).toBeGreaterThan(700);
    // No touch screen, so the game shows which key to press.
    const game = await (
      await page.waitForSelector('iframe[sandbox="allow-scripts"]')
    ).contentFrame();
    expect(await game!.textContent('[data-testid=key-hint]')).toContain('Space');
    // The keys go to the game without clicking it first, and come back to it after a click
    // elsewhere on the page (the adult test: only the mouse worked).
    const focused = () => page.evaluate(() => document.activeElement?.tagName);
    await page.waitForFunction(() => document.activeElement?.tagName === 'IFRAME');
    await page.mouse.click(2, 2);
    expect(await focused()).not.toBe('IFRAME');
    await page.keyboard.press('ArrowUp');
    expect(await focused()).toBe('IFRAME');
    expect(errors).toEqual([]);
    await context.close();
  });
});

describe('grown-ups and admin', () => {
  it('a parent approves a launch, and an admin sees builds and safety events', async () => {
    const { context, page, errors } = await phone();
    await signUpFamily(page, 'approver@example.test', 'Dee', '10');
    await page.goto(`${app.url}/parent`);
    await page.check('input[name=approve]');
    await page.click('button:has-text("Save")');
    await page.waitForSelector('input[name=approve]:checked');

    await page.goto(app.url);
    await page.click('button:has-text("Dee")');
    await page.click('button:has-text("Create a game")');
    await page.click('a:has-text("Tell Pixel more")');
    await page.waitForSelector('#message');
    await say(page, 'a bunny that jumps, my email is dee@example.com', 'What should it look like');
    await say(page, 'collect carrots', 'carrots');
    // The look, then the bunny and the world the kid named, checked on their cards.
    await page.goto(page.url().replace(/\?.*$/, ''));
    await tap(page, '[data-testid=journey] button:has-text("Cartoon")');
    await page.waitForSelector('text=Who are you?');
    await tap(page, '[data-testid=journey] button:has-text("Bunny")');
    await page.waitForSelector('text=What world are you in?');
    await tap(page, '[data-testid=journey] li >> nth=0 >> button');
    await page.waitForSelector('[data-testid=ready]');
    await buildIt(page);
    await page.waitForSelector('[data-testid=launch-waiting]');

    await page.goto(`${app.url}/parent`);
    expect(await page.textContent('[data-testid=needs-ok]')).toContain(
      'Dee wants to launch Carrot Quest',
    );
    await page.click('button:has-text("Approve")');
    await page.click('a:has-text("Dee")');
    await page.waitForSelector('td:has-text("Launch")');
    // The launch build runs in the background; reload until it has worked.
    for (let i = 0; i < 20 && !(await page.textContent('main'))?.includes('Launched'); i++) {
      await page.waitForTimeout(500);
      await page.reload();
    }
    expect(await page.textContent('main')).toContain('Launched');

    // Admins only: others get a 404.
    expect((await page.goto(`${app.url}/admin`))?.status()).toBe(404);
    await page.goto(`${app.url}/parent`);
    await page.click('button:has-text("Sign out")');
    await page.waitForSelector('text=Ask a grown-up to sign in');
    await page.goto(`${app.url}/parent`);
    await page.fill('input[name=email]', 'admin@example.test');
    await page.click('button:has-text("Sign in")');
    await page.waitForSelector('text=Welcome');
    await page.goto(`${app.url}/admin`);
    expect(await page.textContent('[data-testid=costs]')).toContain('Sneak peek');
    expect(await page.textContent('[data-testid=family-costs]')).toContain('average across');
    // The kid-test report: names removed, and the game's run was recorded.
    await page.goto(`${app.url}/admin/report`);
    const report = (await page.textContent('[data-testid=report]')) ?? '';
    expect(report).toContain('Sparkplay kid-test report');
    expect(report).toMatch(/runs started/);
    expect(report).not.toContain('Dee');
    // The company agents: the brief made on the spot, and the agents with what they wait for.
    await page.goto(`${app.url}/admin/agents`);
    expect(await page.textContent('[data-testid=agents]')).toContain('Finance analyst');
    await page.click('button:has-text("Make a new brief")');
    await page.waitForSelector('[data-testid=brief] h3:has-text("Weekly brief")');
    expect(await page.textContent('[data-testid=changes]')).toContain('dry run');
    await page.goto(`${app.url}/admin/safety`);
    const safety = await page.textContent('[data-testid=safety-events]');
    expect(safety).toContain('personal-info');
    expect(safety).not.toContain('dee@example.com');
    await page.goto(`${app.url}/admin/prompts`);
    expect(await page.textContent('[data-testid=active-prompt]')).toContain('the built-in prompt');
    await page.goto(`${app.url}/admin/prompts/classifier`);
    await page.fill('input[aria-label="Change request"]', 'add an owl');
    await page.click('button:has-text("Classify")');
    expect(
      await (await page.waitForSelector('[data-testid=classifier-result]')).textContent(),
    ).toContain('extension');
    expect(errors).toEqual([]);
    await context.close();
  });
});

describe('journey taps answer at once', () => {
  /**
   * Clicks in the page and times it there until the journey shows `step` and the next frame is
   * painted (Playwright's own round trips left out).
   */
  async function timedTap(page: Page, selector: string, step: string): Promise<number> {
    await page.waitForSelector('[data-testid=journey]:not([data-settling])');
    const target = await page.waitForSelector(selector);
    return target.evaluate(
      (el, want) =>
        new Promise<number>((resolve, reject) => {
          const start = performance.now();
          (el as HTMLElement).click();
          const check = () => {
            const at = document.querySelector('[data-testid=journey]')?.getAttribute('data-step');
            if (at === want)
              requestAnimationFrame(() => resolve(Math.round(performance.now() - start)));
            else if (performance.now() - start > 10_000) reject(new Error(`still on ${at}`));
            else requestAnimationFrame(check);
          };
          check();
        }),
      step,
    );
  }

  it('a tap shows the next step in under 100 ms while the server is busy, and a double tap keeps the pick', async () => {
    const { context, page, errors } = await phone();
    await signUpFamily(page, 'speed@example.test', 'Max', '8');
    await page.goto(app.url);
    await page.click('button:has-text("Max")');
    await page.click('button:has-text("Create a game")');
    await page.fill('#idea', 'a chick that flies');
    await page.click('button[aria-label="Tell Pixel"]');
    await page.waitForSelector('[data-testid=journey][data-step=style]');

    // The server is slow from here (like one checking a build): every save takes 1.5 s.
    let saving = 0;
    let saved = 0;
    await page.route(/\/games\/[0-9a-f-]{36}/, async (route) => {
      if (route.request().method() !== 'POST') return route.continue();
      saving += 1;
      await new Promise((r) => setTimeout(r, 1_500));
      await route.continue();
      saving -= 1;
      saved += 1;
    });

    const times = [
      await timedTap(page, '[data-testid=journey] button:has-text("Toys and clay")', 'goal'),
      await timedTap(page, '[data-testid=journey] button:has-text("Collect stars")', 'count'),
      await timedTap(page, '[data-testid=counts] button:has-text("10")', 'hero'),
    ];
    // A double tap on a hero picks it once; the second tap doesn't pick a world.
    await page.waitForSelector('[data-testid=journey]:not([data-settling])');
    await page.dblclick('[data-testid=journey] button:has-text("Chick")');
    await page.waitForSelector('[data-testid=journey][data-step=place]');
    await page.waitForTimeout(500);
    expect(await page.getAttribute('[data-testid=journey]', 'data-step')).toBe('place');
    times.push(
      await timedTap(page, '[data-testid=journey] button:has-text("Up in the clouds")', 'extras'),
    );
    // Friends and dangers take several taps: a double tap keeps the card picked.
    await page.waitForSelector('[data-testid=journey]:not([data-settling])');
    await page.dblclick('[data-testid=journey] button:has-text("Meteors")');
    await page.waitForTimeout(700);
    expect(
      await page.getAttribute('[data-testid=journey] button:has-text("Meteors")', 'aria-pressed'),
    ).toBe('true');
    for (const ms of times) expect(ms).toBeLessThan(100);

    // Every tap was saved in the background, once each (six taps; the double taps' second halves
    // were never sent): the page as the server has it shows the same.
    await expect.poll(() => saved, { timeout: 30_000 }).toBe(6);
    expect(saving).toBe(0);
    await page.unroute(/\/games\/[0-9a-f-]{36}/);
    await page.reload();
    await page.waitForSelector('[data-testid=journey][data-step=extras]');
    expect(
      await page.getAttribute('[data-testid=journey] button:has-text("Meteors")', 'aria-pressed'),
    ).toBe('true');
    await tap(page, 'button:has-text("That\'s it!")');
    const ready = await (await page.waitForSelector('[data-testid=ready]')).textContent();
    expect(ready).toContain('meteor');
    expect(errors).toEqual([]);
    await context.close();
  });
});

describe('the journey page stays small and fetches ahead', () => {
  it("never loads the speech library, and fetches the next step's clips before the tap", async () => {
    const { context, page, errors } = await phone();
    await signUpFamily(page, 'ahead@example.test', 'Ivy', '7');
    await page.goto(app.url);
    await page.click('button:has-text("Ivy")');
    const scripts: string[] = [];
    const files: string[] = [];
    page.on('response', (res) => {
      const url = new URL(res.url());
      files.push(url.pathname);
      if (url.pathname.endsWith('.js'))
        void res.text().then(
          (text) => scripts.push(text),
          () => {},
        );
    });
    await page.click('button:has-text("Create a game")');
    await page.fill('#idea', 'a chick that flies');
    await page.click('button[aria-label="Tell Pixel"]');
    await page.waitForSelector('[data-testid=journey][data-step=style]');
    // The look step is showing: the "how you win" clips come in while the kid looks.
    await expect
      .poll(() => files.filter((f) => f.startsWith('/clips/')).length, { timeout: 10_000 })
      .toBeGreaterThan(2);
    await page.reload();
    await page.waitForSelector('[data-testid=journey][data-step=style]');
    await page.waitForLoadState('networkidle');
    // The speech model's library (onnxruntime, ~530 KB) loads only in the speech worker.
    expect(scripts.length).toBeGreaterThan(0);
    expect(scripts.filter((s) => s.includes('onnxruntime'))).toEqual([]);
    expect(errors).toEqual([]);
    await context.close();
  });
});
