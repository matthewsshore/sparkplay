/**
 * A built game in a sandboxed iframe. `allow-scripts` without `allow-same-origin` gives the game
 * an opaque origin: it can't read the app's cookies or storage, or touch the page around it.
 * The bundle route adds the same sandbox as a header. In production, bundles move to a
 * separate game domain on top of this.
 */
import { FrameKeys } from './frame-keys';
import { GameActivity } from './game-activity';

/**
 * Where game files are served from. Same server by default; set `SPARKPLAY_GAME_ORIGIN` (e.g.
 * `http://127.0.0.1:3000` while the app runs on `localhost:3000`) to load games from a separate
 * origin, as production will.
 */
export function bundleUrl(
  bundleKey: string,
  file = 'index.html',
  origin = process.env.SPARKPLAY_GAME_ORIGIN ?? '',
): string {
  return `${origin.replace(/\/$/, '')}/bundles/${bundleKey}/${file}`;
}

export function GameFrame({
  bundleKey,
  title,
  fill = false,
  gameId,
  context,
  wide = false,
}: {
  bundleKey: string;
  title: string;
  /** Fill the screen (the full-screen game page) instead of a framed card. */
  fill?: boolean;
  /** Record how play goes (runs, errors) for this game. */
  gameId?: string;
  context?: 'sneak-peek' | 'game';
  /** A landscape game (3D walk-around games): framed wide instead of tall. */
  wide?: boolean;
}) {
  const frameId = `game-${bundleKey.replace(/[^a-z0-9]/gi, '-')}`;
  return (
    <div
      className={
        fill
          ? 'flex-1 bg-black'
          : `${wide ? 'aspect-video' : 'aspect-[3/4]'} w-full overflow-hidden rounded-card border border-line bg-black`
      }
    >
      <iframe
        id={frameId}
        src={bundleUrl(bundleKey)}
        // A name for screen readers, not `title`: a title shows as a tooltip over the game.
        aria-label={title}
        sandbox="allow-scripts"
        allow="autoplay; fullscreen; gamepad"
        referrerPolicy="no-referrer"
        className="size-full"
      />
      <FrameKeys frameId={frameId} />
      {gameId && context && (
        <GameActivity frameId={frameId} gameId={gameId} context={context} bundleKey={bundleKey} />
      )}
    </div>
  );
}
