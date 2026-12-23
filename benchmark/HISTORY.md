# Benchmark history

One row per benchmark run (reliability plan, `docs/RELIABILITY-PLAN.md`). Pass rate: full idea, no rescue.

| Date       | Commit  | Run             | Ideas | Passed   | First try | False failures | Mean looks | Cost   | Notes                                                                                                |
| ---------- | ------- | --------------- | ----- | -------- | --------- | -------------- | ---------- | ------ | ---------------------------------------------------------------------------------------------------- |
| 2026-11-22 |         | looks, Director | 9     | 5 (56%)  |           |                | 5.8        | $12.49 | before the rescue, endless worlds and the 12-03 collision change                                     |
| 2026-12-08 | c016c11 | looks, Director | 15    | 10 (67%) | 7         | 2              | 5.1        | $18.73 | the baseline (`BASELINE.md`)                                                                         |
| 2026-12-09 | 08f681b | looks, Director | 15    | 14 (93%) | 12        | 1              | 5.1        | $14.00 | Stage 2 (`REPORT-stage-2.md`); the false failure was fixed after the run                             |
| 2026-12-21 | ec7f553 | looks, Director | 15    | 13 (87%) | 8         | 1              | 5.5        | $17.30 | ready looks keep their scenery (D1); judged on full-resolution frames (`REPORT-looks-2026-12-21.md`) |

## Caching (roadmap C1)

2026-12-21, `pnpm bench:caching` and the looks run above (`results/caching-2026-12-21/README.md`). Three builds of the same spec: $0.61 before caching, then $0.35 and $0.40 after, but nearly all of that gap is the first build paying to write the manual. Measured fairly, the conversation cache saves $0.25 of $12.72 of coder cost (2%), and the 1-hour manual is read 7 minutes later for $0.009 instead of written again for $0.217. Both stay on.

## Make anything (roadmap D5)

| Date       | Commit  | Ideas | 3D pieces made | Flat pieces drawn | Placeholder shapes in 3D frames | Ludo credits               | OpenAI and Claude | Notes                                                                                               |
| ---------- | ------- | ----- | -------------- | ----------------- | ------------------------------- | -------------------------- | ----------------- | --------------------------------------------------------------------------------------------------- |
| 2026-12-21 | ddef433 | 5     | 5 of 13        | 3 of 3            | 5                               | 132 (balance), 146 counted | $0.90             | every hero and enemy failed: Ludo won't animate a body that isn't human-shaped (`made/2026-12-22/`) |
| 2026-12-22 | a17b3b7 | 5     | 13 of 13       | 3 of 3            | 1                               | 132                        | $0.90             | the same ideas after the creature fix and flat sprites (`REPORT-made-2026-12-22.md`)                |
