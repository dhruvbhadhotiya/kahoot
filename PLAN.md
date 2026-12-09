# QuizBlitz — Build Plan

> Companion to `SPEC.md`. Work top to bottom; each milestone ends with a **Done when** gate.
> Rule: do not start a milestone until the previous gate is green in a fresh browser session.

**Current status:** all milestones complete. Only the team's deployment URLs and demo video remain.

---

## Dependency graph

```
M0 Plan
 └─► M1 Foundation (auth + DB fallback + shell)
      └─► M2 Quiz domain (CRUD + builder + library)
           └─► M3 Game core (engine + sockets + host/player screens)
                ├─► M4 Resilience & scale (reconnect + pause + load test)
                ├─► M5 AI + Reports + Admin
                └─► M6 Bonuses (slider + team mode)   ← after M3, can run parallel with M4/M5
                     └─► M7 Seed + polish + ship
```

M6 depends on the question-type abstraction from M2 and the engine from M3, but not on AI/reports. If time gets tight, ship M7 without M6 — P0/P1 marks come first.

---

## M0 — Plan & repo hygiene ✅

- [x] Read the problem statement end-to-end
- [x] Lock stack decisions (JS, Vite, Bearer JWT, Gemini + mock, slider + teams, full admin)
- [x] Write `SPEC.md` (models, REST, sockets, engine, scoring, security, UI)
- [x] Write `PLAN.md` (this file)
- [x] Start `PROMPTS.md`
- [x] `git init`, `.gitignore`, first commit
- [x] Root `package.json` scripts (`install:all`, `dev`, `seed`, `test`)

**Done when:** `SPEC.md` and `PLAN.md` are committed and the folder is a git repo. ✅

---

## M1 — Foundation ✅

### Server

- [x] `server/package.json` (ESM, nodemon dev script): express, mongoose, socket.io, zod, bcryptjs, jsonwebtoken, cors, helmet, morgan, express-rate-limit, express-mongo-sanitize, multer, pdf-parse, dotenv, vitest, supertest
- [x] `config/env.js` with defaults + production guards; `config/db.js` with the 4-step fallback and auto-seed in memory mode
- [x] `utils/AppError`, `asyncHandler`, `error` middleware, `notFound`
- [x] Models: `user`, `quiz` (full question validation), `game`, `player`, `aijob`
- [x] `auth` service/controller/routes + `requireAuth`/`requireRole`
- [x] Zod validators for auth
- [x] `GET /health` with `dbMode`
- [x] Central error shape + 404 handler
- [x] Seed stub with the 3 users so login is testable immediately

### Client

- [x] `client/package.json` (Vite React): react-router-dom, tailwind, @tanstack/react-query, react-hook-form, zod, sonner, lucide-react, framer-motion, recharts, qrcode.react, dnd-kit, canvas-confetti
- [x] Tailwind tokens from SPEC §15, base fonts, focus rings
- [x] `api/client.js` fetch wrapper (Bearer, 401 handling, error normalization)
- [x] `AuthContext` + token persistence + route guards
- [x] `AppShell`/`HostNav`, UI primitives (Button, Input, Card, Skeleton, EmptyState, ErrorState)
- [x] Pages: Landing, Login, Register, NotFound

**Done when:** register → login → reload keeps session → `/host/quizzes` shows a protected empty state; wrong password shows an inline error; server boots with no Mongo installed and `/health` says `memory`. ✅

**Verified:** register/login/me/duplicate/wrong-password/seed-admin via HTTP; 11 auth integration tests pass (`npm test`); client production build passes; Vite proxy reaches the API.

---

## M2 — Quiz domain ✅

- [x] Quiz service/controller/routes: list (pagination/search/sort), create, read, update, delete, duplicate
- [x] Ownership + admin checks in the service layer
- [x] Full Zod question validation (all 6 types) reused by AI later
- [x] `POST /uploads` with local-disk fallback + static serving + optional Cloudinary
- [x] Quiz list page: grid, cover, count, actions (edit/host/duplicate/delete), loading/empty/error
- [x] Builder: question list with dnd-kit reorder, question editor, option rows, type switcher, time/points settings, image upload, inline validation, debounced autosave, keyboard add-option
- [x] Delete/duplicate confirmation flows
- [x] `GET /library` + public preview + copy-to-library UI

**Done when:** a host can build a 5-question quiz mixing MCQ/TRUE_FALSE/TYPE_ANSWER/POLL, drag to reorder, upload an image, reload, edit, duplicate, delete; invalid MCQ (0 or 2 correct) is blocked client and server side; another host gets 403 on PATCH. ✅

**Verified:** headless Chrome walked landing → login → quiz grid → builder (autosave, add/delete question) → library preview with zero console errors; no 390px overflow. 21 server tests pass (auth + quiz domain + uploads). A 6-type quiz (including MULTI, POLL, SLIDER) was created, duplicated, searched and filtered by subject. One bug found and fixed: Mongoose's global `sanitizeFilter` was rewriting `$in` in the active-game check — removed in favour of `express-mongo-sanitize`.

---

## M3 - Game core (the heart) ✅

### Server

- [x] `scoring.service.js` pure functions + unit tests **first**
- [x] `game.engine.js` `LiveGame` (no socket imports): LOBBY/QUESTION/REVEAL/LEADERBOARD/PODIUM, injected emitter/clock/timers
- [x] Engine unit tests with fake timers: full 3-question game, early reveal, skip, idempotent answer, late answer
- [x] `registry.js` (pin→game, gameId→game, metrics)
- [x] `POST /games` with snapshot + PIN generation; `GET /games/:pin/info`; `POST /games/:pin/join` (token hash, nickname rules, deviceId)
- [x] Socket setup: handshake auth, rooms, host/player handlers, `ping:app`
- [x] Player payload builder that **strips answers**; assert in a test
- [x] Lobby throttling (500 ms), answer-count throttling (250 ms)
- [x] Reveal: distribution + personal results + bulkWrite persistence + stats
- [x] Host snapshot REST + `host:state`

### Client

- [x] `useGameSocket` hook with reconnect + latest-socket-wins handling
- [x] Join page: PIN context, nickname validation, suggestions on conflict, deviceId
- [x] Player screen (`/play`): phase-aware; shape buttons (SVG), TYPE_ANSWER input, answered/paused/waiting states, RTT ping every 5 s, remaining-time bar
- [x] Host game page: lobby (PIN, QR, live names, kick/lock/start), question stage with timer ring + answered counter, reveal chart, leaderboard
- [x] Controls bar: start/next/skip/end, connection indicator, host-only correct-answer toggle
- [x] Sound toggle (Web Audio, off by default)

**Done when:** open host on desktop + 3 phones/incognito windows, play a 5-question game start→podium; points match SPEC §9 exactly (895/700 examples); a DevTools socket frame shows no `isCorrect` before reveal; double-click only counts once; skip and next work; host refresh restores the screen. ✅ (verified with host + 2 phones; 300-player run is M4)

**Verified:** headless Chrome played a 6-question game start→podium with two phones:
duplicate nickname rejected, answer-locked state, host skip, reconnect mid-question, pause/resume, all six types, reveal chart, podium and personal final rank. Score 6,996 / 5 correct (poll excluded). 64 server tests pass (scoring, engine, auth, quiz, game REST). No console/page errors besides the intentional 409 on the duplicate nickname.

---

## M4 - Resilience & scale ✅

- [x] Player reconnect snapshot for every phase (question/reveal/leaderboard/podium)
- [x] Kick blocking by nickname/device; kicked socket disconnected
- [x] Pause on host disconnect + resume on reconnect (shift timers, 60 s message)
- [x] Replace old socket on duplicate player session (`session:replaced`)
- [x] Leaderboard rank deltas + framer-motion reorder
- [x] Podium animation + confetti + final rank personal event
- [x] Boot cleanup: abort stale LIVE games
- [x] Lobby/nickname profanity + suggestions
- [x] `loadtest/join-and-answer.js` + run at 300 players
- [x] Fix whatever the load test exposes (throttles, payload size, leaks)

**Done when:** refresh a phone mid-question and still answer with the same score; toggle network offline for a phone and rejoin; close the host tab and see "Waiting for host", reopen and resume with the same remaining time; 300-player run reports join p95 < 2 s and ack p95 < 200 ms; no unhandled rejections in the server log. ✅

**Verified:**
- Host page reloaded mid-question → server paused, REST + socket restored the question, host resumed, the phone left the paused overlay, and play continued.
- Kicked player was disconnected and the same device was blocked when rejoining with a new nickname (403 `KICKED`).
- Phone reloaded at the podium and restored its final rank.
- Load test: 300/300 joined; REST join p95 **201.9 ms**; socket connect p95 **1045.8 ms**; 1500/1500 answers acked; ack p95 **1.7 ms**; zero errors. See `docs/LOADTEST.md`.
- 70 server tests pass, including snapshots at REVEAL/LEADERBOARD/PODIUM, boot cleanup and nickname rules.

---

## M5 — AI, reports, admin ✅

### AI

- [x] `ai.service.js` provider interface: `gemini` + `mock`
- [x] `POST /ai/generate` multipart with PDF parse, 12k cap, Zod validation, one repair retry, `aijobs` record
- [x] `POST /ai/regenerate`
- [x] AI drawer + full review screen: edit/delete/regenerate, add to builder, mock badge
- [x] Rate limit + clear errors (no key, bad PDF, provider failure)

### Reports

- [x] `report.service.js` (summary, per-question accuracy, hardest 3, player table)
- [x] `GET /games/:id/report` + `.csv` with RFC-4180 escaping and ownership checks
- [x] Report list page + report page (summary cards, Recharts chart, hardest callouts, player table, CSV button)
- [x] Works for seeded finished games and live-finished ones; reads `quizSnapshot`

### Admin

- [x] `GET /admin/metrics` from engine registry + DB
- [x] Users list + activate/deactivate + role change guards (no self-deactivate, keep one admin)
- [x] Public quiz moderation + delete
- [x] Admin page with polling, demo-mode badge for memory DB

**Done when:** upload a text PDF → validated drafts → review → add; the builder rejects an invalid AI question; a finished game's report matches the played scores and CSV opens in Excel; admin can deactivate a host and that host's next request is 401/403. ✅

**Verified:**
- Real generated PDF → `pdf-parse` → 2 validated mock drafts (HTTP 201).
- Browser: AI generate → review → regenerate → add 3 → autosave to 8 questions.
- Report page with chart, hardest question, player table, CSV download; API JSON/CSV tests.
- Admin metrics/users/moderation; self-deactivate and last-admin guards.
- 80 server tests pass.

---

## M6 — Bonuses (slider + team mode) ✅

- [x] Slider question type in builder, validation, scoring, player slider UI, reveal histogram
- [x] Team mode toggle at launch, preset 4 teams, round-robin assignment, team shown on phone/lobby
- [x] Team score = average; team leaderboard top 5; podium includes winning team
- [x] Report includes team column/summary
- [x] Both default OFF so the core demo path is unchanged

**Done when:** a slider question scores by tolerance and speed; team mode shows the same individual winner plus a correct team average; toggling team mode off leaves everything identical to M3. ✅

**Verified:**
- Slider scored by tolerance/speed in the playthrough and appears in the report distribution.
- Host launch modal → Team mode → Aditya/Meera auto-assigned Red/Blue → team averages in leaderboard → “Winning team” on podium → team report.
- 80 tests still green; no page errors.

---

## M7 — Seed, polish, ship ✅

- [x] Full seed: 2 hosts + admin, 6 quizzes (all types), 3 finished games with reports
- [x] `npm run seed -- --reset` idempotency test
- [x] README from the PS template: team table, setup, credentials, features, architecture, known limitations
- [x] `.env.example` complete with comments
- [x] `docs/SOCKETS.md` + `docs/API.md` + Postman collection
- [x] `PROMPTS.md` finalized (planning + one entry per milestone)
- [x] Prettier/editorconfig added; debug console logs removed; dead files removed
- [x] Responsive audit at 360/768/1280/1920 (32 page/width checks, zero overflow)
- [x] Loading/empty/error/success audit on every data screen; reduced-motion CSS; keyboard Enter in option rows
- [x] Final test matrix via headless Chrome (host + 2 phones, AI, report, admin, team mode) and 82 server tests
- [x] Demo script (timestamped) in `docs/DEMO.md`
- [x] Load test results JSON + summary under `docs/`
- [ ] Live deployment URLs (chosen scope: local-first)
- [ ] 3–5 minute demo video (team to record)

**Done when:** a fresh clone on a machine without Mongo follows the README, sees seeded demo data, and completes a game + AI + report + admin + reconnect demo. ✅ (local-first)

**Verified:** fresh memory-mode boot auto-seeds 6 quizzes and 3 reports; seed CLI `--reset` prints 3 users / 6 quizzes / 3 games / 35 players; all 82 tests green; production build succeeds with route-level code splitting.

**Done when:** a fresh clone on a machine without Mongo follows the README, sees seeded demo data, and a full game + AI + report + admin + reconnect demo passes without touching a terminal.

---

## Risk register

| Risk | Likelihood | Mitigation |
|---|---|---|
| `mongodb-memory-server` binary download fails (offline/slow) | Medium | Document; allow `MONGO_URI` local/Atlas; retry; pin version |
| Node 24 vs package engine warnings | Low | Node ≥ 20 engines; avoid native modules (bcryptjs) |
| Socket reconnect loops / duplicate tabs | Medium | Single socket per screen, `session:replaced`, snapshot-first design |
| Gemini quota/JSON drift | Medium | Mock provider + Zod + repair retry + review screen |
| `pdf-parse` debug entrypoint quirk | High | Import `pdf-parse/lib/pdf-parse.js` directly |
| Timer drift/leaks across questions | Medium | One timer per phase, always clear on transition; engine tests with fake timers |
| 300-player local run overwhelms the laptop | Medium | Throttles, memory-only answers, small payloads; run server alone during test |
| Builder scope creep (autosave conflicts) | Medium | Debounced PATCH + server last-write-wins; no collaborative editing |
| Reports mismatch after quiz edits | Low | `quizSnapshot` enforced everywhere |

---

## Time-boxing suggestion (team of 4)

| Window | Work |
|---|---|
| First 2 h | M0 + M1 in parallel (server/client) |
| Next 4 h | M2 |
| Next 6 h | M3 (pair on engine + screens) |
| Next 3 h | M4 |
| Next 3 h | M5 |
| Next 2 h | M6 |
| Last 2 h | M7 + demo recording |

Divide by ownership from the PS: realtime lead (M3/M4), backend (M2/M5 reports), AI (M5 AI), frontend (M3/M6 screens), everyone on M7.
