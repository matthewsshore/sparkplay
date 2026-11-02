/**
 * Keeps the agent manual in sync with the code: every block, hook, win rule, createGame option
 * and script context member must be documented. (The coder agent only knows what the manual
 * says, so an undocumented feature might as well not exist.)
 */
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { BehaviorSchema, HookSchema, WinRuleSchema } from '@sparkplay/spec';

const manualDir = join(import.meta.dirname, '..', '..', '..', 'docs', 'agent-manual');
const manual = readdirSync(manualDir)
  .filter((f) => f.endsWith('.md'))
  .map((f) => readFileSync(join(manualDir, f), 'utf8'))
  .join('\n');
const read = (file: string) => readFileSync(join(import.meta.dirname, file), 'utf8');

/** Member names of a TypeScript interface, read from source. */
function interfaceMembers(source: string, name: string): string[] {
  const body = new RegExp(`export interface ${name} \\{([\\s\\S]*?)\\n\\}`).exec(source)?.[1] ?? '';
  return [...body.matchAll(/^ {2}(?:readonly )?([a-zA-Z]+)\??[(:]/gm)].map((m) => m[1]!);
}

/** The discriminator values of a zod discriminated union's options. */
function discriminators(options: readonly unknown[], key: string): string[] {
  return options.map((o) =>
    String((o as { shape: Record<string, { value: unknown }> }).shape[key]!.value),
  );
}

describe('agent manual', () => {
  it('documents every behavior', () => {
    for (const type of discriminators(BehaviorSchema.options, 'type')) {
      expect(manual, type).toContain(`\`${type}\``);
    }
  });

  it('documents every hook and win rule', () => {
    for (const on of discriminators(HookSchema.options, 'on'))
      expect(manual, on).toContain(`\`${on}\``);
    for (const type of discriminators(WinRuleSchema.options, 'type'))
      expect(manual, type).toContain(`\`${type}\``);
  });

  it('documents every createGame option and script context member', () => {
    const options = interfaceMembers(read('config.ts'), 'GameOptions');
    expect(options.length).toBeGreaterThan(5);
    for (const option of options)
      expect(manual, `createGame option ${option}`).toContain(`\`${option}\``);
    const context = interfaceMembers(read('runtime/world.ts'), 'ScriptContext');
    expect(context.length).toBeGreaterThan(15);
    for (const member of context)
      expect(manual, `context.${member}`).toMatch(new RegExp(`\`${member}[\`(.]`));
  });
});
