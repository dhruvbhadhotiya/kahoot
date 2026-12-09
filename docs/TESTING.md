# Testing

## Automated

```bash
# 82 server unit + integration tests (Vitest + Supertest + in-memory MongoDB)
npm test

# 300-player load test (server must be running)
npm run loadtest
```

Coverage highlights:

| Area | Tests |
|---|---|
| Scoring | 895/700 examples, speed, double points, streak cap/reset, latency clamp, MULTI partial credit, typed normalisation, slider tolerance, poll streak, ranking ties, team averages |
| Engine | Full phase machine, early reveal (connected only), timer reveal, auto-advance, skip, late answer, duplicate answer, pause/resume, host disconnect, kick, podium, snapshots, no answer leak |
| Auth | Registration, hashing, duplicate email, weak password, role injection, disabled account, JWT errors |
| Quiz domain | All six types, invalid MCQ/typed answer, ownership, admin role, active-game delete guard, library privacy, uploads, search |
| Game REST | PIN, ownership, join/duplicate/locked/started, team assignment, host snapshot, list |
| Reports | Accuracy/hardest/player rows, CSV, owner-only, 409 before podium |
| AI | Mock generation, validation, regenerate, admin blocked, non-PDF rejection |
| Admin | Metrics, role guard, self-deactivate, last admin, moderation, deactivation login block |
| Resilience | Boot cleanup, nickname/profanity rules, reveal/leaderboard/podium snapshots |
| Seed | 3 users, 6 quizzes, 3 games, 35 players; idempotency; report from seeded game |

Browser walkthroughs (headless Chrome, not committed as project dependencies):
landing → auth → quiz grid → builder → AI review → library → host game with two phones →
all six types → skip → reconnect → pause/resume → leaderboard → podium → report/CSV →
admin metrics/moderation → team mode. No page errors; 409s only for intentional duplicate/kick
validation.

## Load test

| Metric | Result |
|---|---|
| Players | 300/300 |
| REST join p95 | 201.9 ms |
| Socket connect p95 | 1045.8 ms |
| Answers acked | 1500/1500 |
| Answer ack p95 | 1.7 ms |
| Errors | 0 |

See [`LOADTEST.md`](LOADTEST.md).

## Manual matrix (evaluator)

| Scenario | Expected |
|---|---|
| Wrong password | Inline error, 401 |
| Unauthorised quiz edit (another host) | 403 |
| Create MCQ with two correct options | Blocked client + server |
| AI generate with no key | Mock drafts, clearly labelled, review before add |
| AI PDF | Text extracted, drafts returned |
| Join duplicate nickname | 409 + suggestions |
| Join after start | 409 |
| Kick + rejoin same device | Blocked |
| Refresh phone mid-question | Same question/remaining time, score intact |
| Refresh host mid-question | Pause, then resume with pending question |
| Late answer | `ANSWER_WINDOW_CLOSED` |
| Poll | No points, streak unchanged |
| Slider | Tolerance/speed scoring, histogram |
| Team mode | Round-robin teams, average, winning team |
| Report CSV | Opens in Excel, accents intact |
| Admin deactivate host | Login blocked, JWT requests 401/403 |
| 360 px phone | No horizontal scroll |

## AI provider test

The real provider path was exercised with an OpenAI-compatible Gemini endpoint
(`/v1beta/openai/chat/completions`, model `gemini-3.5-flash-lite`): a 2-question topic request
returned validated drafts with HTTP 201. The automated test suite forces `AI_PROVIDER=mock` so it
never spends API quota. The key is stored only in the gitignored `server/.env`.
