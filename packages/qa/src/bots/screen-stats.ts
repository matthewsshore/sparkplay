/// <reference path="../spark-window.d.ts" />
/**
 * Takes a screenshot of the game in the page and measures it: how much of the screen is one
 * colour, how many colours there are, and how well the player and other things stand out: the
 * share of each one's inner box (shrunk to skip placeholder outlines) that differs from the most
 * common colour. Runs in the browser; self-contained.
 */

export interface ScreenStats {
  /** PNG data URL of the frame. */
  dataUrl: string;
  width: number;
  height: number;
  /** Share of pixels (0..1) that are the most common colour. */
  dominantShare: number;
  /** Distinct colours (4 bits per channel). */
  colors: number;
  /** Share of the player's inner box that differs from the most common colour, or null. */
  playerContrast: number | null;
  /** The same for the other visible things on screen (median), or null if none are on screen. */
  thingsContrast: number | null;
  step: number;
  sceneId: string;
  status: string;
}

/** `visible`: entity ids that have a picture (the player and things a kid must see). */
export async function screenStats(visible: string[]): Promise<ScreenStats> {
  const spark = window.__spark;
  const state = spark.getState();
  const dataUrl = await spark.screenshot();
  // Where the frame shows each thing: in 3D not its world position less the world's camera (that
  // read the ground beside a plainly visible knight).
  const boxes = spark.onScreen();
  const image = new Image();
  await new Promise<void>((resolve, reject) => {
    image.onload = () => resolve();
    image.onerror = () => reject(new Error('screenshot did not load'));
    image.src = dataUrl;
  });
  const canvas = document.createElement('canvas');
  canvas.width = image.width;
  canvas.height = image.height;
  const ctx = canvas.getContext('2d')!;
  ctx.drawImage(image, 0, 0);
  const { data } = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const key = (i: number) =>
    ((data[i]! >> 4) << 8) | ((data[i + 1]! >> 4) << 4) | (data[i + 2]! >> 4);
  const counts = new Map<number, number>();
  // Every 2nd pixel in each direction is plenty.
  for (let y = 0; y < canvas.height; y += 2) {
    for (let x = 0; x < canvas.width; x += 2) {
      const k = key((y * canvas.width + x) * 4);
      counts.set(k, (counts.get(k) ?? 0) + 1);
    }
  }
  let dominant = 0;
  let dominantCount = 0;
  let total = 0;
  for (const [k, n] of counts) {
    total += n;
    if (n > dominantCount) {
      dominant = k;
      dominantCount = n;
    }
  }
  const contrastOf = (e: { x: number; y: number; width: number; height: number }) => {
    // The middle 60% of the box: placeholder shapes have outlines at the edge.
    const left = Math.max(0, Math.round(e.x - e.width * 0.3));
    const top = Math.max(0, Math.round(e.y - e.height * 0.3));
    const right = Math.min(canvas.width, Math.round(e.x + e.width * 0.3));
    const bottom = Math.min(canvas.height, Math.round(e.y + e.height * 0.3));
    let inBox = 0;
    let differs = 0;
    for (let y = top; y < bottom; y++) {
      for (let x = left; x < right; x++) {
        inBox++;
        if (key((y * canvas.width + x) * 4) !== dominant) differs++;
      }
    }
    return inBox > 0 ? differs / inBox : null;
  };
  const player = boxes.find((b) => b.id === state.player?.id);
  const playerContrast = player ? contrastOf(player) : null;
  const others = boxes
    .filter((e) => e.entity !== state.player?.entity && visible.includes(e.entity))
    .map(contrastOf)
    .filter((c): c is number => c !== null)
    .sort((a, b) => a - b);
  const thingsContrast = others.length > 0 ? others[Math.floor(others.length / 2)]! : null;
  return {
    dataUrl,
    width: canvas.width,
    height: canvas.height,
    dominantShare: total > 0 ? dominantCount / total : 1,
    colors: counts.size,
    playerContrast,
    thingsContrast,
    step: state.step,
    sceneId: state.sceneId,
    status: state.status,
  };
}
