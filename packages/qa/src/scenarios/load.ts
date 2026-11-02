/** Loads and validates a game's scenarios (`scenarios/*.json`). */
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { validateWith } from '@sparkplay/spec';
import { z } from 'zod';
import { DoStepSchema, ExpectStepSchema, SaveStepSchema, type Scenario } from './schema.js';

const ShellSchema = z.strictObject({
  name: z.string().min(1).max(120),
  seed: z.int().min(0).max(0xffffffff).optional(),
  steps: z.array(z.unknown()).min(1).max(200),
});

/** Validates a scenario with readable errors: each step is checked against its own kind. */
export function parseScenario(json: unknown): { scenario?: Scenario; errors: string[] } {
  const shell = validateWith(ShellSchema, json);
  if (!shell.ok) return { errors: shell.errors };
  const errors: string[] = [];
  const steps = shell.value.steps.map((step, i) => {
    const kind = step && typeof step === 'object' ? step : {};
    const schema =
      'do' in kind
        ? DoStepSchema
        : 'expect' in kind
          ? ExpectStepSchema
          : 'save' in kind
            ? SaveStepSchema
            : undefined;
    if (!schema) {
      errors.push(`steps.${i}: A step needs "do", "expect" or "save".`);
      return undefined;
    }
    const result = validateWith(schema, step);
    if (!result.ok)
      errors.push(...result.errors.map((e) => `steps.${i}.${e.replace(/^\(root\): /, '')}`));
    return result.ok ? result.value : undefined;
  });
  if (errors.length > 0) return { errors };
  return { scenario: { ...shell.value, steps: steps as Scenario['steps'] }, errors: [] };
}

export interface LoadedScenarios {
  scenarios: { file: string; scenario: Scenario }[];
  /** Files that aren't valid scenarios, with readable reasons. */
  invalid: { file: string; errors: string[] }[];
}

export function loadScenarios(gameDir: string): LoadedScenarios {
  const dir = join(gameDir, 'scenarios');
  const out: LoadedScenarios = { scenarios: [], invalid: [] };
  if (!existsSync(dir)) return out;
  for (const file of readdirSync(dir)
    .filter((f) => f.endsWith('.json'))
    .sort()) {
    let json: unknown;
    try {
      json = JSON.parse(readFileSync(join(dir, file), 'utf8'));
    } catch (error) {
      out.invalid.push({ file, errors: [`Not valid JSON: ${(error as Error).message}`] });
      continue;
    }
    // A file may hold one scenario or a list of them.
    const list = Array.isArray(json) ? json : [json];
    list.forEach((item, i) => {
      const name = list.length > 1 ? `${file}#${i}` : file;
      const result = parseScenario(item);
      if (result.scenario) out.scenarios.push({ file: name, scenario: result.scenario });
      else out.invalid.push({ file: name, errors: result.errors });
    });
  }
  return out;
}
