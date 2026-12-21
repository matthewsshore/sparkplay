/** The caching measurement's numbers: one build's usage and cost, and the table of all of them. */

/** The part of `pnpm coder`'s JSON the measurement reads. */
export interface CoderOutput {
  ok: boolean;
  attempts: unknown[];
  totals: {
    costUsd: number;
    usage: {
      inputTokens: number;
      outputTokens: number;
      cacheReadTokens: number;
      cacheWriteTokens: number;
      cacheWrite1hTokens?: number;
    };
  };
}

export interface CachingBuild {
  id: string;
  commit: string;
  result: CoderOutput;
}

const n = (x: number) => x.toLocaleString('en-US');

export function cachingMarkdown(builds: readonly CachingBuild[], date: string): string {
  return [
    '# Caching measurement',
    '',
    `Run on ${date} with \`pnpm bench:caching\`: the same spec built before the caching change, then twice after it.`,
    '',
    '| Build | Commit | Passed | Attempts | Input | Cache reads | Cache writes | Of which 1-hour | Output | Cost |',
    '| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |',
    ...builds.map(({ id, commit, result }) => {
      const u = result.totals.usage;
      return `| ${id} | ${commit} | ${result.ok ? 'yes' : 'no'} | ${result.attempts.length} | ${n(u.inputTokens)} | ${n(u.cacheReadTokens)} | ${n(u.cacheWriteTokens)} | ${n(u.cacheWrite1hTokens ?? 0)} | ${n(u.outputTokens)} | $${result.totals.costUsd.toFixed(3)} |`;
    }),
    '',
    `Total: $${builds.reduce((sum, b) => sum + b.result.totals.costUsd, 0).toFixed(2)}. Compare builds with the same number of attempts: a fix round costs more than caching saves.`,
    '',
  ].join('\n');
}
