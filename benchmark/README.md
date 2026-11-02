# Benchmark

`ideas/ideas.json` holds 50 kid-style game ideas used to measure the whole pipeline. They vary by
genre (flying, platformer, runner, top-down, shooter, tap, and some with no matching block), by
age style (a 5-year-old's "i want a dragon that flys" to a 12-year-old's detailed rules), and by
detail (vague or detailed). Seven should be **redirected** rather than built: franchise copies,
chat between players, a real person, a photo of the kid, too scary, and far too big.

Each idea: `id`, `text` (as the kid typed it), `age`, `genre`, `detail`, `expect` (`build` or
`redirect`) and an optional `note`.

## Running it

```bash
pnpm bench                                    # all 50; needs SPARKPLAY_ANTHROPIC_API_KEY (or ANTHROPIC_API_KEY)
pnpm bench --only dragon-stars,mario-copy     # some ideas (doesn't overwrite RESULTS.md)
pnpm bench --stages sneak-peek --parallel 4   # peeks only, 4 at a time
```

For each idea:

1. **Draft:** a one-shot stand-in for Pixel turns the idea into a Game Spec, or redirects it.
2. **Sneak peek:** the build loop (coder → sandboxed QA → fix, at most 3 attempts).
3. **Launch:** the build loop again, extending the approved peek.

Outcomes: `pass`, `fail`, `redirected` (correct), `wrongly-redirected`, `missed-redirect` (built
nothing, but should have redirected), `draft-failed`, `error`.

Results go to `RESULTS.md` (summary against the Phase 0 targets plus one row per idea) and
`results/<date>.json` (raw).
