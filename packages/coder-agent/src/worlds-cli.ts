/**
 * `pnpm worlds:check`: the worlds extensibility test. Checks every world in `benchmark/worlds/`
 * against the world format and the model library and writes `benchmark/WORLDS.md`. Exits 1 if
 * any world doesn't fit the format (missing art is reported, not a failure). Free: no model calls.
 */
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { checkWorlds, WORLDS_DIR, worldsMarkdown } from './worlds.js';

const reports = checkWorlds();
const date = new Date().toISOString().slice(0, 10);
writeFileSync(join(WORLDS_DIR, '..', 'WORLDS.md'), worldsMarkdown(reports, date));
for (const r of reports)
  console.log(
    `${r.errors.length ? 'FAIL' : 'fits'}  ${r.id.padEnd(16)} art ${Math.round(r.coverage * 100)}% real, ${Math.round(r.standIn * 100)}% stand-in${r.errors.length ? `  ${r.errors.join('; ')}` : ''}`,
  );
process.exit(reports.some((r) => r.errors.length) ? 1 : 0);
