/** Loads and validates a game's manifest; the first check every QA run makes. */
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { validateGameManifest, type GameManifest } from '@sparkplay/spec';
import type { QaFailure } from './report.js';

export function checkManifest(gameDir: string): { manifest?: GameManifest; failures: QaFailure[] } {
  const path = join(gameDir, 'src', 'manifest.json');
  const area = 'src/manifest.json';
  if (!existsSync(path)) {
    return {
      failures: [
        {
          layer: 'static',
          severity: 'blocker',
          message: 'src/manifest.json is missing.',
          suspectedArea: area,
        },
      ],
    };
  }
  let json: unknown;
  try {
    json = JSON.parse(readFileSync(path, 'utf8'));
  } catch (error) {
    return {
      failures: [
        {
          layer: 'static',
          severity: 'blocker',
          message: `src/manifest.json is not valid JSON: ${(error as Error).message}`,
          suspectedArea: area,
        },
      ],
    };
  }
  const result = validateGameManifest(json);
  if (result.ok) return { manifest: result.value, failures: [] };
  return {
    failures: result.errors.map((e) => ({
      layer: 'static' as const,
      severity: 'blocker' as const,
      message: `Invalid manifest: ${e}`,
      suspectedArea: `${area} (${e.split(':')[0]!})`,
    })),
  };
}
