/**
 * A built game in a sandboxed iframe. `allow-scripts` without `allow-same-origin` gives the game
 * an opaque origin: it can't read the app's cookies or storage, or touch the page around it.
 * The bundle route adds the same sandbox as a header. In production, bundles move to a
 * separate game domain on top of this.
 */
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

export function GameFrame({ bundleKey, title }: { bundleKey: string; title: string }) {
  return (
    <div className="aspect-[3/4] w-full overflow-hidden rounded-card border-4 border-surface-raised bg-black sm:aspect-video">
      <iframe
        src={bundleUrl(bundleKey)}
        title={title}
        sandbox="allow-scripts"
        allow="autoplay; fullscreen; gamepad"
        referrerPolicy="no-referrer"
        className="size-full"
      />
    </div>
  );
}
