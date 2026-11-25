'use client';
/**
 * The show on the build screen: Episode 1, "How AI builds your game", a 4-minute cartoon where
 * the robot crew (Pixel, the Builder, the Tester and the Artist) build an example game and explain
 * AI along the way. The video's captions are drawn into it. Kids start it with a tap (browsers
 * only play sound after one); the game takes over when it's ready, because the build screen goes
 * away. The video is made from the script in `assets/show/episode-1/` (see its README).
 */
export const SHOW_VIDEO = '/show/episode-1.mp4';
export const SHOW_POSTER = '/show/episode-1.jpg';

export function BuildShow() {
  return (
    <figure className="flex w-full flex-col gap-2" data-testid="build-show">
      <video
        className="aspect-video w-full rounded-card border border-line bg-deep"
        src={SHOW_VIDEO}
        poster={SHOW_POSTER}
        controls
        playsInline
        preload="metadata"
        aria-label="Watch how AI builds your game"
      />
      <figcaption className="text-center text-sm font-semibold text-ink-muted">
        Watch how the robots build your game!
      </figcaption>
    </figure>
  );
}
