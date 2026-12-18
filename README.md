# QuizBlitz - PS 04 | Team <Team Name>

> Live quiz arena: hosts build a quiz, launch a room with a PIN + QR code, and players compete on
> their phones while the server owns the timer and the scoring.

Built for the End-Term Full Stack examination (PS 04, Kahoot Battle). No Kahoot branding or assets
are used.

---

## Team

| Name | Roll No. | GitHub | Primary responsibility |
|---|---|---|---|
| _fill in_ | | | Realtime / game engine |
| _fill in_ | | | Backend / reports |
| _fill in_ | | | AI / PDF |
| _fill in_ | | | Frontend / UI |

> Every member commits from their own account. The prompt log is in `PROMPTS.md`; the technical
> contract is in `SPEC.md`.

## Live Links

- Frontend (local): http://localhost:5173
- Backend (local): http://localhost:5000
- Deployment: local-first (Render/Vercel configs can be added on submission day)
- Demo video: _pending_

## Run in 30 seconds

```bash
npm install
npm run dev
```

Open http://localhost:5173. No MongoDB or `.env` is required: the server starts an in-memory
MongoDB and seeds the demo data automatically.

**Phones on the same Wi-Fi:** open the **Network** URL Vite prints (e.g.
`http://192.168.1.23:5173`) on the host laptop, not `localhost`. The QR code then uses that LAN
address. Allow Node.js on Private networks in Windows Firewall. See [`RUN.md`](RUN.md) for details,
troubleshooting and real-database setup.

## Tech Stack

| Layer | Libraries |
|---|---|
| Client | React 18, Vite, React Router, Tailwind CSS, TanStack Query, React Hook Form + Zod, Framer Motion, Recharts, dnd-kit, qrcode.react, sonner, canvas-confetti, lucide-react |
| Server | Node.js, Express 4, Socket.io 4, Mongoose 8, Zod, JWT, bcryptjs, helmet, express-rate-limit, express-mongo-sanitize, multer, pdf-parse, Cloudinary |
| Database | MongoDB (Atlas or local) with an automatic in-memory fallback |
| AI | Any OpenAI-compatible provider (OpenRouter / Gemini) with a deterministic mock provider |

## Build Status

| Area | Status |
|---|---|
| Foundation (auth, DB fallback, shell) | Done |
| Quiz builder + library | Done |
| Live game engine + sockets | Done |
| Reconnect, pause, 300-player load test | Done |
| AI generation, reports, admin | Done |
| Slider questions + team mode | Done |
| Seed data, docs, polish | Done (video/deploy pending) |

## Features

- [x] Host signup / login / logout with bcrypt + JWT; admin role guard
- [x] Automatic database fallback: `MONGO_URI` -> localhost -> in-memory MongoDB + seed
- [x] Central JSON error shape, Zod validation, rate limits, helmet, sanitisation, CORS
- [x] Quiz builder: MCQ, MULTI, TRUE_FALSE, TYPE_ANSWER, POLL, SLIDER
- [x] Drag-to-reorder, question images, time limits, points multipliers, autosave, inline errors
- [x] AI generation from a topic or text PDF (12k cap), Zod validation + repair retry, review screen, regenerate
- [x] Public library with search, subject chips, preview and copy
- [x] Live game: unique 6-digit PIN, QR lobby, lock/kick, projector controls
- [x] Server-authoritative phases and timers, early reveal, pause/resume, host controls
- [x] Speed + streak scoring, double points, MULTI partial credit, typed answers, sliders, polls
- [x] No answer leak before REVEAL (`isCorrect` stripped from every player payload)
- [x] Separate projector and phone layouts, reveal chart, leaderboard, podium/confetti
- [x] Player reconnect by token, host reload/resume, kicked device blocking, stale-game cleanup
- [x] Reports: summary, per-question accuracy chart, hardest 3, player table, CSV (Excel BOM)
- [x] Admin: live metrics, users, activate/deactivate, role guards, public-quiz moderation
- [x] Team mode: round-robin teams, average score, team leaderboard and winning team
- [x] 300-player load test: **300/300 joined, 1500/1500 answered, ack p95 1.7 ms**
- [x] Seed: 3 users, 6 quizzes covering every type, 3 finished games with 35 players

### Pending for submission

- [ ] Live deployment URLs and the 3-5 minute demo video

## Architecture

```text
React SPA (Vite)
   |  REST/JSON + Bearer JWT
   v
Express API (5000)  --->  MongoDB (durable record)
   |
   |  Socket.io rooms: game / game:host / player
   v
In-memory LiveGame registry
   phase machine + server timers + scores + answer sets
```

- The database is the durable record, **not** the live source of truth during a question.
- Answers are acknowledged from memory; MongoDB is written once per question at REVEAL.
- The quiz is deep-copied into the game at launch (`quizSnapshot`), so reports never drift.
- Details: [`SPEC.md`](SPEC.md) and [`PLAN.md`](PLAN.md).

## Local Setup

**Prerequisites:** Node.js >= 20 and npm. MongoDB is optional: the app starts an in-memory
database automatically and seeds the demo data.

```bash
# 1. install everything (root + server + client)
#    A plain `npm install` also works: the root postinstall installs both workspaces.
npm run install:all

# 2. optional: configure secrets (the app runs without this)
cp server/.env.example server/.env        # Windows: copy server\.env.example server\.env

# 3. run both apps
npm run dev
```

Open http://localhost:5173. API: http://localhost:5000.
Health: http://localhost:5000/api/v1/health (`db` shows the active database mode).

**No MongoDB?** The server starts `mongodb-memory-server` and seeds 3 users, 6 quizzes and 3
finished reports. Data resets on restart. The first run downloads a MongoDB binary (~600 MB).

**Use a real database?** Put an Atlas/local URI in `server/.env` as `MONGO_URI`, then:

```bash
npm run seed
# reset only the demo data
npm --prefix server run seed -- --reset
```

In memory mode the running server already seeds on every boot; the `seed` command is mainly for a
real `MONGO_URI` (or for checking the seed in a separate process).

**AI:** set `AI_PROVIDER=gemini`, `AI_BASE_URL` and `AI_API_KEY` in `server/.env`; without a key
the mock provider is used and the review screen shows a "Mock AI" badge. The implementation supports
any OpenAI-compatible `/chat/completions` endpoint; the default example uses Gemini's OpenAI-compatible
API. `GEMINI_API_KEY` is a legacy fallback. `.env` is gitignored - never commit the key.

**Images:** local `server/uploads/` by default; set `CLOUDINARY_URL` to use Cloudinary instead.

### npm 12 note

npm 12 blocks package install scripts by default. Both `package.json` files pin the scripts they
need in `allowScripts` (`esbuild`, `mongodb-memory-server`). With older npm the field is ignored.
If a build complains about `esbuild`:

```bash
npm install-scripts approve esbuild
```

## Demo Data

The seed creates:

| User | Role | Password |
|---|---|---|
| `admin@demo.com` | Admin | `Admin@123` |
| `host1@demo.com` | Host (Ms. Sharma) | `Host@123` |
| `host2@demo.com` | Host (Mr. Rao) | `Host@123` |

6 quizzes cover every question type; 3 finished games (12, 8 and 15 players) have reports ready
on `/host/reports`.

## Scripts

| Command | What it does |
|---|---|
| `npm run install:all` | Install root, server and client dependencies |
| `npm run dev` | Run API + Vite together |
| `npm run seed` | Seed demo data |
| `npm test` | Server unit + integration tests (Vitest) |
| `npm run test:client` | Client unit + component tests (Vitest + Testing Library) |
| `npm run test:all` | Server + client test suites |
| `npm run loadtest` | 300 simulated players, 5 questions, latency report |
| `npm run build` | Production build of the client |

## API Documentation

- REST: [`docs/API.md`](docs/API.md)
- Socket.io events: [`docs/SOCKETS.md`](docs/SOCKETS.md)
- Postman: [`docs/QuizBlitz.postman_collection.json`](docs/QuizBlitz.postman_collection.json)
- Scoring rules and data model: [`SPEC.md`](SPEC.md)

## Testing

```bash
npm test             # 82 server tests: scoring, engine, auth, quiz, game, reports, AI, admin, seed
npm run test:client  # 82 client tests: validation, drafts, API client, hooks, UI components
npm run loadtest
```

- Browser walkthroughs cover every flow with headless Chrome, including two phones, reconnect,
  pause/resume, all six types, AI review, reports and admin.
- Load test: 300/300 joined, REST join p95 201.9 ms, socket connect p95 1045.8 ms,
  1500/1500 answers, ack p95 1.7 ms, zero errors. See [`docs/LOADTEST.md`](docs/LOADTEST.md).
- Manual matrix: [`docs/TESTING.md`](docs/TESTING.md) · demo script: [`docs/DEMO.md`](docs/DEMO.md).

## Known Limitations

- JWT logout is stateless: the client drops the token.
- In-memory DB mode loses data on restart (it re-seeds automatically).
- Live games are not recovered after a **server process** restart; they are closed as `aborted`
  with partial reports. Client refresh/reconnect is fully supported.
- Single Node process; no Redis adapter / horizontal scaling.
- Text-based PDFs only (no OCR).
- Kick blocking uses token/nickname/device, not IP (classrooms share one NAT IP).
- Deployment is intentionally deferred; local setup is complete and reproducible.
- Wi-Fi mode binds Vite to all interfaces for development. Use `CLIENT_URL` plus a production
  build/reverse proxy for a permanent LAN deployment.

---

_End-Term Full Stack Examination - PS 04 - For examination use only._
