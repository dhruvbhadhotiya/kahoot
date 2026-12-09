# 300-player load test

Script: [`server/loadtest/join-and-answer.js`](../server/loadtest/join-and-answer.js)

```bash
cd server
npm run loadtest
# optional knobs
PLAYERS=300 QUESTIONS=5 JOIN_CONCURRENCY=20 \
LOADTEST_BASE_URL=http://localhost:5000 npm run loadtest
```

The script logs in as the seeded host, creates a throwaway 5-question quiz, launches a game,
joins 300 players over REST, opens 300 Socket.io clients, starts the game, answers every
question from every player, and drives the host through all five reveals to the podium.

## Result — 2026-12-09

| Metric | Value |
|---|---|
| Players requested / joined | **300 / 300** |
| REST join p50 / p95 / p99 | 135.4 / **201.9** / 245.4 ms |
| Socket connect p50 / p95 / p99 | 773.8 / **1045.8** / 1067.3 ms |
| Total join phase | 2,172 ms |
| Answers acknowledged | **1500 / 1500** |
| Answer ack p50 / p95 / p99 | 1.0 / **1.7** / 2.9 ms |
| Rejected / failed answers | 0 |
| Errors | 0 |

**Targets:** REST join p95 < 2,000 ms ✅ · socket connect p95 < 2,000 ms ✅ · answer ack p95 < 200 ms ✅.

Raw result: [`loadtest-300.json`](loadtest-300.json).

Notes

- Run against the local in-memory MongoDB; the production path (Atlas) will add DB latency to
  joins only. Answer acks never touch the database (memory + batched write at reveal).
- The throttles from SPEC §7.4 are active during this run: lobby list 500 ms, host counter 250 ms.
- The host drives reveals with `host:next`; with 300 players the server still performs only one
  `bulkWrite` per question at reveal.
