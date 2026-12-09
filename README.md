# QuizBlitz — PS 04 | Team <Team Name>

> **Live quiz arena** — hosts build a quiz, launch a room with a PIN + QR code, and players compete on their phones while the server owns the timer and the scoring.

Built for the End-Term Full Stack examination (PS 04 · Kahoot Battle). No Kahoot branding or assets are used.

---

## Team

| Name | Roll No. | GitHub | Primary responsibility |
|---|---|---|---|
| _fill in_ | | | Realtime / game engine |
| _fill in_ | | | Backend / reports |
| _fill in_ | | | AI / PDF |
| _fill in_ | | | Frontend / UI |

> Every member commits from their own account. See `PROMPTS.md` for the prompt log and `SPEC.md` for the technical contract.

## Live Links

- Frontend (local): http://localhost:5173
- Backend (local): http://localhost:5000
- Deployment: **local-first** (Render/Vercel configs land after the feature milestones)
- Demo video: _pending_

## Tech Stack

| Layer | Libraries |
|---|---|
| Client | React 18, Vite, React Router, Tailwind CSS, TanStack Query, React Hook Form + Zod, Framer Motion, Recharts, dnd-kit, qrcode.react, sonner, canvas-confetti, lucide-react |
| Server | Node.js, Express 4, Socket.io 4, Mongoose 8, Zod, JWT, bcryptjs, helmet, express-rate-limit, express-mongo-sanitize, multer, pdf-parse |
| Database | MongoDB (Atlas or local) with an automatic in-memory fallback |
| AI | Google Gemini (JSON mode) with a deterministic mock provider |

## Build Status

| Area | Status |
|---|---|
| Foundation (auth, DB fallback, shell) | ✅ Done |
| Quiz builder + library | ✅ Done |
| Live game engine + sockets | ✅ Done |
| Reconnect, pause, 300-player load test | ✅ Done |
| AI generation, reports, admin | ✅ Done |
| Slider questions + team mode | ✅ Done |
| Seed data, docs, polish | ⏳ M7 |

## Features

### Working now

- [x] Host signup / login / logout with bcrypt + JWT
- [x] Protected host routes and an admin role guard
- [x] Automatic database fallback: `MONGO_URI` → localhost → in-memory MongoDB
- [x] Auto-seeded demo accounts (memory mode)
- [x] Central JSON error shape + Zod request validation + rate-limited auth
- [x] Design system, responsive landing page, login/register with inline errors
- [x] Quiz builder: MCQ, MULTI, TRUE_FALSE, TYPE_ANSWER, POLL (+ SLIDER bonus)
- [x] Drag-to-reorder questions, images, time limits, points multipliers, autosave
- [x] Public library with search, subject filters, preview and copy
- [x] Image uploads (local storage) with MIME + size checks
- [x] Live game: PIN + QR lobby, host controls, server timers, early reveal
- [x] Speed/streak/double-point scoring, MULTI partial credit, typed answers, sliders, polls
- [x] Separate projector and phone layouts, reveal chart, leaderboard, podium
- [x] Player reconnect by token, pause/resume, duplicate-socket handling
- [x] Kick + device blocking, first-socket-wins duplicate sessions, stale-game boot cleanup
- [x] 300-player load test — ack p95 **1.7 ms**, join p95 **202 ms** (see `docs/LOADTEST.md`)
- [x] AI generation from a topic or text PDF, validated drafts, human review and regenerate
- [x] Reports: per-question accuracy, hardest questions, player table, CSV
- [x] Admin: metrics, users, role/active guards and public-quiz moderation
- [x] Slider questions and team mode (auto-balanced teams, average, team podium)

### Planned (P0/P1)

- [ ] Deployment configs and final demo video (M7/submission)

## Architecture

```
React SPA ──REST/JSON──► Express API ──► MongoDB
    │                        │
    └──── Socket.io ────────►│
                             └── in-memory LiveGame registry (phase, timers, scores, answer sets)
```

- The database is the durable record, **not** the live source of truth during a question.
- Answers are acknowledged from memory and flushed to MongoDB once per question at REVEAL.
- The quiz is deep-copied into the game at launch (`quizSnapshot`), so reports never drift.
- Full details: [`SPEC.md`](SPEC.md) · build plan: [`PLAN.md`](PLAN.md).

## Local Setup

**Prerequisites:** Node.js ≥ 20 and npm. MongoDB is optional — the app starts an in-memory database automatically.

```bash
# 1. install everything (root + server + client)
npm run install:all

# 2. optional: configure secrets (the app runs without this)
cp server/.env.example server/.env        # Windows: copy server\.env.example server\.env

# 3. run both apps
npm run dev
```

Open http://localhost:5173.

- API: http://localhost:5000
- Health: http://localhost:5000/api/v1/health (`db` tells you which database mode is active)

**No MongoDB?** The server logs a warning, starts `mongodb-memory-server`, and seeds the demo accounts. Data resets on restart. The first run downloads a MongoDB binary (~100 MB) and needs a one-time internet connection.

**Use a real database?** Put an Atlas or local URI in `server/.env` as `MONGO_URI` and run:

```bash
npm run seed
```

**Reset demo data:**

```bash
npm --prefix server run seed -- --reset
```

### npm 12 note

npm 12 blocks package install scripts by default. Both `package.json` files pin the scripts they need in `allowScripts` (`esbuild`, `mongodb-memory-server`). If you use an older npm, the field is ignored and everything still installs normally. If a build ever complains about `esbuild`, run:

```bash
npm install-scripts approve esbuild
```

## Test Credentials

| Role | Email | Password |
|---|---|---|
| Admin | `admin@demo.com` | `Admin@123` |
| Host (Ms. Sharma) | `host1@demo.com` | `Host@123` |
| Host (Mr. Rao) | `host2@demo.com` | `Host@123` |

Players never need an account — they join with a PIN and a nickname.

## Scripts

| Command | What it does |
|---|---|
| `npm run install:all` | Install root, server and client dependencies |
| `npm run dev` | Run API + Vite together |
| `npm run seed` | Seed demo accounts (and later quizzes/games) |
| `npm test` | Server unit + integration tests (Vitest) |
| `npm run loadtest` | 300 simulated players, 5 questions, latency report |
| `npm run build` | Production build of the client |

## API Documentation

- Contract, endpoints, socket events and scoring formulas: [`SPEC.md`](SPEC.md)
- Postman collection + socket event table: landing in M5 (`docs/`)

## Known Limitations

- JWT logout is stateless: the client discards the token.
- In-memory database mode loses data on restart (it re-seeds automatically).
- Live games are not recovered after a **server process** restart; client refresh/reconnect is supported.
- Single Node process; no Redis adapter / horizontal scaling.
- Text-based PDFs only (no OCR).
- Deployment is intentionally deferred until the feature milestones are complete.

---

_End-Term Full Stack Examination · PS 04 · For examination use only._
