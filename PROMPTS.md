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

<!-- Append one entry per feature. Example format:

### M1 — Auth foundation
**Prompt**
> Implement POST /api/v1/auth/register and /login ... [stack + files attached]

**Outcome**
Files created: ... Decisions: ... Bugs found: ...
-->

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
