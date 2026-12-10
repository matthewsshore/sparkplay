# Benchmark history

One row per benchmark run (reliability plan, `docs/RELIABILITY-PLAN.md`). Pass rate: full idea, no rescue.

| Date       | Commit  | Run                | Ideas | Passed    | First try | False failures | Mean looks | Cost   | Notes                                                                                         |
| ---------- | ------- | ------------------ | ----- | --------- | --------- | -------------- | ---------- | ------ | --------------------------------------------------------------------------------------------- |
| 2026-11-22 |         | looks, Director    | 9     | 5 (56%)   |           |                | 5.8        | $12.49 | before the rescue, endless worlds and the 12-03 collision change                              |
| 2026-12-08 | c016c11 | looks, Director    | 15    | 10 (67%)  | 7         | 2              | 5.1        | $18.73 | the baseline (`BASELINE.md`)                                                                  |
| 2026-12-09 | 08f681b | looks, Director    | 15    | 14 (93%)  | 12        | 1              | 5.1        | $14.00 | Stage 2 (`REPORT-stage-2.md`); the false failure was fixed after the run                      |
| 2026-12-10 | 374db24 | looks, fresh       | 15    | 13 (87%)  |           |                | 4.8        | $17.19 | 15 held-out ideas (`LOOKS-FRESH.md`); judge spread 0.5 (`LOOKS-STEADY.md`)                    |
| 2026-12-10 | e00200d | looks, Ludo        | 15    | 15 (100%) |           |                | 5.5        | $19.57 | 3D maker on (`REPORT-looks-step-1.md`); before the animal and hero fixes                      |
| 2026-12-10 | c8e2899 | looks, fresh, Ludo | 15    | 13 (87%)  |           |                | 5.2        | $16.10 | 3D maker on, animal fix in; hero fix came after the run                                       |
| 2026-12-10 | 6ae89ca | looks, Ludo        | 15    | 15 (100%) |           |                | 5.5        | $11.46 | set dresser, step 2 (`REPORT-looks-step-2.md`); 8 re-dresses hit a missing model, fixed after |
| 2026-12-10 | 6ae89ca | looks, fresh, Ludo | 7     | 6 (86%)   |           |                | 5.8        | $5.32  | cut short by the key's usage limit; same 6 games 5.0 in step 1                                |
