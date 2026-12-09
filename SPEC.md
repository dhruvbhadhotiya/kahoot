# QuizBlitz — Technical Specification

> **PS 04 · Kahoot Battle — Live Quiz Arena**
> Single source of truth for implementation. If code and this document disagree, one of them is a bug.
> Status: **v1.0 (planning locked)** · Last updated: 2026-12-09

---

## 0. Locked decisions

| Decision | Choice | Why |
|---|---|---|
| Language | **JavaScript** (ESM on server, ES2022 on client) | Matches the PS folder names; fastest to explain in viva |
| Client | **React 18 + Vite** + Tailwind | SPA, trivial socket wiring, no SSR overhead |
| Server | **Node + Express 4 + Socket.io 4** | Required stack |
| Database | **MongoDB via Mongoose 8**, with automatic **in-memory fallback** | Zero-setup demo; Atlas/local when available |
| Auth | **JWT Bearer access token**, 7-day expiry, stored in `localStorage` | Simple, consistent, matches PS API table |
| Passwords | `bcryptjs`, 10 rounds | No native build step on Windows |
| AI | **OpenAI-compatible provider** (OpenRouter / Gemini) via `AI_BASE_URL` + `AI_API_KEY`, model configurable; deterministic **mock provider** fallback | Provider-independent, demo-safe |
| Admin | Full P1 panel (users, moderation, metrics) | Chosen scope |
| P2 bonuses | **Slider questions** + **Team mode** | Chosen scope |
| Deployment | Local-first now, configs later | Chosen scope |
| Product name | **QuizBlitz** | No Kahoot branding |
| Ports | server `5000`, client `5173` | Standard |
| Package manager | `npm` | Installed |

### Decisions made unilaterally (flag now if you disagree)

1. **Team mode** auto-assigns players round-robin to 4 preset teams (Red/Blue/Yellow/Green) at join. No manual team picking, no team captain.
2. **Joining is allowed only during LOBBY.** Late join mid-game is rejected; reconnect with a valid token always works.
3. **Logout is stateless** — the client drops the JWT. No server-side denylist.
4. **A game becomes `ENDED` when it enters PODIUM** so the PIN is freed and the report is immediately available; the podium screen can still be shown from memory after that.
5. **No server-restart game recovery.** Games in `LIVE`/`PAUSED` at boot are marked `aborted` and closed with whatever was persisted at the last reveal. Client refresh/reconnect is fully supported; process restart is not.
6. **Uploads** go to local `server/uploads/` served statically unless `CLOUDINARY_URL` is set.
7. **If no AI key is configured**, the mock provider generates deterministic, clearly-labelled draft questions.
8. **Kicked-player blocking** uses the player token, nickname, and a client-generated `deviceId` (localStorage). IP blocking is deliberately avoided because a classroom shares one NAT IP.

---

## 1. Product summary

Hosts build quizzes (manually or with AI), launch a live game that shows a 6-digit PIN and QR code, and drive a projector screen through LOBBY → QUESTION → REVEAL → LEADERBOARD → … → PODIUM. Players join anonymously on phones with a nickname and act as controllers. The server owns timers and scoring.

**Roles**

- **Host** (registered): own quizzes, AI drafts, live control, reports.
- **Player** (anonymous): join by PIN, answer, reconnect, final rank.
- **Admin** (seeded): users, public-quiz moderation, live metrics.

**Non-goals:** OCR for scanned PDFs, assignment/self-paced mode, Redis multi-instance adapter, native apps, i18n.

---

## 2. Architecture

```
┌────────────────────────────┐        HTTPS / JSON        ┌─────────────────────────────┐
│  React SPA (Vite, 5173)    │ ─────────────────────────► │  Express API (5000)         │
│                            │                            │                             │
│  Landing / Join            │                            │  /api/v1/auth               │
│  Player controller         │                            │  /api/v1/quizzes            │
│  Host projector            │        Socket.io WS        │  /api/v1/ai                 │
│  Builder                   │ ◄────────────────────────► │  /api/v1/games              │
│  Reports / Admin           │                            │  /api/v1/library /admin     │
└────────────────────────────┘                            │                             │
                                                           │  ┌───────────────────────┐  │
                                                           │  │ In-memory LiveGame    │  │
                                                           │  │ registry (hot state)  │  │
                                                           │  │ phase + timers +      │  │
                                                           │  │ scores + answer sets  │  │
                                                           │  └──────────┬────────────┘  │
                                                           │             │ batched writes│
                                                           │  ┌──────────▼────────────┐  │
                                                           │  │ MongoDB / Mongoose    │  │
                                                           │  │ users quizzes games   │  │
                                                           │  │ players aijobs        │  │
                                                           │  └───────────────────────┘  │
                                                           └─────────────────────────────┘
```

**Key principle:** the database is the *durable record*, never the live source of truth during a question. Answers land in memory, are acknowledged immediately, and are flushed to Mongo once per question at REVEAL.

---

## 3. Repository layout

```
D:\BTech\Full_Stack\
├── SPEC.md
├── PLAN.md
├── PROMPTS.md
├── README.md                     # filled at M7
├── .gitignore
├── package.json                  # root scripts (install:all, dev, seed, test)
├── docs/
│   ├── SOCKETS.md                # event contract + example frames
│   ├── API.md                    # endpoint reference
│   └── QuizBlitz.postman_collection.json
├── server/
│   ├── package.json
│   ├── .env.example
│   ├── uploads/                  # gitignored (local image fallback)
│   ├── scripts/seed.js
│   ├── loadtest/join-and-answer.js
│   ├── tests/                    # vitest + supertest
│   └── src/
│       ├── index.js              # boot: db → http → socket → listen
│       ├── app.js                # express app (testable, no listen)
│       ├── config/{env.js,db.js,constants.js}
│       ├── models/{user,quiz,game,player,aijob}.model.js
│       ├── routes/{auth,quiz,ai,game,library,admin,upload,health}.routes.js
│       ├── controllers/*.controller.js
│       ├── services/{auth,quiz,scoring,ai,report,game,player,upload}.service.js
│       ├── realtime/
│       │   ├── index.js          # io setup, auth middleware, room wiring
│       │   ├── game.engine.js    # LiveGame class (no socket imports)
│       │   ├── registry.js       # pin→LiveGame, gameId→LiveGame, metrics
│       │   ├── host.handlers.js
│       │   └── player.handlers.js
│       ├── middlewares/{auth,validate,error,rateLimit,upload}.js
│       ├── validators/{auth,quiz,game,ai,admin}.validator.js
│       └── utils/{AppError,asyncHandler,pin,nickname,csv,logger}.js
└── client/
    ├── package.json
    ├── .env.example
    ├── vite.config.js            # proxy /api + /socket.io → :5000
    └── src/
        ├── main.jsx, App.jsx, index.css
        ├── api/{client.js,auth.js,quizzes.js,games.js,ai.js,admin.js,library.js}
        ├── socket/{socket.js,useGameSocket.js}
        ├── context/AuthContext.jsx
        ├── hooks/{useRequireAuth,useCountdown,usePlayerSession}.js
        ├── components/
        │   ├── ui/               # Button, Input, Modal, Skeleton, Toast, EmptyState, ErrorState
        │   ├── game/             # AnswerButton, TimerRing, RevealChart, Leaderboard, Podium, QuestionStage, PlayerControls
        │   ├── quiz/             # QuestionList, QuestionEditor, OptionRow, SettingsPanel
        │   └── layout/           # AppShell, HostNav, PageHeader
        └── pages/
            ├── Landing.jsx, Login.jsx, Register.jsx
            ├── Join.jsx, Play.jsx
            ├── host/{QuizList,QuizBuilder,HostGame,ReportList,Report,Library,Admin}.jsx
            └── NotFound.jsx
```

---

## 4. Environment & configuration

### `server/.env.example`

```env
# Server
PORT=5000
NODE_ENV=development

# Database: if MONGO_URI is set it wins; otherwise localhost is tried; otherwise memory.
MONGO_URI=
MONGO_DB_NAME=quizblitz
DB_CONNECT_TIMEOUT_MS=3000
USE_MEMORY_DB=false          # true = skip Mongo/local and force in-memory

# Auth
JWT_SECRET=change_me
JWT_EXPIRES_IN=7d

# Client
CLIENT_URL=http://localhost:5173

# AI (leave key empty to use the deterministic mock provider)
AI_PROVIDER=gemini           # gemini | mock
AI_BASE_URL=https://generativelanguage.googleapis.com/v1beta/openai
AI_API_KEY=
AI_MODEL=gemini-3.5-flash-lite
# Optional legacy fallback
GEMINI_API_KEY=

# Media (optional; falls back to local uploads/)
CLOUDINARY_URL=

# Game rules
ANSWER_GRACE_MS=500
MAX_PLAYERS_PER_GAME=300
HOST_DISCONNECT_GRACE_MS=60000
QUESTION_PREVIEW_MS=900
REVEAL_AUTO_ADVANCE_MS=5000

# Uploads
MAX_IMAGE_MB=5
MAX_PDF_MB=10
```

### `client/.env.example`

```env
VITE_API_URL=http://localhost:5000
VITE_SOCKET_URL=http://localhost:5000
```

### Database fallback logic (`config/db.js`)

1. `USE_MEMORY_DB=true` → start `mongodb-memory-server`, auto-seed, `dbMode = 'memory'`.
2. `MONGO_URI` set → connect with `serverSelectionTimeoutMS = DB_CONNECT_TIMEOUT_MS`; on failure log and continue.
3. Else try `mongodb://127.0.0.1:27017/quizblitz`.
4. On failure → `mongodb-memory-server`, auto-seed, `dbMode = 'memory'`.
5. `GET /api/v1/health` returns `{ db: 'mongo' | 'local' | 'memory', uptime }`; the admin UI shows a “Demo data (in-memory)” badge.
6. Memory mode wipes on restart and re-runs the seed automatically, so the demo is always populated.

> First `mongodb-memory-server` run downloads a MongoDB binary (~600 MB). Document this in the README; it needs a one-time internet connection.

---

## 5. Data model (Mongoose)

All schemas use `{ timestamps: true }`. Subdocument `_id`s are kept. JSON output strips `__v` and never exposes `passwordHash` or `tokenHash`.

### 5.1 `users`

| Field | Type | Rules |
|---|---|---|
| `name` | String | 2–60, trimmed |
| `email` | String | unique, lowercase, valid email |
| `passwordHash` | String | bcryptjs, select:false |
| `role` | String enum | `HOST` \| `ADMIN`, default `HOST` |
| `isActive` | Boolean | default true |

Indexes: `{ email: 1 } unique`.

### 5.2 `quizzes`

| Field | Type | Rules |
|---|---|---|
| `ownerId` | ObjectId ref User | required |
| `title` | String | 3–120 |
| `description` | String | ≤ 500 |
| `coverUrl` | String | optional |
| `visibility` | enum | `PRIVATE` \| `PUBLIC`, default `PRIVATE` |
| `subject` | String | ≤ 50, optional |
| `timesPlayed` | Number | default 0 |
| `questions` | subdoc[] | 1–100, ordered |

**Question subdocument**

| Field | Type | Rules |
|---|---|---|
| `type` | enum | `MCQ` \| `MULTI` \| `TRUE_FALSE` \| `TYPE_ANSWER` \| `POLL` \| `SLIDER` |
| `text` | String | 1–200 |
| `imageUrl` | String | optional |
| `options` | `[{ id, text, isCorrect }]` | `id` is a short slug (`a`,`b`,`c`,`d`); 2–4 options |
| `acceptedAnswers` | String[] | 1–5 for `TYPE_ANSWER` |
| `slider` | `{ min, max, step, correctValue, tolerance, unit }` | required for `SLIDER` |
| `timeLimitSec` | Number | int 5–120 |
| `pointsMultiplier` | Number | `0` \| `1` \| `2` |
| `order` | Number | position, mirrored from array index |
| `difficulty` | enum | `EASY` \| `MEDIUM` \| `HARD` (AI + manual, optional) |
| `bloomTag` | String | optional (AI) |
| `explanation` | String | optional, shown at REVEAL |

**Validation matrix**

| Type | Options | Correct rules | Other |
|---|---|---|---|
| `MCQ` | 2–4 | exactly 1 `isCorrect` | — |
| `MULTI` | 2–4 | ≥ 1 `isCorrect`, at least one wrong option recommended | — |
| `TRUE_FALSE` | exactly 2 (`True`, `False`) | exactly 1 `isCorrect` | — |
| `TYPE_ANSWER` | 0 | `acceptedAnswers.length ≥ 1` | — |
| `POLL` | 2–4 | no `isCorrect` | points forced 0 |
| `SLIDER` | 0 | — | `min < max`, `step > 0`, `correctValue ∈ [min,max]`, `tolerance > 0` |

Option texts must be unique case-insensitively within a question. `pointsMultiplier` is forced to `0` for `POLL`.

Indexes: `{ ownerId: 1, createdAt: -1 }`, `{ visibility: 1, subject: 1 }`, text search on `title`/`description` (or regex fallback).

### 5.3 `games`

| Field | Type | Notes |
|---|---|---|
| `quizId` | ObjectId ref Quiz | |
| `hostId` | ObjectId ref User | |
| `pin` | String | 6 digits, always stored for history |
| `activePin` | String | **unique sparse**; unset when game ends |
| `status` | enum | `LOBBY` \| `LIVE` \| `ENDED` |
| `phase` | enum | `LOBBY` \| `QUESTION` \| `REVEAL` \| `LEADERBOARD` \| `PODIUM` \| `ENDED` |
| `paused` | Boolean | default false |
| `locked` | Boolean | lobby lock |
| `teamMode` | Boolean | default false |
| `quizSnapshot` | Question[] | deep copy at launch |
| `teams` | `[{ id, name, color }]` | preset when `teamMode` |
| `currentIndex` | Number | default 0 |
| `startedAt` / `endedAt` | Date | |
| `aborted` | Boolean | true if server restarted mid-game |
| `stats` | `[{ qIndex, answeredCount, correctCount, accuracy, avgResponseMs, distribution: [{ key, count }] }]` | written at REVEAL |
| `finalPlayerCount` | Number | written at PODIUM |

Indexes: `{ activePin: 1 } unique sparse`, `{ hostId: 1, createdAt: -1 }`, `{ pin: 1, status: 1 }`.

> **Snapshot rule:** reports always read `quizSnapshot`, never the live quiz. Editing/deleting a quiz after launch cannot change a played game's report.

### 5.4 `players`

| Field | Type | Notes |
|---|---|---|
| `gameId` | ObjectId ref Game | |
| `nickname` | String | display form 2–15 |
| `nicknameLower` | String | uniqueness key |
| `tokenHash` | String | sha256 of random 32-byte token, `select:false` |
| `deviceId` | String | client-generated UUID; blocked if kicked |
| `ipHash` | String | sha256(ip + salt), telemetry only |
| `teamId` | String | null unless team mode |
| `score` | Number | default 0 |
| `streak` | Number | current streak |
| `bestStreak` | Number | |
| `totalResponseMs` | Number | tie-breaker |
| `answers` | Answer[] | one per qIndex |
| `connected` | Boolean | |
| `kicked` | Boolean | |
| `joinedAt` | Date | tie-breaker |

**Answer subdocument:** `{ qIndex, optionIds: [String], text: String, sliderValue: Number, correct: Boolean|null, points: Number, streakBonus: Number, responseMs: Number, answeredAt: Date }`

Indexes: `{ gameId: 1, score: -1 }`, `{ gameId: 1, nicknameLower: 1 } unique`, `{ tokenHash: 1 }`, `{ gameId: 1, deviceId: 1 }`.

### 5.5 `aijobs`

`hostId`, `source` (`TOPIC`\|`PDF`), `status` (`DONE`\|`FAILED`), `topic`, `count`, `types[]`, `difficulty`, `provider`, `draftQuestions[]`, `error`, `tokensUsed`, `createdAt`.

Index: `{ hostId: 1, createdAt: -1 }`.

### 5.6 Write policy (hot state vs DB)

| Moment | DB write |
|---|---|
| Player joins | 1 insert (`players`) |
| Answer submit | **none** — memory only |
| REVEAL | 1 `bulkWrite` of answers/scores for players who answered + 1 game stats update |
| LEADERBOARD | none |
| PODIUM | final `bulkWrite`, `game.status = ENDED`, unset `activePin`, `timesPlayed += 1` |
| Lobby lock/kick | immediate single update |

---

## 6. REST API

Base: `/api/v1`. JSON everywhere except multipart uploads.

**Success:** `{ success: true, data, message? }`
**Error:** `{ success: false, error: { code, message, details? } }`
Status codes: 200/201/400/401/403/404/409/429/500.

List endpoints accept `page`, `limit` (max 100), `sort` (e.g. `-createdAt`), `search` and return `{ items, page, limit, total, totalPages }`.

| Method | Endpoint | Access | Body / query | Result |
|---|---|---|---|---|
| POST | `/auth/register` | public | `{name,email,password}` | `{user,token}` (role always HOST) |
| POST | `/auth/login` | public | `{email,password}` | `{user,token}` |
| GET | `/auth/me` | auth | — | `{user}` |
| POST | `/auth/logout` | auth | — | `{success:true}` (client clears token) |
| GET | `/quizzes` | host | `page,limit,search,sort` | own quizzes |
| POST | `/quizzes` | host | full quiz | created quiz |
| GET | `/quizzes/:id` | owner/admin | — | quiz |
| PATCH | `/quizzes/:id` | owner | partial quiz | updated |
| DELETE | `/quizzes/:id` | owner | — | deleted (409 if a live game uses it) |
| POST | `/quizzes/:id/duplicate` | host/admin | — | copy owned by caller (own or PUBLIC quiz) |
| POST | `/uploads` | host/admin | multipart `file` | `{url}` (image whitelist) |
| POST | `/ai/generate` | host | multipart: `pdf?`, `topic?, count, types[], difficulty` | `{aiJobId, provider, questions[]}` drafts, **not saved** |
| POST | `/ai/regenerate` | host | `{question, type, difficulty, topic?}` | one draft question |
| GET | `/ai/jobs/:id` | owner | — | job + drafts (refresh-safe review) |
| POST | `/games` | host | `{quizId, teamMode?}` | `{gameId, pin, quizTitle, teamMode}` |
| GET | `/games` | host | `page,limit,status` | own games (reports nav) |
| GET | `/games/:pin/info` | public | — | `{pin, quizTitle, hostName, status, phase, playerCount, teamMode, locked}` (no answers) |
| POST | `/games/:pin/join` | public | `{nickname, deviceId?}` | `{gameId, playerId, playerToken, nickname, teamId}` |
| GET | `/games/:pin/host` | owner | — | host snapshot (game + players + current question w/ answers if reveal) |
| GET | `/games/:id/report` | owner/admin | — | report JSON |
| GET | `/games/:id/report.csv` | owner/admin | — | text/csv download |
| GET | `/library` | host | `search,subject,page,limit` | PUBLIC quizzes |
| GET | `/library/:id` | host | — | PUBLIC quiz preview |
| GET | `/admin/metrics` | admin | — | liveGames, playersOnline, users, quizzes, publicQuizzes |
| GET | `/admin/users` | admin | `search,page,limit,role` | users |
| PATCH | `/admin/users/:id` | admin | `{isActive?, role?}` | updated user |
| GET | `/admin/quizzes` | admin | `search,page,limit` | all quizzes + owner |
| PATCH | `/admin/quizzes/:id` | admin | `{visibility}` | moderated quiz |
| DELETE | `/admin/quizzes/:id` | admin | — | delete |
| GET | `/health` | public | — | `{status, db, uptime}` |

**Ownership checks** run in the service layer, not just the route. `403 FORBIDDEN` for someone else's quiz/game; `404` if the record does not exist.

**PIN:** 6 random digits (`crypto.randomInt(100000, 1000000)`), retry on active collision (max 10). The PIN is unique among non-ended games only; `activePin` is unset at PODIUM so it can be recycled.

**Join rules:** game must exist, `status = LOBBY`, `locked = false`, not full (`MAX_PLAYERS_PER_GAME`), nickname valid and not taken, device not blocked. Response includes a raw player token (only time it is ever sent); DB stores only its hash.

---

## 7. Realtime design

### 7.1 Connection & auth

```js
// Player
io(SOCKET_URL, { auth: { role: 'player', pin: '482913', playerToken: '<raw>' } })

// Host
io(SOCKET_URL, { auth: { role: 'host', token: '<jwt>', gameId: '<id>' } })
```

Handshake middleware verifies the JWT (host) or hashes the token and finds the player (player), then attaches `socket.data = { role, gameId, playerId, userId }`. Failures emit `connect_error` with `{ code, message }` and disconnect.

**Rooms**

- `game:{gameId}` — everyone (host + players)
- `game:{gameId}:host` — host sockets only
- `player:{playerId}` — personal results (or direct `socket.id`)

**Duplicate sessions:** last socket wins. The previous socket receives `session:replaced` and is disconnected.

### 7.2 Event contract

Directions: `C→S` client to server, `S→C` server to client.

| Event | Dir | Payload | Notes |
|---|---|---|---|
| `player:connect` | C→S | ack callback | server returns the full snapshot (see 7.3) |
| `host:state` | S→host | snapshot | sent on host socket connect/resume; includes correct answers |
| `lobby:players` | S→all | `{players:[{nickname,teamId}], count, locked}` | full list, **throttled to 1 per 500 ms** |
| `host:start` | C→S host | ack | LOBBY → QUESTION 0; requires ≥ 1 player |
| `host:next` | C→S host | ack | REVEAL→LEADERBOARD / LEADERBOARD→next QUESTION / last REVEAL→PODIUM |
| `host:skip` | C→S host | ack | QUESTION → REVEAL immediately |
| `host:end` | C→S host | ack | PODIUM/any → ENDED, cleans up |
| `host:lock` | C→S host | `{locked}` ack | lobby lock toggle |
| `host:kick` | C→S host | `{playerId}` ack | kick + block device/nickname |
| `host:pause` / `host:resume` | C→S host | ack | manual pause (optional UI) |
| `question:show` | S→all | `{index,total,type,text,imageUrl,options:[{id,text}],slider?,timeLimitSec,releasedAt,serverNow,remainingMs}` | **never** contains `isCorrect`/`acceptedAnswers` |
| `question:host` | S→host only | `question:show` fields + `{correctIds,correctValue,tolerance,acceptedAnswers,explanation}` | host-only reveal of the answer |
| `answer:submit` | C→S player | `{questionIndex, optionIds?, text?, sliderValue?, clientElapsedMs?, rttMs?}` | ack below |
| `answer:ack` | S→player ack | `{accepted:true}` or `{accepted:false, code, message}` | codes: `ANSWER_WINDOW_CLOSED`, `ALREADY_ANSWERED`, `GAME_PAUSED`, `INVALID_ANSWER`, `RATE_LIMITED` |
| `answer:count` | S→host | `{answered,total}` | **throttled to 1 per 250 ms** |
| `question:reveal` | S→all | `{index,correctIds,correctValue?,tolerance?,distribution:[{key,count,isCorrect?}],answeredCount,accuracy,avgResponseMs}` | distribution is per option or 10 slider buckets or top-5 text answers |
| `answer:result` | S→player | `{correct,points,streak,streakBonus,totalScore,rank,teamScore?}` | personal; sent once at REVEAL |
| `leaderboard` | S→all | `{top:[{rank,playerId,nickname,score,delta}], teams?:[...], me?:...}` | top 5; `delta = previousRank - newRank` |
| `game:podium` | S→all | `{top3:[...], teams?:[...]}` | personal rank sent via `answer:result`/`player:final` |
| `player:final` | S→player | `{rank,score,correctCount,accuracy}` | final rank on podium |
| `game:paused` / `game:resumed` | S→all | `{reason}` | players see “Waiting for host…” |
| `session:replaced` | S→old socket | `{reason}` | duplicate tab |
| `app:error` | S→any | `{code,message}` | non-fatal socket errors |
| `ping:app` | both | `{t0}` ack `{t0,serverNow}` | client measures RTT every 5 s |

Host control events use Socket.io ack callbacks: `cb({ok:true,data})` / `cb({ok:false,code,message})`.

### 7.3 Snapshot shapes

**Player snapshot** (ack of `player:connect`, also used after phase changes if the client requests it):

```json
{
  "game": { "id": "...", "pin": "482913", "quizTitle": "...", "status": "LIVE", "phase": "QUESTION", "paused": false, "teamMode": true, "playerCount": 42 },
  "me": { "playerId": "...", "nickname": "Aditya", "score": 895, "streak": 1, "rank": 3, "teamId": "red", "teamName": "Red", "kicked": false },
  "question": { "index": 0, "total": 10, "type": "MCQ", "text": "...", "imageUrl": null, "options": [{"id":"a","text":"..."}], "timeLimitSec": 20, "releasedAt": 1700000000000, "serverNow": 1700000001000, "remainingMs": 19000, "answered": false, "myAnswer": null },
  "reveal": null,
  "leaderboard": null,
  "podium": null
}
```

`question` is present only in QUESTION/REVEAL/LEADERBOARD (after reveal it includes `myAnswer`, not other players' answers). `reveal` contains the public reveal payload + `my` result. **No `isCorrect` or `acceptedAnswers` is ever present in a player snapshot before REVEAL.**

**Host snapshot** adds `players[]`, `answeredCount`, and the host-only correct answer fields while in QUESTION.

### 7.4 Fan-out budget (300 players)

- Answer submit: **1 in-memory write + 1 ack to the sender**. No broadcasts, no DB.
- Answer count: recompute an integer, emit at most every **250 ms** to the host room.
- Lobby list: recompute + emit at most every **500 ms**.
- Personal results at reveal: one small emit per player socket. No global broadcast of personal data.
- Leaderboard: one broadcast of top 5 + team top 5.
- Payload size: question text + 4 options only; no per-player arrays in room broadcasts.
- Socket.io `perMessageDeflate` disabled; use the default WebSocket transport.

---

## 8. Game engine (phase machine)

`realtime/game.engine.js` exports a `LiveGame` class with **no socket imports**. It receives an injected emitter and clock, so it can be unit-tested:

```js
const game = new LiveGame({ gameDoc, emitter, now: () => Date.now(), timer: setTimeout, clearTimer: clearTimeout })
```

### 8.1 Phases

```
             host:start
LOBBY ───────────────────► QUESTION ──────────────► REVEAL
  ▲                          ▲   │ timer+grace        │
  │ (never returns)          │   │ all connected      │ not last: auto 5 s
  │                          │   │ answered / skip    ▼
  │                          │   └──────────────► LEADERBOARD
  │                          │ host:next                │
  │                          └──────────────────────────┘
  │
  │                          last question: host:next
  │                          REVEAL ─────────────────► PODIUM ──host:end──► ENDED
```

- **LOBBY:** no timer; lobby list throttled; lock/kick allowed.
- **QUESTION:** `releasedAt = start + QUESTION_PREVIEW_MS`; `phaseEndsAt = releasedAt + timeLimitSec*1000`; reveal timer at `phaseEndsAt + ANSWER_GRACE_MS`. The question and options are visible during the preview, but the timer starts at `releasedAt`.
- **REVEAL:** compute distribution/stats, persist answers (bulkWrite), emit reveal + personal results, compute ranks. Non-last: auto-advance after `REVEAL_AUTO_ADVANCE_MS` (5 s). Last: wait for `host:next` → PODIUM.
- **LEADERBOARD:** broadcast top 5 + deltas; wait for host.
- **PODIUM:** persist final results, set `status=ENDED`, unset `activePin`, emit podium, keep the engine in memory for reconnect/viewing.
- **ENDED:** `host:end` (or 10-minute cleanup) removes the engine from the registry.

### 8.2 Question lifecycle

1. Build `question:show` from `quizSnapshot[currentIndex]`, stripping answers for players.
2. Emit `question:show` to the room and `question:host` to the host room.
3. Start one timer for `phaseEndsAt + grace`.
4. On each accepted answer: update memory, ack, throttle the host count, check early reveal.
5. Reveal: stop the timer, compute results, persist, emit.
6. `host:next`: increment index, reset per-question state, start the next question or podium.

### 8.3 Early reveal

Reveal immediately if **all connected, non-kicked players** have answered, **and at least one** player answered, **and** the current phase is QUESTION. Disconnected players are not waited for (timer covers them).

### 8.4 Pause / resume

- Trigger: last host socket disconnects, or `host:pause`.
- Action: clear the current timer, store `remainingMs`, set `paused=true`, broadcast `game:paused {reason:'HOST_DISCONNECTED'|'HOST_PAUSED'}`. Answers during pause are rejected with `GAME_PAUSED`.
- Resume: on host socket connect within 60 s, or `host:resume`. Shift `releasedAt` and `phaseEndsAt` forward by the paused duration, restart the timer, broadcast `game:resumed`.
- If no host returns within 60 s: stay paused (players see “Waiting for host…”), do not end automatically. Host can resume from any device after login.
- Pausing during REVEAL’s 5-second auto-advance also freezes that timer.

### 8.5 Answer acceptance & idempotency

- One answer per `{playerId, qIndex}`. The first accepted answer is final; later ones get `ALREADY_ANSWERED`.
- Reject if `now > phaseEndsAt + grace`, phase ≠ QUESTION, paused, kicked, or not a player in this game.
- `responseMs = clamp(receivedAt - releasedAt - min(rttMs, 2000)/2, 0, timeLimitMs)`.
  - `clientElapsedMs` is accepted for telemetry only and never used for scoring.
- Validate the answer shape against the question type before accepting; `INVALID_ANSWER` otherwise.

### 8.6 Host controls

| Control | Allowed phases | Effect |
|---|---|---|
| `host:start` | LOBBY (≥1 player) | QUESTION 0 |
| `host:skip` | QUESTION | immediate REVEAL |
| `host:next` | REVEAL / LEADERBOARD | advance per state machine |
| `host:end` | any | ENDED; cleanup engine; report available |
| `host:lock` | LOBBY | toggle join |
| `host:kick` | LOBBY/LIVE | mark kicked, disconnect, block device/nickname |
| `host:pause`/`host:resume` | LIVE | freeze/unfreeze the active timer |

### 8.7 Server restart

On boot, any `games` with `status` in `LOBBY`/`LIVE` are set to `status=ENDED`, `phase=ENDED`, `aborted=true`, `endedAt=now`, and `activePin` is unset. The report is generated from persisted data only. Log a warning with the affected PINs.

---

## 9. Scoring (`services/scoring.service.js`)

Pure functions, fully unit-tested. Never reads the clock internally; time values are passed in.

```text
timeLimitMs = timeLimitSec * 1000
responseMs  = clamp(serverReceivedAt - releasedAt - min(rttMs, 2000)/2, 0, timeLimitMs)
basePoints  = 1000 * pointsMultiplier
speedFactor = 1 - (responseMs / timeLimitMs) / 2          // 1.0 at 0 s → 0.5 at the limit
points      = correct ? round(basePoints * speedFactor) : 0

streak after answer = correct ? streak + 1 : (type === 'POLL' ? streak : 0)
streakBonus = correct && newStreak >= 2 ? min(100 * (newStreak - 1), 500) : 0
finalPoints = points + streakBonus

MULTI: ratio = clamp((correctChosen - wrongChosen) / totalCorrect, 0, 1)
       points = round(basePoints * speedFactor * ratio)
       correct (for streak/result) = (correctChosen === totalCorrect && wrongChosen === 0)

TYPE_ANSWER: normalize = trim → lowercase → collapse internal whitespace
             correct = normalized answer ∈ normalized acceptedAnswers (exact match)

SLIDER: correct = abs(value - correctValue) <= tolerance
        points = correct ? round(basePoints * speedFactor) : 0

POLL: points = 0, correct = null, streak unchanged (never broken)
```

**Late answers:** `receivedAt > phaseEndsAt + ANSWER_GRACE_MS` → rejected (`ANSWER_WINDOW_CLOSED`), regardless of what the phone thinks.

**Worked examples** (20 s, 1000 base):

| Player | Result | Points |
|---|---|---|
| Aditya | correct, 4.2 s | `round(1000 * (1 - (4.2/20)/2)) = 895` |
| Meera | correct, 12.0 s | `round(1000 * (1 - 0.3)) = 700` |
| Kunal | wrong, 2.1 s | `0` |
| Late | 20.9 s | rejected (window closes at 20.5 s) |
| Aditya Q2 | correct, streak becomes 2 | speed points + `min(100,500) = 100` |

**Leaderboard ordering:** score desc → `totalResponseMs` asc → `joinedAt` asc. Ranks are dense (1,2,2,3…): equal score+time+join is practically impossible, but the comparator is deterministic.

**Team score:** `round(average(member scores))`, all members counted (including zero). Team ranking: average desc → total score desc → team name. Team mode never changes individual scores or ranks.

**Tie/rank deltas:** capture ranks before the reveal update; `delta = prevRank - newRank` (positive = moved up).

---

## 10. AI generation

### 10.1 Flow

1. Host opens the AI drawer in the builder (or the review page), enters a topic **or** uploads a PDF, chooses count (1–20), types, difficulty.
2. `POST /ai/generate` (multipart):
   - `multer` memory storage, PDF only, ≤ 10 MB.
   - `pdf-parse`: use `require('pdf-parse/lib/pdf-parse.js')` to avoid its debug entrypoint; extract text; require > 200 chars; truncate to **12,000 chars**.
   - Build a prompt asking for strict JSON. Send to an OpenAI-compatible `/chat/completions` endpoint (`AI_BASE_URL`, `AI_API_KEY`, JSON response format). A native Gemini `generateContent` path remains when `AI_BASE_URL` is empty.
   - Validate with Zod (`aiDraftSchema`). On schema failure: one repair attempt with the validation errors; then `AI_INVALID_OUTPUT`.
   - Save an `aijobs` document (`status: DONE|FAILED`, drafts, provider, tokens).
   - Return drafts. **Never write to `quizzes`.**
3. Review screen: edit/delete/regenerate individual questions, then “Save quiz” → `POST /quizzes` with the reviewed questions and `aiJobId` (stored on the quiz for provenance).
4. `POST /ai/regenerate` regenerates one question from its context.

### 10.2 Prompt contract

- Output shape: `{ "questions": [ { "type", "text", "options": [{"id","text","isCorrect"}], "acceptedAnswers": [], "slider": null, "timeLimitSec", "pointsMultiplier", "difficulty", "bloomTag", "explanation" } ] }`
- Text ≤ 120 characters, options ≤ 60, exactly one correct for MCQ/TRUE_FALSE, 2–4 options, `timeLimitSec` 10–30, `pointsMultiplier` 1 (2 for hard), valid Bloom tag (`Remember|Understand|Apply|Analyze|Evaluate|Create`).
- Same Zod validator used for manual questions, so an AI question can never bypass rules.
- If `AI_PROVIDER=mock` or the key is missing: deterministic generator from the topic hash, `provider: 'mock'`, still validated. The review UI shows a “Mock AI” badge.

### 10.3 Errors

`400 INVALID_PDF`, `400 PDF_NO_TEXT`, `413 FILE_TOO_LARGE`, `502 AI_PROVIDER_ERROR`, `422 AI_INVALID_OUTPUT`, `429 AI_RATE_LIMITED`.

---

## 11. Reports & CSV

`GET /games/:id/report` (owner or admin), built from `quizSnapshot` + `players` + `games.stats`:

```json
{
  "game": { "id", "pin", "quizTitle", "hostName", "teamMode", "startedAt", "endedAt", "durationSec", "aborted" },
  "summary": { "players": 42, "questions": 10, "avgScore": 612.4, "avgAccuracy": 0.67, "completionRate": 0.93 },
  "questions": [ { "index", "text", "type", "answeredCount", "correctCount", "accuracy", "avgResponseMs", "distribution": [{"key","count","isCorrect"}] } ],
  "hardest": [ { "index", "text", "accuracy" } ],
  "players": [ { "rank", "nickname", "team", "score", "correctCount", "answeredCount", "accuracy", "avgResponseMs", "bestStreak" } ]
}
```

- **Hardest 3:** lowest accuracy among questions with `answeredCount > 0`; ties by higher average response time.
- **POLL** questions have `accuracy: null` and are excluded from averages/hardest.
- **CSV** (`/report.csv`): summary block, then per-question rows, then per-player rows; proper RFC-4180 escaping; `Content-Disposition: attachment; filename="quizblitz-<pin>.csv"`.
- Report is available as soon as the game enters PODIUM.
- Frontend: summary cards, Recharts accuracy bar chart, “hardest 3” callouts, sortable player table, CSV button, empty state if no game.

---

## 12. Admin panel

- **Metrics:** live games (registry), players online (connected sockets), total users, total quizzes, public quizzes, games in the last 24 h. Polled every 10 s.
- **Users:** paginated/searchable; toggle `isActive`; change role (never demote the last active admin; never allow self-deactivation).
- **Moderation:** all public quizzes with owner, questions count, created date; unpublish (`visibility=PRIVATE`), delete with confirmation.
- Deactivated hosts: login blocked, existing JWT rejected on the next request (the auth middleware checks `isActive`), cannot create games.
- Admin is seeded; `POST /auth/register` always creates `HOST`.

---

## 13. Security

| Area | Implementation |
|---|---|
| Passwords | bcryptjs 10 rounds; min 8 chars with a letter and a number; never returned |
| JWT | HS256, 7 d, `{sub, role}`; secret from env; boot fails in production if missing |
| Role checks | `requireAuth`, `requireRole('ADMIN')`, ownership checks in services |
| Player tokens | 32 random bytes hex; sha256 stored; scoped to one game; raw token only in the join response |
| Answer leak | Player payload builders strip `isCorrect`/`acceptedAnswers`; covered by a test |
| Input validation | Zod on every body/params/query; Mongoose schema as a second line |
| Sanitisation | `express-mongo-sanitize`; nickname stripped of control chars and `<>&`; React escapes output |
| Nicknames | 2–15 chars, letters/numbers/space/`_`/`-`, collapsed spaces, profanity list, unique per game |
| Rate limits | auth 20/15 min/IP, join 60/min/IP, uploads 20/min/user, AI 10/h/user, socket answers 5/s |
| Sockets | Handshake auth + game membership check on **every** event (host ownership / player token) |
| Uploads | mime + extension whitelist, size limits, random filenames; PDF only for AI |
| Headers/CORS | `helmet` (CSP off for API), CORS to `CLIENT_URL` (+ localhost in dev) |
| Secrets | `.env` only; `.env.example` committed; `.gitignore` includes `.env` |

---

## 14. Failure & reconnect matrix

| Scenario | Behaviour |
|---|---|
| Player refreshes during a question | Socket reconnects with token → snapshot shows the same question, `remainingMs`, `answered`; can answer if not answered |
| Player loses network, returns after reveal | Snapshot includes reveal + personal result + current leaderboard; score intact |
| Player returns on podium | Snapshot includes final rank |
| Two tabs as the same player | Last socket wins; old gets `session:replaced` |
| Nickname taken | `409 NICKNAME_TAKEN` + suggestions (`Aditya2`, `Aditya_7`) |
| Kicked player rejoins | Token/device/nickname blocked → `403 KICKED` |
| Answer after time | `ANSWER_WINDOW_CLOSED`; UI shows “Time's up” |
| Host closes laptop mid-question | Pause immediately, players see “Waiting for host…”, timer frozen |
| Host returns within 60 s | Resume from the same remaining time; `releasedAt`/`phaseEndsAt` shifted |
| Host never returns | Stays paused; players may leave; report remains from the last reveal |
| Server restart mid-game | Game marked `aborted` + `ENDED`; partial report available |
| Double-click answer | First accepted; second `ALREADY_ANSWERED` |
| Poll | No score, streak unchanged, distribution only |
| All 300 answer in the last second | Each ack is memory-only (< 200 ms target); host count throttled; no writes until reveal |
| Game full | `409 GAME_FULL` |

---

## 15. UI / UX

### 15.1 Tokens

| Token | Value |
|---|---|
| Brand | `#46178F` (purple) |
| Answer 1 | `#E21B3C` (red) — triangle |
| Answer 2 | `#1368CE` (blue) — diamond |
| Answer 3 | `#D89E00` (yellow) — circle |
| Answer 4 | `#26890C` (green) — square |
| Surface | `#FFFFFF`; ink `#1F1235`; muted `#6B6480`; canvas `#F4F1FA` |
| Font | `Outfit` display + `Inter` body (self-hosted via `@fontsource`) |
| Radii | `xl` cards (16 px), `full` pills |
| Motion | 150–250 ms; respect `prefers-reduced-motion` |

### 15.2 Rules

- **Answer buttons:** colour **+ shape + label**, full width on phones, ≥ 64 px tall, `navigator.vibrate(20)` on tap where supported, instant locked state.
- **Host screen:** question ≥ 40 px, SVG timer ring, `answered/total`, image area, QR + PIN in lobby, readable at 1080p from 8 m.
- **Reveal:** animated Recharts bars, correct bar marked ✓, per-player result on phone.
- **Leaderboard:** top 5, framer-motion reorder, ↑/↓ deltas.
- **Podium:** 3rd → 2nd → 1st, confetti (`canvas-confetti`), host sound toggle (Web Audio beeps, no asset dependency).
- **Player phone:** phase-aware controller only; never show the full quiz text twice — show the question + controls; status copy for waiting/locked/paused.
- **Every data screen:** loading skeleton, empty state, error state with retry, success toast.
- **Responsive:** 360 / 768 / 1280 / 1920; no horizontal scroll; safe-area padding on phones.
- **Accessibility:** aria labels, focus-visible rings, contrast ≥ 4.5:1 for body text, timer announced at 10/5/0 s only, keyboard-usable builder.

### 15.3 Routes

`/` landing + join · `/login` · `/register` · `/join/:pin` · `/play` (reads stored session) · `/host/quizzes` · `/host/quizzes/:id/edit` · `/host/game/:pin` · `/host/reports` · `/host/reports/:gameId` · `/library` · `/admin` · `*` NotFound.

Guards: host routes require auth; `/admin` requires ADMIN; `/host/game/:pin` verifies ownership via `GET /games/:pin/host`.

---

## 16. Seed data (`npm run seed`)

- **Users:** `admin@demo.com` / `Admin@123` (ADMIN); `host1@demo.com` / `Host@123` (Ms. Sharma); `host2@demo.com` / `Host@123` (Mr. Rao).
- **6 quizzes** covering every type: OS Deadlocks (MCQ/TF), World Capitals (MCQ), Science Rapid Fire (mix), Space True/False, Chemistry Type-Answer, Study Habits Poll + Slider.
- **3 finished games** with 12–20 realistic players each, answers, stats, and reports; scores generated with the production scoring service so the numbers are consistent.
- Idempotent: `npm run seed` upserts; `npm run seed -- --reset` wipes demo collections first.
- Auto-runs on boot in memory mode.

---

## 17. Load test (`server/loadtest/join-and-answer.js`)

- Creates a host + game via REST, then simulates `PLAYERS=300` joins (concurrency 20), each with `socket.io-client`.
- Waits for `question:show`, answers after a random 0.5–(limit−1) s with a correct/incorrect mix, records ack latency, continues through all questions.
- Reports: join p50/p95, ack p50/p95/p99, errors, lost answers, total duration; writes `loadtest/results-<timestamp>.json`.
- Acceptance: join p95 < 2 s, ack p95 < 200 ms on localhost.
- A screenshot of the summary is a submission deliverable (taken during M7).

---

## 18. Testing strategy

- **Unit (Vitest):** scoring (895/700/late/streak/multi/poll/slider/type normalisation/ties), engine (full game, early reveal, skip, pause/resume, idempotent answer, kick), nickname/PDF validators.
- **Security tests:** player snapshot never contains `isCorrect`/`acceptedAnswers` before reveal; non-owner gets 403; non-admin gets 403.
- **Integration (supertest + memory Mongo):** register/login/me, quiz CRUD + ownership, join rules, report JSON/CSV.
- **Manual matrix:** 3 browsers + 2 phones; refresh mid-question; network offline/rejoin; host refresh; poll; slider; team mode; CSV open in Excel.
- `npm test` runs everything headless.

---

## 19. Known limitations (documented in README)

- Stateless logout (JWT remains valid until expiry if stolen).
- In-memory DB mode loses data on restart (auto-seeded).
- No live-game recovery after a server process restart (games are aborted with partial reports).
- Single Node instance; no Redis adapter, so horizontal scaling is out of scope.
- Text-based PDFs only; no OCR.
- Kick blocking is token/nickname/device based, not IP based.
- Mock AI output is templated, not intelligent.

---

## 20. Definition of done

**P0**

- [ ] Host register/login/logout, JWT, protected routes, admin seeded
- [ ] Quiz CRUD with all P0 types, validation, images, drag reorder
- [ ] AI from topic + PDF, validated drafts, human review before save
- [ ] Launch → unique PIN + QR, live lobby, lock/kick
- [ ] Server-driven phases and timers; host start/next/skip/end
- [ ] Separate projector and phone layouts
- [ ] Speed scoring, streak bonus, double points, latency compensation
- [ ] Early reveal when all connected players answered
- [ ] Player and host reconnect
- [ ] Report: summary, per-question accuracy, hardest 3, player table, CSV
- [ ] No `isCorrect` leak before REVEAL (tested)

**P1**

- [ ] Library: search public quizzes, preview, copy
- [ ] Nickname rules, profanity filter, rename/kick
- [ ] Admin: users, moderation, live metrics
- [ ] 300-player load test with results
- [ ] README, `.env.example`, PROMPTS.md, socket docs, Postman
- [ ] Responsive + loading/empty/error states everywhere

**P2 (chosen)**

- [ ] Slider questions end-to-end
- [ ] Team mode with team averages and team leaderboard
