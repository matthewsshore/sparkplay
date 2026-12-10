/**
 * How steady the looks judge is (`pnpm looks:steady`): each game's score in a looks run, then
 * the same game scored again on the same screenshots. Pure, so it is tested without a model.
 */

/** One game: its score in the run, then the scores it got again. */
export interface SteadyGame {
  id: string;
  title?: string | undefined;
  first: number;
  again: number[];
}

export interface Steadiness {
  /** Mean of each game's spread (highest minus lowest of all its scores). */
  meanSpread: number;
  /** Games whose scores span 2 or more. */
  moved: number;
  /** Largest spread of any game. */
  maxSpread: number;
  /** The run's mean, and the mean of every score given again. */
  firstMean: number;
  againMean: number;
}

const mean = (xs: readonly number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0);

const spread = (g: SteadyGame) => {
  const all = [g.first, ...g.again];
  return Math.max(...all) - Math.min(...all);
};

export function steadiness(games: readonly SteadyGame[]): Steadiness {
  const spreads = games.map(spread);
  return {
    meanSpread: mean(spreads),
    moved: spreads.filter((s) => s >= 2).length,
    maxSpread: spreads.length ? Math.max(...spreads) : 0,
    firstMean: mean(games.map((g) => g.first)),
    againMean: mean(games.flatMap((g) => g.again)),
  };
}

export function steadyMarkdown(
  games: readonly SteadyGame[],
  about: { from: string; times: number; date: string },
): string {
  const s = steadiness(games);
  const rows = games.map(
    (g) => `| ${g.title ?? g.id} | ${g.first} | ${g.again.join(', ')} | ${spread(g)} |`,
  );
  return [
    '# Looks judge steadiness',
    '',
    `Run on ${about.date} with \`pnpm looks:steady\`: each game of \`${about.from}\` scored ${about.times} more times by the looks judge, on the same screenshots and spec. A bar of 7 only means something if the same game scores about the same each time.`,
    '',
    `- Games: ${games.length}`,
    `- Mean spread (highest minus lowest of a game's scores): **${s.meanSpread.toFixed(1)}**; largest ${s.maxSpread}`,
    `- Games whose scores span 2 or more: **${s.moved}**`,
    `- The run's mean: ${s.firstMean.toFixed(1)}; scored again: ${s.againMean.toFixed(1)}`,
    '',
    '| Game | In the run | Again | Spread |',
    '| --- | --- | --- | --- |',
    ...rows,
    '',
  ].join('\n');
}
