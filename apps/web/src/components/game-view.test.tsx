import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { stepIndex } from './build-progress';
import { GameView, type GameViewProps } from './game-view';

vi.mock('next/navigation', () => ({
  useRouter: () => ({ refresh() {} }),
  redirect: () => {
    throw new Error('redirect');
  },
}));

const game = { id: 'g1', title: 'Star Quest', status: 'draft' as const };
const messages = [
  { from: 'pixel' as const, text: 'Who should be the hero?' },
  { from: 'kid' as const, text: 'a dragon' },
];
const render = (props: Partial<GameViewProps>) =>
  renderToStaticMarkup(
    <GameView game={game} messages={messages} ready={false} assumptions={[]} {...props} />,
  );

describe('GameView', () => {
  it('shows the chat with Pixel and a message box', () => {
    const html = render({});
    expect(html).toContain('Who should be the hero?');
    expect(html).toContain('a dragon');
    expect(html).toContain('name="message"');
    expect(html).not.toContain('data-testid="ready"');
  });

  it('shows the "I have what I need" moment with assumptions', () => {
    const html = render({ ready: true, assumptions: ['Controls: tap', 'Lives: 3'] });
    expect(html).toContain('I have what I need!');
    expect(html).toContain('Controls: tap');
    expect(html).toContain('Make my sneak peek');
  });

  it('shows progress instead of the chat box while building', () => {
    const html = render({ ready: true, activeBuild: { id: 'b1', kind: 'sneak-peek' } });
    expect(html).toContain('data-testid="build-progress"');
    expect(html).toContain('Building your sneak peek');
    expect(html).not.toContain('name="message"');
    expect(html).not.toContain('Make my sneak peek');
  });

  it('shows the sneak peek in a sandboxed frame with a launch button', () => {
    const html = render({
      game: { ...game, status: 'sneak-peek' },
      sneakPeekKey: 'g1/b1',
      ready: true,
    });
    expect(html).toMatch(/<iframe[^>]*src="\/bundles\/g1\/b1\/index.html"/);
    expect(html).toMatch(/<iframe[^>]*sandbox="allow-scripts"/);
    expect(html).not.toContain('allow-same-origin');
    expect(html).toContain('Launch my game!');
  });

  it('says when a build got stuck', () => {
    expect(render({ failedBuild: { kind: 'sneak-peek' } })).toContain('builders got stuck');
  });

  it('points a launched game to its play page', () => {
    const html = render({ game: { ...game, status: 'launched' } });
    expect(html).toContain('href="/play/g1"');
    expect(html).not.toContain('name="message"');
  });

  it('maps build stages to progress steps', () => {
    expect(stepIndex('queued')).toBe(0);
    expect(stepIndex('building')).toBe(1);
    expect(stepIndex('fixing')).toBe(2);
    expect(stepIndex('packing')).toBe(3);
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
