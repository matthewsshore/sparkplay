# Sparkplay's business agents

Each folder is one agent from [`AGENTS.md`](../AGENTS.md), which is the source of truth for what
it does, what it can touch and who approves what:

- `prompt.md`: its role and rules;
- `tools.json`: owner, automation level, and the exact tools it gets (each `available`, or
  `waiting` with what the owners need to set up);
- `schedule`: when it runs (a cron line, then `#` and plain words).

`pnpm agent list` shows them; `pnpm agent <name> --dry-run` runs one without acting outside:
outputs, the approval queue (`approvals.jsonl`) and the change log (`changes.jsonl`) go to
`agents/out/` (not committed). Real runs wait for the owners to decide where agents run
(proposed: scheduled Claude Code tasks) and to give each agent its tools. A test checks every
folder (`packages/agents`).

Now: chief of staff (dry run works), finance analyst, marketing analyst, social (waiting for
access). Closed beta: trust and safety (dry run works: reads the unreviewed safety events from a
copy of the web app's dev database, `apps/web/.data/db` or `SPARKPLAY_DB_DIR`, and writes the
review queue `review-<date>.md` and a case in the approval queue for every flag and pattern; it
decides nothing).
