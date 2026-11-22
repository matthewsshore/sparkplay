/**
 * Where agents write (AGENTS.md rules 3 and 4): their outputs (briefs, drafts, reports), the
 * approval queue, and the change log. For now a folder (`agents/out/`, not committed; change it
 * with `SPARKPLAY_AGENTS_OUT`); where it lives for real is an open decision for the owners.
 *
 * In a dry run, agents write their outputs and queue approvals the same way, but every change
 * they would make outside is logged as `dryRun: true` and not done.
 */
import { appendFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { AgentConfig } from './agent.js';

export interface Approval {
  id: string;
  agent: string;
  /** Who decides: the owner of the area (the chief of staff routes it). */
  owner: AgentConfig['owner'];
  level: Exclude<AgentConfig['level'], 'runs on its own'>;
  /** What is being asked, in one line. */
  summary: string;
  details?: string;
  status: 'pending' | 'approved' | 'declined';
  createdAt: string;
  decidedAt?: string;
  /** Who decided (an owner's email or name). */
  decidedBy?: string;
}

export interface Change {
  agent: string;
  at: string;
  /** What changed outside ("posted to Instagram", "emailed the brief"). */
  what: string;
  /** The approval it rests on, or "runs on its own". */
  approvedBy: string;
  /** Logged, not done. */
  dryRun: boolean;
}

export class AgentStore {
  constructor(readonly dir: string) {}

  /** Writes an output (a brief, a draft) for the chief of staff and the owners to read. */
  writeOutput(agent: string, file: string, content: string): string {
    const folder = join(this.dir, agent);
    mkdirSync(folder, { recursive: true });
    const path = join(folder, file);
    writeFileSync(path, content);
    return path;
  }

  private file(name: string) {
    mkdirSync(this.dir, { recursive: true });
    return join(this.dir, name);
  }

  private readLines<T>(name: string): T[] {
    const path = this.file(name);
    if (!existsSync(path)) return [];
    return readFileSync(path, 'utf8')
      .split('\n')
      .filter((l) => l.trim() !== '')
      .map((l) => JSON.parse(l) as T);
  }

  /** Adds an item to the approval queue. Agents never act on it until it is approved. */
  queueApproval(item: Omit<Approval, 'id' | 'status' | 'createdAt'>, now = new Date()): Approval {
    const all = this.approvals();
    const approval: Approval = {
      ...item,
      id: `a${all.length + 1}`,
      status: 'pending',
      createdAt: now.toISOString(),
    };
    this.saveApprovals([...all, approval]);
    return approval;
  }

  approvals(status?: Approval['status']): Approval[] {
    const all = this.readLines<Approval>('approvals.jsonl');
    return status ? all.filter((a) => a.status === status) : all;
  }

  /** An owner's decision (people only: no agent calls this). */
  decide(id: string, status: 'approved' | 'declined', by?: string, now = new Date()): Approval {
    const all = this.approvals();
    const found = all.find((a) => a.id === id);
    if (!found) throw new Error(`No approval ${id}.`);
    if (found.status !== 'pending') throw new Error(`Approval ${id} is already ${found.status}.`);
    Object.assign(found, { status, decidedAt: now.toISOString(), ...(by && { decidedBy: by }) });
    this.saveApprovals(all);
    return found;
  }

  private saveApprovals(all: Approval[]) {
    writeFileSync(
      this.file('approvals.jsonl'),
      all.map((a) => JSON.stringify(a)).join('\n') + (all.length ? '\n' : ''),
    );
  }

  /** Records a change made outside (or, in a dry run, one that would have been). */
  logChange(change: Omit<Change, 'at'>, now = new Date()): Change {
    const entry: Change = { ...change, at: now.toISOString() };
    appendFileSync(this.file('changes.jsonl'), `${JSON.stringify(entry)}\n`);
    return entry;
  }

  changes(): Change[] {
    return this.readLines<Change>('changes.jsonl');
  }
}
