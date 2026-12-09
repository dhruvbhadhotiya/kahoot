# PROMPTS.md — QuizBlitz

> Running log of the key prompts used to build this project, in order.
> Each entry: the prompt (verbatim or lightly abridged) → what it produced.
> This file is part of the submission; keep it honest and append as we build.

---

## Planning

### 1. Read the problem statement
**Prompt**
> Read `@Problem_Statement.md`

**Outcome**
Summarised PS 04 (Kahoot Battle): roles, P0/P1/P2 requirements, server-authoritative timing, scoring, AI, reports, rubric, and the viva constraint that every member must explain their code.

### 2. Planning mode + environment
**Prompt**
> plan first and also ask me questions about it for decisions.
> Environment: I have an AI API key (Gemini/OpenAI/Groq). Implement both MongoDB and local; fall back to local if no MongoDB.

**Outcome**
Chose a plan-first workflow. Established that the app must run without a running MongoDB, so the server gets a 4-step connection fallback (env URI → localhost → memory server → auto-seed).

### 3. Locked stack decisions
**Prompt**
> JavaScript or TypeScript? React + Vite or Next.js? Bearer token or cookies? Which AI provider? Admin depth? Deployment?

**Outcome**
JavaScript, React + Vite, Bearer JWT in localStorage, Google Gemini, full P1 admin, local-first deployment (later). Exact decisions table lives in `SPEC.md` §0.

### 4. Bonus scope + product name
**Prompt**
> Which optional P2 bonuses do you want in scope?
> What should we call the product?

**Outcome**
Slider questions + team mode selected; assignment mode and Redis adapter out of scope. Product named **QuizBlitz**.

### 5. Write the technical contract
**Prompt**
> Write `SPEC.md` and `PLAN.md` for QuizBlitz: data models, REST API, socket events, phase machine, scoring formulas, AI flow, reports, security, UI system, milestones and acceptance gates.

**Outcome**
`SPEC.md` (single source of truth) and `PLAN.md` (M0–M7 with “Done when” gates and a risk register).

---

## Build log

### M1 — Foundation (auth + DB fallback + shell)

**Prompt**
> Implement the M1 foundation exactly as specified in `SPEC.md`: Express app with the 4-step DB fallback (env URI → localhost → `mongodb-memory-server` + auto-seed), Mongoose models for user/quiz/game/player/aijob, JWT auth with Zod validation, central error shape and health endpoint. Client: React + Vite + Tailwind tokens, API wrapper, auth context, protected routes, and Landing/Login/Register/NotFound.

**Outcome**
- Server: `config/{env,db,constants}`, full models (question validation enforced twice), auth service/controller/routes, `requireAuth`/`requireRole`, rate limiting, helmet/CORS, error middleware, seed stub with 3 demo accounts.
- Client: design tokens + fonts, `api/client.js`, `AuthContext`, `RequireAuth`/`GuestOnly`, app shell/nav, UI primitives, landing page with PIN + projector mock, login/register forms with inline errors and demo-account fill, 404.
- Tests: 11 auth integration tests (`server/tests/auth.test.js`) covering hashing, no hash leak, role injection rejection, duplicate email, disabled accounts and token errors.
- Gotcha found: npm 12 blocks install scripts (`esbuild`, `mongodb-memory-server`) unless approved; `allowScripts` is now pinned in both `package.json` files so a fresh `npm install` works.

**Verified**
- `GET /api/v1/health` → `{ db: "memory" }` with no MongoDB installed.
- Register → login → `/auth/me` returns the user; wrong password 401; duplicate email 409; seeded admin logs in.
- `npm test` → 11/11 passing. `npm run build` (client) succeeds. Vite proxy `/api` reaches the server.

### M2 — Quiz domain (builder + library)

**Prompt**
> Implement the quiz domain: CRUD with ownership checks, full Zod validation for all six question types, image uploads to local disk, a drag-to-reorder builder with autosave and inline validation, the quiz grid, and the public library with preview/copy.

**Outcome**
- Server: quiz validator/service/controller/routes, duplicate/copy (own or PUBLIC), search/pagination/sort, delete blocked when a game is active, subject facet endpoint, image upload with MIME/size checks.
- Client: real quiz grid with search + pagination, create modal, three-column builder (sortable list, full question editor for all types, settings panel), debounced autosave with "Saved/Fix fields" status, best-effort save on route change, public library with subject chips + preview modal + one-click copy.
- Tests: 10 more integration tests (21 total) covering all question types, invalid questions, ownership, admin role, active-game delete guard, library privacy and uploads.
- Bug found: Mongoose `sanitizeFilter` was wrapping the legitimate `$in` status filter and causing a 404 on delete. Removed it; `express-mongo-sanitize` remains the input boundary.

**Verified**
- Headless Chrome (Puppeteer, temp tooling): landing → login → grid → builder → add/delete question → autosave → library → preview, with zero page/console errors.
- Mobile 390px: no horizontal overflow on landing or quiz grid.
- `npm test` → 21/21. `npm run build` → success.

### M3 — Game core (engine + sockets + projector/phone)

**Prompt**
> Build the live game: pure scoring functions, a socket-free phase machine with server timers, throttled fan-out, REST create/join with hashed player tokens, socket auth/rooms, and separate projector and phone screens for all phases.

**Outcome**
- Server: `scoring.service.js` (speed, streak, MULTI ratio, type normalisation, slider tolerance, poll), `game.engine.js` (LOBBY→QUESTION→REVEAL→LEADERBOARD→PODIUM, early reveal, skip, pause/resume, host socket tracking), registry, throttled emitter (lobby 500 ms, count 250 ms), serialised persistence queue, game REST + socket handlers.
- Client: join screen with suggestions, phone controller (shapes/colours, multi-select, typed answer, slider, RTT compensation, locked state), projector screen (QR lobby, timer ring, answer counts, reveal chart, leaderboard, podium/confetti), controls, sound toggle.
- Tests: 34 scoring/engine tests + 9 game REST tests; 64 total.
- Bug found: `express-mongo-sanitize` + `sanitizeFilter` and a DB-only join guard (fixed); result header score was stale until a snapshot (fixed by updating `me` on `answer:result`).

**Verified**
- Two-phone headless playthrough of all six question types, host skip, pause/resume, mid-question reload, duplicate nickname, leaderboard and podium; no page errors.
- Reconnect restored the current question and score; the phone was not falsely marked as answered.

### M4 — Resilience & scale (300 players)

**Prompt**
> Add the resilience work: reconnect snapshots for every phase, kick/device blocking, pause on host disconnect, duplicate-session handling, boot cleanup for stale games, nickname rules, and a load-test script that joins 300 players and answers every question.

**Outcome**
- Server: serialised persistence queue, host-socket pause/resume with `question:time` re-sync, stale-game boot abort, nickname/device kick blocking, `loadtest/join-and-answer.js`.
- Client: reconnect-safe screens, session-replaced/kicked fatal states, podium restore, case/time handling for frozen timers.
- Tests: 6 more tests (70 total) including reveal/leaderboard/podium snapshots, boot cleanup and nickname rules.
- Fixed the host-reload race where a stale REST snapshot could overwrite the live socket state; the socket `host:state` always wins.

**Verified**
- Headless host reload mid-question: paused → resumed, phone left the pause overlay, game continued.
- Kicked player blocked on rejoin from the same device with a new nickname (403).
- Phone reload at podium restored the final rank.
- `npm run loadtest`: **300/300 joined · 1500/1500 answers acked · join p95 201.9 ms · socket p95 1045.8 ms · ack p95 1.7 ms · 0 errors** → PASS. Raw result in `docs/loadtest-300.json`.

### M5 — AI, reports, admin

**Prompt**
> Add AI generation from a topic or PDF with validated drafts and human review; reports with per-question accuracy, hardest questions, player results and CSV; and an admin panel for metrics, users and public-quiz moderation.

**Outcome**
- AI: Gemini JSON provider + deterministic mock, `pdf-parse` with 12k cap, Zod validation + one repair retry, `aijobs` records, regenerate, in-builder generate/review modals.
- Reports: `report.service.js` recomputes stats from the played answers, JSON + CSV endpoints with owner checks, report list/detail pages with Recharts, hardest callouts and CSV download.
- Admin: metrics (registry + DB), users with role/active guards, public moderation, delete, polling UI.
- Tests: 10 more (80 total).

**Verified**
- Generated a real PDF with Chrome, uploaded it, and received validated drafts (201).
- Browser: AI review → regenerate → add 3 questions → autosave; report + CSV; admin metrics/users/unpublish; no page errors.

### M6 — Slider + team mode

**Prompt**
> Finish the chosen bonuses: confirm slider scoring end-to-end and add a team-mode launch option with round-robin teams, averages, a team podium and team report.

**Outcome**
- Launch modal (solo/team) in the quiz grid and builder; team mode default off.
- Team names/colours in the projector lobby, phone badge, team average leaderboard, winning team on the podium and team columns in the report.
- Slider already covered by the question editor, player control, scoring and reveal histogram.

**Verified**
- Team E2E: two phones auto-assigned Red/Blue, Q1/Q2 played, winning team on podium, “Team averages” in the report; no page errors.

### M7 — Seed, docs, polish

**Prompt**
> Finish the submission: full demo seed (3 users, 6 quizzes, 3 finished games), README, API/socket/Postman docs, a 3–5 minute demo script, responsive audit, and final test pass.

**Outcome**
- Seed: 6 quizzes covering all types, 3 finished games (12/8/15 players) with real answers/stats/scores, idempotent re-run and `--reset`; auto-seeds in memory mode.
- Docs: README, `docs/API.md`, `docs/SOCKETS.md`, `docs/DEMO.md`, `docs/TESTING.md`, `docs/LOADTEST.md`, Postman collection.
- Polish: route-level lazy loading (main bundle 1.17 MB -> 398 KB), builder grid fix, Prettier/editorconfig, Cloudinary fallback, final screenshots.
- Responsive audit: 32 page/width checks at 360/768/1280/1920, zero overflow; no page errors.

**Verified**
- Fresh boot auto-seeds 6 quizzes / 3 reports; host1 report list shows all three finished games.
- Seed CLI `--reset`: 3 users, 6 quizzes, 3 games, 35 players; second run is a no-op.
- 82 tests pass; production build passes.

### Post-M7 — Live AI endpoint + Wi-Fi

**Prompt**
> Use this OpenAI-compatible Gemini endpoint (`AI_BASE_URL`, `AI_API_KEY`, `AI_MODEL`) and make the dev server reachable from phones on the same Wi-Fi.

**Outcome**
- AI service now supports any OpenAI-compatible `/chat/completions` endpoint with Bearer auth, JSON response format, token usage and the existing Zod validation/repair flow. Native Gemini remains when `AI_BASE_URL` is empty. Key stored only in the gitignored `server/.env`.
- Vite binds `0.0.0.0`; private LAN origins are allowed in development; the lobby warns when opened on `localhost`; QR uses the LAN origin.
- Tests forced to `AI_PROVIDER=mock` so they never spend quota.

**Verified**
- Real request: 2-question topic → provider `gemini` → validated drafts (201).
- LAN: `http://192.168.31.23:5173` loads, proxies the API, and host Socket.io reaches “Live” via the Vite WebSocket proxy.
