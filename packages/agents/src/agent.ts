/**
 * A business agent's folder (`agents/<name>/`, AGENTS.md "How agents are built"):
 *
 * - `prompt.md`: its role and rules, derived from AGENTS.md;
 * - `tools.json`: who owns it, its automation level, and the exact tools it gets (each marked
 *   available, or waiting for access the owners haven't given yet);
 * - `schedule`: when it runs (a cron line and plain words).
 */
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { z } from 'zod';

export const OWNERS = ['Matt', 'Tyler', 'both'] as const;
export const LEVELS = ['runs on its own', 'owner approves', 'human decides'] as const;

export const ToolSchema = z.strictObject({
  /** What it is, in a few words ("Meta ads MCP", "the repo"). */
  name: z.string().min(1).max(60),
  /** Read-only by default (AGENTS.md rule 1); write is granted per tool. */
  access: z.enum(['read', 'write']),
  /** Exactly what it may touch ("the Sparkplay ad account", "email to the cofounders only"). */
  scope: z.string().min(1).max(200),
  status: z.enum(['available', 'waiting']),
  /** For a tool that's waiting: what the owners need to set up. */
  waitingFor: z.string().min(1).max(200).optional(),
});
export type AgentTool = z.infer<typeof ToolSchema>;

export const AgentConfigSchema = z
  .strictObject({
    agent: z.string().regex(/^[a-z]+(-[a-z]+)*$/),
    owner: z.enum(OWNERS),
    level: z.enum(LEVELS),
    /** When it starts, per AGENTS.md's build order. */
    starts: z.enum(['now', 'closed beta', 'public launch']),
    tools: z.array(ToolSchema).min(1).max(12),
  })
  .refine((c) => c.tools.every((t) => t.status === 'available' || t.waitingFor), {
    message: 'Every waiting tool says what it is waiting for.',
  });
export type AgentConfig = z.infer<typeof AgentConfigSchema>;

export interface Agent {
  name: string;
  dir: string;
  prompt: string;
  config: AgentConfig;
  schedule: { cron: string; words: string };
  /** Tools it can't use yet, so it can't run for real. */
  waiting: AgentTool[];
}

/** Reads `schedule`: the first line is the cron expression (with `# words` after it). */
export function parseSchedule(text: string): { cron: string; words: string } {
  const line = text.split('\n').find((l) => l.trim() !== '') ?? '';
  const [cron = '', words = ''] = line.split('#').map((s) => s.trim());
  const fields = cron.replace(/^CRON_TZ=\S+\s+/, '').split(/\s+/);
  if (fields.length !== 5) throw new Error(`schedule: "${cron}" is not a 5-field cron line.`);
  return { cron, words };
}

/** Loads and checks one agent folder; throws with every problem found. */
export function loadAgent(dir: string): Agent {
  const name = dir.split(/[\\/]/).at(-1)!;
  const problems: string[] = [];
  const read = (file: string) => {
    const path = join(dir, file);
    if (existsSync(path)) return readFileSync(path, 'utf8');
    problems.push(`${name}: ${file} is missing.`);
    return '';
  };
  const prompt = read('prompt.md');
  const toolsText = read('tools.json');
  const scheduleText = read('schedule');
  if (problems.length) throw new Error(problems.join('\n'));
  const parsed = AgentConfigSchema.safeParse(JSON.parse(toolsText));
  if (!parsed.success)
    throw new Error(`${name}: tools.json: ${parsed.error.issues.map((i) => i.message).join('; ')}`);
  if (parsed.data.agent !== name)
    throw new Error(`${name}: tools.json names "${parsed.data.agent}" instead.`);
  if (prompt.trim().length < 200) throw new Error(`${name}: prompt.md is too short to be useful.`);
  return {
    name,
    dir,
    prompt,
    config: parsed.data,
    schedule: parseSchedule(scheduleText),
    waiting: parsed.data.tools.filter((t) => t.status === 'waiting'),
  };
}

/** Every agent in `agents/` (folders without a leading underscore or dot). */
export function loadAgents(root: string): Agent[] {
  return readdirSync(root, { withFileTypes: true })
    .filter((e) => e.isDirectory() && !/^[._]/.test(e.name) && e.name !== 'out')
    .map((e) => loadAgent(join(root, e.name)))
    .sort((a, b) => a.name.localeCompare(b.name));
}
