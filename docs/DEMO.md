# Demo script (3–5 minutes)

Use the seeded demo data (`npm run dev` with no Mongo → auto-seed): 3 users, 6 quizzes,
3 finished games with reports.

## 0:00 — Landing + join
1. Open the landing page. Show the PIN input, projector mock and “How it works”.
2. On a phone, open `/join/482913` style URL from a live game later.

## 0:20 — Host login + library
1. Sign in as `host1@demo.com` / `Host@123`.
2. Show the quiz grid (6 quizzes, covers, counts), search and the public library.
3. Open **Operating Systems — Deadlocks** in the builder.
4. Point out drag reorder, question types, time/points, inline validation and autosave.
5. Click **AI generate** → topic “Deadlocks in operating systems”, 3 questions → show the
   validated review screen → regenerate one → **Add 3 questions** → “Saved”.
   (With no key this is the deterministic Mock AI; with `GEMINI_API_KEY` it is Gemini.)

## 1:40 — Launch + lobby
1. Click **Host live** → choose **Team mode** or Solo → Launch.
2. Show the projector: PIN, QR, lobby names (and team colours in team mode).
3. Join 3 phones: two nicknames, then a duplicate to show the 409 suggestion, then a third
   player. Use the host X to kick one and show the phone block screen.

## 2:20 — Game loop + fairness
1. Start. Show the timer ring, answered counter and question on the projector.
2. Answer from phones (shapes + colours; one typed answer; one slider; one multi-select).
3. Skip to reveal early, show the chart, correct bar and personal “Correct +points”.
4. Leaderboard with rank deltas.
5. **Reload one phone mid-question** → same question + remaining time, score intact.
6. **Reload the host tab** → players see “Game paused”, host returns and resumes.
7. Reach the podium (confetti) → host opens the report.

## 3:40 — Report + admin
1. Report: summary cards, accuracy chart, hardest 3 questions, player table, CSV download.
2. Sign in as `admin@demo.com` / `Admin@123`.
3. Show live games/players metrics, users (activate/deactivate), public moderation (unpublish).
4. Mention the load test result: 300/300 players, 1500/1500 answers, ack p95 1.7 ms.

## 4:30 — Close
- API docs: `docs/API.md`, socket events: `docs/SOCKETS.md`, load test: `docs/LOADTEST.md`.
- Repo README has setup, credentials and known limitations.

## Test credentials

| Role | Email | Password |
|---|---|---|
| Admin | `admin@demo.com` | `Admin@123` |
| Host | `host1@demo.com` | `Host@123` |
| Host | `host2@demo.com` | `Host@123` |
