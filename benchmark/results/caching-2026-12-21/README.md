# Caching measurement

Run on 2026-12-21 with `pnpm bench:caching`: the same spec built before the caching change, then twice after it.

| Build | Commit | Passed | Attempts | Input | Cache reads | Cache writes | Of which 1-hour | Output | Cost |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| before | 3537cbb | yes | 2 | 15,391 | 45,931 | 53,342 | 0 | 13,848 | $0.614 |
| after-1 | 5c9a72d | yes | 2 | 10,211 | 100,350 | 4,048 | 0 | 13,247 | $0.346 |
| after-2 | 5c9a72d | yes | 2 | 10,222 | 101,427 | 3,128 | 0 | 15,931 | $0.395 |

Total: $1.36. Compare builds with the same number of attempts: a fix round costs more than caching saves.
