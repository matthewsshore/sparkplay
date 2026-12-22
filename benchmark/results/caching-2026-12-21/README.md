# Caching measurement

Run on 2026-12-21 with `pnpm bench:caching`: the same spec built before the caching change, then twice after it.

| Build   | Commit  | Passed | Attempts | Input  | Cache reads | Cache writes | Of which 1-hour | Output | Cost   |
| ------- | ------- | ------ | -------- | ------ | ----------- | ------------ | --------------- | ------ | ------ |
| before  | 3537cbb | yes    | 2        | 15,391 | 45,931      | 53,342       | 0               | 13,848 | $0.614 |
| after-1 | 5c9a72d | yes    | 2        | 10,211 | 100,350     | 4,048        | 0               | 13,247 | $0.346 |
| after-2 | 5c9a72d | yes    | 2        | 10,222 | 101,427     | 3,128        | 0               | 15,931 | $0.395 |

Total: $1.36. Compare builds with the same number of attempts: a fix round costs more than caching saves.

## What it means

**Keep both parts of the caching on. The saving is real but small: about 2% of what the coder costs.** The table above makes it look like 40%, and that is an effect of the order the builds ran in.

- **"before" paid to write the agent manual (43,346 tokens, $0.22) and the two later builds read it for $0.01 each**, because they ran within 5 minutes of it. That is also why "Of which 1-hour" is 0. The QA test writer's prompt was warm for them in the same way. Take those writes out and "before" costs about $0.36, the same as "after" ($0.35 and $0.40).
- **The conversation cache, measured on the looks run of the same day** (36 coder calls over 15 games, `games/generated/.builds/*/build-log.json`): the conversation cost $0.93 with the cache, and would have cost $1.19 at the plain input price. That saves $0.25 of the $12.72 the coder cost. A build that passes on its first try pays a little more (under half a cent); one with two fix rounds saves about 3 cents.
- **The 1-hour manual, checked with three small calls** through the build's own `buildRequest` ($0.36 in all): a call after a gap wrote it once ($0.347, at the 1-hour price), and a call 7 minutes later read it for $0.009. A 5-minute cache would have written it again ($0.217). So it pays for itself as soon as one more build comes 5 to 60 minutes later; a build with nothing in the hour after it pays $0.13 more.
- **The conversation's cache still lasts 5 minutes.** One of the 21 fix calls (knight-castle, attempt 2) came later than that and wrote its conversation again, a cent or two.

**Where the money is:** $11.48 of the coder's $12.72 (90%) is what it writes, which caching doesn't touch. The 12 "improve looks" attempts cost about $4 of that, and 3 of them raised the score (see `benchmark/REPORT-looks-2026-12-21.md`).
