import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { stepIndex } from './build-steps';
import { planSummary } from '@sparkplay/pixel';
import { GameView, type GameViewProps } from './game-view';

vi.mock('next/navigation', () => ({
  useRouter: () => ({ refresh() {} }),
  redirect: () => {
    throw new Error('redirect');
  },
}));

const game = { id: 'g1', title: 'Star Quest', status: 'draft' as const };
const messages = [
  { from: 'pixel' as const, text: 'Who should be the hero?', choices: ['A dragon', 'A cat'] },
];
const plan = planSummary({
  specVersion: 1,
  core: { hero: { role: { value: 'a dragon', source: 'kid', locked: false } } },
  flavor: {},
  notes: [{ value: 'rainbow sneezes', source: 'kid', locked: false }],
});
const allowance = {
  sneakPeeksLeft: 3,
  launchesLeft: 4,
  launchLimit: 5,
  asked: false,
  resetsOn: 'December 1',
};
const render = (props: Partial<GameViewProps>) =>
  renderToStaticMarkup(
    <GameView
      game={game}
      messages={messages}
      plan={plan}
      ready={false}
      thumb={{ seed: 'g1' }}
      allowance={allowance}
      {...props}
    />,
  );

describe('GameView', () => {
  it('planning: the game plan card, the chat, tap-to-answer choices and a message box', () => {
    const html = render({});
    expect(html).toContain('1 of 7 must-haves');
    expect(html).toContain('Hero: dragon');
    expect(html).toContain('How you win: ?');
    expect(html).toContain('Extra: rainbow sneezes');
    expect(html).toContain('Who should be the hero?');
    expect(html).toContain('data-testid="choices"');
    expect(html).toContain('value="A dragon"');
    expect(html).toContain('name="message"');
  });

  it('ready: the plan with your ideas, what Pixel filled in, and "Looks good!"', () => {
    const ready = planSummary({
      specVersion: 1,
      core: {
        hero: { role: { value: 'a dragon', source: 'kid', locked: false } },
        controls: { value: 'tap', source: 'assumed', locked: false },
      },
      flavor: {},
      notes: [],
    });
    const html = render({ ready: true, plan: ready });
    expect(html).toContain('data-testid="ready"');
    expect(html).toContain('You play as a dragon');
    expect(html).toContain('Controls: tap');
    expect(html).toContain('Change');
    // No sneak peek: the Game Director checks the plan next.
    expect(html).toContain('Looks good!');
    expect(html).not.toContain('sneak peek');
    // "Add more ideas first" goes back to the chat.
    expect(render({ ready: true, plan: ready, chat: true })).toContain('name="message"');

    // The Director's question as tap choices.
    const asks = render({
      ready: true,
      plan: ready,
      director: {
        question: {
          question: 'How tricky should your game be?',
          choices: ['Nice and easy', 'Super tricky'],
        },
      },
    });
    expect(asks).toContain('data-testid="director-asks"');
    expect(asks).toContain('How tricky should your game be?');
    expect(asks).toContain('Super tricky');
    // Then the game card with its idea and "Build my game!".
    const card = render({
      ready: true,
      plan: ready,
      director: { concept: 'A dragon flies through the clouds collecting stars.' },
    });
    expect(card).toContain('data-testid="game-card"');
    expect(card).toContain('A dragon flies through the clouds collecting stars.');
    expect(card).toContain('Build my game!');
    // A world the kid made is the card's picture, as on the plan.
    const ownWorld = render({
      ready: true,
      plan: ready,
      director: { concept: 'A robot explores a candy island.' },
      worldPicture: '/made/g/world-1-2.png',
    });
    expect(ownWorld).toMatch(/data-testid="game-card"[^]*src="\/made\/g\/world-1-2.png"/);
    expect(render({ ready: true, plan: ready, director: {}, launchWaiting: true })).toContain(
      'Waiting for a grown-up',
    );
  });

  it("building: the checklist in the game's words, no chat", () => {
    const html = render({
      ready: true,
      activeBuild: { id: 'b1', kind: 'sneak-peek' },
      words: { hero: 'dragon', extras: 'storm clouds' },
    });
    expect(html).toContain('data-testid="build-progress"');
    expect(html).toContain('Pixel is building your sneak peek');
    expect(html).toContain('Drawing the dragon');
    expect(html).not.toContain('name="message"');
  });

  it('building: the robot crew show plays with a tap, with its own poster', () => {
    const html = render({ ready: true, activeBuild: { id: 'b1', kind: 'launch' } });
    expect(html).toContain('data-testid="build-show"');
    expect(html).toMatch(/<video[^>]*src="\/show\/episode-1.mp4"/);
    expect(html).toContain('poster="/show/episode-1.jpg"');
    expect(html).toContain('controls');
    // Never autoplays: browsers block sound until a tap, and a kid chooses to watch.
    expect(html).not.toContain('autoplay');
  });

  it('building: name the game first, with the title card, ideas and letters, then the show', () => {
    const card = {
      name: '',
      style: null,
      art: { hero: '/cards/kenney-cube-pets--animal-fox.png', world: '/cards/world--forest.jpg' },
      ideas: ['Fox Adventure', 'The Fox of Forest'],
    };
    const html = render({
      ready: true,
      activeBuild: { id: 'b1', kind: 'launch' },
      titleCard: card,
    });
    expect(html).toContain('What&#x27;s your game called?');
    expect(html.indexOf('data-testid="name-game"')).toBeLessThan(
      html.indexOf('data-testid="build-show"'),
    );
    // The card shows the kid's own hero and world; the first idea fills the box.
    expect(html).toMatch(/data-testid="title-card"[^]*src="\/cards\/world--forest.jpg"/);
    expect(html).toContain('src="/cards/kenney-cube-pets--animal-fox.png"');
    expect(html).toContain('value="Fox Adventure"');
    for (const letters of ['Bubbly', 'Blocky', 'Sparkly', 'Wobbly'])
      expect(html).toContain(`aria-label="${letters}"`);
    expect(html).toContain('maxLength="40"');

    // Named: the card, and a way to change it.
    const named = render({
      ready: true,
      activeBuild: { id: 'b1', kind: 'launch' },
      titleCard: { ...card, name: 'Fox Adventure', style: 'blocky' },
    });
    expect(named).toContain('Change the name');
    expect(named).toContain('class="title-blocky">Fox Adventure');
    expect(named).not.toContain('That&#x27;s my title!');
  });

  it("the Director's question: the kid's own answer box takes the same 300 characters as every box", () => {
    const html = render({
      ready: true,
      director: { question: { question: 'Day or night?', choices: ['Day', 'Night'] } },
    });
    expect(html).toMatch(
      /<textarea[^>]*id="director-answer"[^>]*name="answer"[^>]*maxLength="300"/,
    );
  });

  it('launched: the title card the kid made, else Pixel', () => {
    const titleCard = { name: 'Fox Adventure', style: 'wobbly' as const, art: {}, ideas: [] };
    const html = render({
      game: { ...game, status: 'launched', title: 'Fox Adventure' },
      titleCard,
    });
    expect(html).toContain('data-testid="title-card"');
    expect(html).toContain('aria-label="Fox Adventure"');
    expect(render({ game: { ...game, status: 'launched' } })).not.toContain(
      'data-testid="title-card"',
    );
  });

  it('sneak peek: the game sandboxed, launch, change something, play again', () => {
    const html = render({ game: { ...game, status: 'sneak-peek' }, sneakPeekKey: 'g1/b1' });
    expect(html).toMatch(/<iframe[^>]*src="\/bundles\/g1\/b1\/index.html"/);
    expect(html).toMatch(/<iframe[^>]*sandbox="allow-scripts"/);
    expect(html).not.toContain('allow-same-origin');
    expect(html).toContain('Launch full game');
    expect(html).toContain('Change something');
    expect(html).toContain('Play again');
    expect(html).toContain('Uses 1 of your 4 launches left');
  });

  it('sneak peek: says when the launch got stuck (and that it used no launch)', () => {
    const html = render({
      game: { ...game, status: 'sneak-peek' },
      sneakPeekKey: 'g1/b1',
      failedBuild: { kind: 'launch' },
    });
    expect(html).toContain('builders got stuck making your full game');
    expect(html).toContain('use up a launch');
    expect(
      render({ game: { ...game, status: 'sneak-peek' }, sneakPeekKey: 'g1/b1' }),
    ).not.toContain('builders got stuck');
  });

  it('out of launches: ask a grown-up, then asked', () => {
    const out = render({
      game: { ...game, status: 'sneak-peek' },
      sneakPeekKey: 'g1/b1',
      outOfLaunches: true,
    });
    expect(out).toContain('All 5 launches used this month');
    expect(out).toContain('reset on December 1');
    expect(out).toContain('Ask a grown-up');
    const asked = render({
      game: { ...game, status: 'sneak-peek' },
      sneakPeekKey: 'g1/b1',
      outOfLaunches: true,
      allowance: { ...allowance, asked: true },
    });
    expect(asked).toContain('data-testid="asked"');
  });

  it('says when a build got stuck', () => {
    expect(render({ failedBuild: { kind: 'sneak-peek' } })).toContain('builders got stuck');
  });

  it('offers Try again after a failed sneak peek of a ready plan', () => {
    const failed = render({ failedBuild: { kind: 'sneak-peek' }, ready: true });
    expect(failed).toContain('<span>Try again</span>');
    // Not before the plan is ready, nor with no sneak peeks left.
    expect(render({ failedBuild: { kind: 'sneak-peek' } })).not.toContain('Try again</span>');
    expect(
      render({
        failedBuild: { kind: 'sneak-peek' },
        ready: true,
        allowance: { ...allowance, sneakPeeksLeft: 0 },
      }),
    ).not.toContain('Try again</span>');
  });

  it('points a launched game to its play page', () => {
    expect(render({ game: { ...game, status: 'launched' } })).toContain('href="/play/g1"');
  });

  it('maps build stages to checklist steps', () => {
    expect(stepIndex('queued')).toBe(0);
    expect(stepIndex('building')).toBe(1);
    expect(stepIndex('fixing')).toBe(2);
    expect(stepIndex('polishing')).toBe(3);
    expect(stepIndex('packing')).toBe(4);
    expect(stepIndex(undefined)).toBe(0);
  });
});

describe('bundle route', () => {
  const gameId = '11111111-1111-4111-8111-111111111111';
  const buildId = '22222222-2222-4222-8222-222222222222';
  const root = mkdtempSync(join(tmpdir(), 'serve-'));
  mkdirSync(join(root, gameId, buildId, 'dist', 'assets'), { recursive: true });
  writeFileSync(join(root, gameId, buildId, 'dist', 'index.html'), '<title>game</title>');
  writeFileSync(join(root, gameId, buildId, 'dist', 'assets', 'index.js'), 'console.log(1)');
  writeFileSync(join(root, 'secret.txt'), 'nope');
  process.env.SPARKPLAY_BUNDLES_DIR = root;

  const get = async (...path: string[]) => {
    const { GET } = await import('../app/bundles/[...path]/route');
    return GET(new Request('http://x'), { params: Promise.resolve({ path }) });
  };

  it('serves the game page sandboxed, and its files to any origin', async () => {
    const page = await get(gameId, buildId, 'index.html');
    expect(page.status).toBe(200);
    expect(page.headers.get('content-security-policy')).toBe('sandbox allow-scripts');
    expect(page.headers.get('content-type')).toMatch(/text\/html/);
    const js = await get(gameId, buildId, 'assets', 'index.js');
    expect(js.status).toBe(200);
    expect(js.headers.get('access-control-allow-origin')).toBe('*');
    expect(js.headers.get('x-content-type-options')).toBe('nosniff');
    expect(await js.text()).toBe('console.log(1)');
  });

  it("pins the game page's connect-src to its own build folder (Safari)", async () => {
    writeFileSync(
      join(root, gameId, buildId, 'dist', 'csp.html'),
      `<meta http-equiv="Content-Security-Policy" content="default-src 'self'; connect-src 'self' data: blob:" />`,
    );
    const { GET } = await import('../app/bundles/[...path]/route');
    const page = await GET(
      new Request('http://internal:3000/', { headers: { host: 'play.example.com' } }),
      { params: Promise.resolve({ path: [gameId, buildId, 'csp.html'] }) },
    );
    const folder = `play.example.com/bundles/${gameId}/${buildId}/`;
    expect(await page.text()).toContain(
      `default-src 'self'; connect-src http://${folder} https://${folder} data: blob:"`,
    );
    // A host that could break out of the page is ignored: the page keeps 'self'.
    const odd = await GET(
      new Request('http://x/', { headers: { 'x-forwarded-host': 'a"><script>' } }),
      { params: Promise.resolve({ path: [gameId, buildId, 'csp.html'] }) },
    );
    expect(await odd.text()).toContain(`connect-src 'self' data: blob:`);
  });

  it('refuses paths outside a bundle and unknown bundles', async () => {
    for (const path of [
      [gameId, buildId, '..', '..', 'secret.txt'],
      [gameId, buildId, '%2e%2e', 'secret.txt'],
      ['..', 'secret.txt'],
      [gameId, buildId],
      [gameId, '33333333-3333-4333-8333-333333333333', 'index.html'],
      [gameId, buildId, 'missing.js'],
      [gameId, buildId, 'assets'],
    ])
      expect((await get(...path)).status, path.join('/')).toBe(404);
  });
});
