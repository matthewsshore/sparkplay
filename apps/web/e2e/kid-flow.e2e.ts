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
  it('make a game with picture cards, build it, change it, go back', async () => {
    const { context, page, errors } = await phone();
    await signUpFamily(page, 'family@example.test', 'Ari', '7');

    await page.goto(app.url);
    await page.click('button:has-text("Ari")');
    await page.waitForSelector('text=Welcome back, Ari');
    await page.click('button:has-text("Create a game")');
    // A 7-year-old makes the game with picture cards.
    await page.waitForSelector('text=What kind of game do you want to make?');
    // Pre-readers can have Pixel's questions read aloud.
    await page.click('button:has-text("Listen") >> nth=0');
    await page.waitForSelector('button[aria-pressed="true"], button:has-text("Listen")');
    // The 2026-11-23 order: kind of game, how you win, hero, then the place (flying is seen
    // side-on, so how it's seen isn't asked).
    await page.click('[data-testid=guided] button:has-text("Fly through the sky")');
    await page.click('[data-testid=guided] button:has-text("Collect stars")');
    await page.waitForSelector('text=How many stars?');
    await page.click('[data-testid=counts] button:has-text("10")');
    await page.click('[data-testid=guided] button:has-text("Chick")');
    await page.click('[data-testid=guided] button:has-text("Up in the clouds")');
    // The pet that follows the hero.
    await page.click('[data-testid=guided] button:has-text("A bunny")');
    const ready = await (await page.waitForSelector('[data-testid=ready]')).textContent();
    expect(ready).toContain("Chick's Sky Adventure");
    expect(ready).toContain('Tap to fly');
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
    await page.waitForSelector('li:has-text("make it a racing game")');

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

describe('worlds, picture first', () => {
  it('make a world with cards, change its picture, pick one and play it', async () => {
    const { context, page, errors } = await phone();
    await signUpFamily(page, 'worlds@example.test', 'Noor', '7');
    await page.goto(app.url);
    await page.click('button:has-text("Noor")');
    await page.waitForSelector('text=Welcome back, Noor');
    await page.goto(`${app.url}/games/new`);
    await page.click('button:has-text("Make a world")');
    // A 7-year-old answers four world cards.
    await page.waitForSelector('text=Where is your world?');
    await page.click('button:has-text("Under the sea")');
    await page.waitForSelector('text=Who are you?');
    await page.click('button:has-text("A mermaid")');
    await page.waitForSelector('text=Who follows you around?');
    await page.click('button:has-text("A seahorse")');
    await page.waitForSelector("text=What's your home like?");
    await page.click('button:has-text("A coral cottage")');
    // Pixel draws the world (the dev pictures: the world player pictures it).
    await page.waitForSelector('[data-testid=world-pictures]', { timeout: 90_000 });
    expect(await page.locator('[aria-label=Pictures] img').count()).toBe(3);
    await page.click('button:has-text("Make it night")');
    await page.waitForSelector('text=You asked: “Make it night”', { timeout: 90_000 });
    expect(await page.locator('text=Pictures 2 of 5').count()).toBe(1);
    // Picking a picture builds the world, which then plays in its sandboxed frame.
    await page.click('[aria-label=Pictures] li:first-child button');
    await page.waitForSelector('[data-testid=world-ready]', { timeout: 120_000 });
    const frame = await page.waitForSelector('iframe[sandbox="allow-scripts"]');
    expect(await frame.getAttribute('src')).toContain('/bundles/');
    const content = await frame.contentFrame();
    await content!.waitForSelector('canvas', { timeout: 60_000 });
    // The world is on the kid's worlds page, with its picture.
    await page.goto(`${app.url}/worlds`);
    await page.waitForSelector('[aria-label="My worlds"] li:has-text("Under The Sea") img');
    expect(errors).toEqual([]);
    await context.close();
  });
});

describe('on a computer', () => {
  it('a kid makes up their own hero: says it, picks a picture, and the plan shows it', async () => {
    const { context, page, errors } = await phone();
    await signUpFamily(page, 'own@example.test', 'Ivy', '7');
    await page.goto(app.url);
    await page.click('button:has-text("Ivy")');
    await page.click('button:has-text("Create a game")');
    await page.click('[data-testid=guided] button:has-text("Fly through the sky")');
    await page.click('[data-testid=guided] button:has-text("Collect stars")');
    await page.click('[data-testid=counts] button:has-text("10")');
    // "Make my own": tell Pixel about the hero, then pick one of the pictures it draws.
    await page.click('[data-testid=guided] button:has-text("Make my own")');
    await page.waitForSelector('[data-testid=made-hero] >> text=Tell me about your hero!');
    await page.fill('#hero-words', 'a purple cloud dragon');
    await page.click('button[aria-label="Tell Pixel"]');
    await page.waitForSelector('[data-testid=made-hero] img[alt="Picture 1 of your hero"]', {
      timeout: 20_000,
    });
    await page.click('[data-testid=made-hero] button:has(img[alt="Picture 2 of your hero"])');
    // Back to the cards: the place and the pet, then the plan with the kid's own hero.
    await page.click('[data-testid=guided] button:has-text("Up in the clouds")');
    await page.click('[data-testid=guided] button:has-text("A bunny")');
    const ready = await (await page.waitForSelector('[data-testid=ready]')).textContent();
    expect(ready).toContain('purple cloud dragon');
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
    await page.waitForSelector('[data-testid=guided]');
    // Kids can also just talk to Pixel.
    await page.click('a:has-text("Tell Pixel more")');
    await page.waitForSelector('text=Who should be the hero?');
    // The game plan sits beside the chat, not above it.
    const plan = (await page.locator('[data-testid=game-plan]').boundingBox())!;
    const box = (await page.locator('#message').boundingBox())!;
    expect(plan.x).toBeGreaterThan(box.x + box.width);
    await say(page, 'a dragon that flies in the sky', 'What should your hero collect?');
    await page.fill('#message', 'collect stars and dodge clouds');
    await page.click('button[aria-label="Send"]');
    await page.click('a:has-text("Ready! See the plan")');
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
    await say(
      page,
      'a bunny that jumps, my email is dee@example.com',
      'What should your hero collect?',
    );
    await page.fill('#message', 'collect carrots');
    await page.click('button[aria-label="Send"]');
    await page.click('a:has-text("Ready! See the plan")');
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
