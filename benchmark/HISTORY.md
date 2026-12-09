# Benchmark history

One row per benchmark run (reliability plan, `docs/RELIABILITY-PLAN.md`). Pass rate: full idea, no rescue.

| Date       | Commit  | Run             | Ideas | Passed   | First try | False failures | Mean looks | Cost   | Notes                                                                    |
| ---------- | ------- | --------------- | ----- | -------- | --------- | -------------- | ---------- | ------ | ------------------------------------------------------------------------ |
| 2026-11-22 |         | looks, Director | 9     | 5 (56%)  |           |                | 5.8        | $12.49 | before the rescue, endless worlds and the 12-03 collision change         |
| 2026-12-08 | c016c11 | looks, Director | 15    | 10 (67%) | 7         | 2              | 5.1        | $18.73 | the baseline (`BASELINE.md`)                                             |
| 2026-12-09 | 08f681b | looks, Director | 15    | 14 (93%) | 12        | 1              | 5.1        | $14.00 | Stage 2 (`REPORT-stage-2.md`); the false failure was fixed after the run |
