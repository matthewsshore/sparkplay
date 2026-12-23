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
Customer support (dry run works: reads a sample inbox, `sample-inbox.json`, or `--inbox <file>`,
and the senders' accounts from a copy of the dev database; hands safety, legal, press and anything
a kid wrote to a person, drafts replies only from the approved answers in `answers.json`, queues
refunds over Matt's limit, `SPARKPLAY_SUPPORT_REFUND_LIMIT_USD`, $0 (Matt's choice: every refund waits for him), and writes
`inbox-<date>.md` with bug tasks ready for `TASKS.md`; it sends, refunds and files nothing).
