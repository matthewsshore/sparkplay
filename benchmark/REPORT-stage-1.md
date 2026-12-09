# Reliability plan, Stage 1 report

1. **What changed:** nothing in how games are built or tested. New: `pnpm export-games` (kids' games off the server), `pnpm qa:flake` (QA run many times on the same games), and the measurements: `FLAKE.md`, `FAILURES.md`, `BASELINE.md`, `HISTORY.md`.
2. **The numbers:**

| Measure               | Today                                                      |
| --------------------- | ---------------------------------------------------------- |
| Pass rate (no rescue) | 10 of 15 (67%)                                             |
| First-attempt pass    | 7 of 15                                                    |
| False failures        | 2 of 5 failed ideas; 8 of 10 failed attempts on the server |
| Flakiness             | none in 145 runs on 18 games                               |
| Mean looks            | 5.1                                                        |
| Cost and time         | $1.25 and 7.5 minutes an idea                              |

3. **Didn't work or still unknown:** the server had only 2 built games; scenarios written again each run (the other half of the flake test) wasn't run; the earlier 10-idea set wasn't rerun, since the app no longer builds sneak peeks; 4 failures stay unclear because their attempt's code isn't kept.
4. **Decisions for Matt:**
   - Approve Stage 2's first step (`docs/qa/stage-2-plan.md`): promises checked by code, then model-written tests as advice.
   - Fix the ready-world matcher now (a real bug that wastes whole builds; small).
   - Keep each attempt's code so unclear failures can be replayed (small; disk only).
