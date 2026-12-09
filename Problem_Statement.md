# Problem Statement 04: Kahoot Battle — Live Quiz Arena

**Domain:** EdTech / Live events  
**Core Challenge:** Fan-out real-time at scale, server timers, fair scoring  
**Difficulty:** Intermediate–Advanced  
**Stack:** MERN + Socket.io  
**Roles:** Host · Player · Admin  
**Mode:** Team · Vibe coding  

> **IMPORTANT:** Read this entire document before you write your first prompt. Every section is part of the evaluation. Pages, APIs, data models, and rules listed as **P0 (Must Have)** are mandatory. Your team will be asked to explain any part of the code during the viva — AI-generated code you cannot explain earns no marks.  
> *W3Grads · For examination use only · Do not redistribute · Full Stack Exam · End-Term 2026*

---

## Contents
1. [Exam Instructions & Ground Rules](#1-exam-instructions--ground-rules)
2. [Problem Overview](#2-problem-overview)
3. [Objectives — What Is Being Tested](#3-objectives--what-is-being-tested)
4. [Key Concepts & Glossary](#4-key-concepts--glossary)
5. [User Roles & Permission Matrix](#5-user-roles--permission-matrix)
6. [Example Use Case — End-to-End Walkthrough](#6-example-use-case--end-to-end-walkthrough)
7. [Functional Requirements](#7-functional-requirements)
8. [User Flows](#8-user-flows)
9. [Pages & Screens](#9-pages--screens)
10. [API Specification](#10-api-specification)
11. [Database Design (MongoDB)](#11-database-design-mongodb)
12. [Business Rules, Calculations & Edge Cases](#12-business-rules-calculations--edge-cases)
13. [UI/UX & Design System](#13-uiux--design-system)
14. [Authentication & Security](#14-authentication--security)
15. [Tech Stack & Libraries](#15-tech-stack--libraries)
16. [Suggested Folder Structure](#16-suggested-folder-structure)
17. [Team Division & Milestones](#17-team-division--milestones)
18. [Vibe Coding Playbook](#18-vibe-coding-playbook)
19. [Submission Format](#19-submission-format)
20. [Evaluation Rubric (100 marks)](#20-evaluation-rubric-100-marks)
21. [Hints](#21-hints)
22. [Common Mistakes to Avoid](#22-common-mistakes-to-avoid)
23. [FAQ & Extra Information](#23-faq--extra-information)

---

## 1. Exam Instructions & Ground Rules
This is a team-based, vibe-coding examination — the End-Term round. You are allowed — and expected — to use AI coding tools to build a production-grade application. The goal is not to type every line yourself; the goal is to architect, direct, review, integrate, and ship a complete product, and to fully understand what you shipped.

### 1.1 What is allowed
- **AI coding assistants:** Cursor, Claude, ChatGPT, GitHub Copilot, Windsurf, v0, Bolt, Lovable, Gemini, etc.
- **Official documentation, npm packages, UI component libraries** (shadcn/ui, MUI, Chakra, Aceternity, Magic UI), icon packs, and free stock media.
- **Free-tier cloud services:** MongoDB Atlas, Cloudinary, Vercel, Netlify, Render, Railway, Upstash Redis.
- Discussion within your own team.

### 1.2 What is NOT allowed
- Cloning a complete existing project / GitHub repo / paid template and submitting it as your own.
- Sharing code, prompts, or repositories with other teams.
- Committing secrets (API keys, DB passwords, JWT secrets) to the repository.
- Submitting a UI-only mock where the backend, database, or auth is faked (unless the PS explicitly allows a mock for that part).

### 1.3 Team working rules
- Create one GitHub repository per team at the start of the exam and add every member as a collaborator.
- Every member must commit from their own GitHub account. Commit history is checked to verify contribution.
- Commit early and often with meaningful messages (e.g., `feat(auth): add JWT refresh flow`), not `final`, `asdf`, or one giant commit at the end.
- Use branches per feature (`feature/auth`, `feature/dashboard`) and merge via pull requests if time permits.
- Keep a running `PROMPTS.md` file in the repo where you paste the key prompts your team used. This is part of the evaluation.

### 1.4 What “production-grade” means in this exam

| Area | Minimum expectation |
|---|---|
| **Authentication** | Signup, login, logout, protected routes, hashed passwords (bcrypt), JWT (access token; refresh token is a bonus), role-based access where roles exist. |
| **Validation** | Every form validated on the client and every API body validated on the server (Zod / Joi / express-validator). Clear inline error messages. |
| **Error handling** | Central Express error middleware, consistent JSON error shape, no raw stack traces in responses, toast/inline errors on the UI. |
| **UI states** | Loading (skeletons/spinners), empty states, error states, and success feedback on every data-driven screen. |
| **Responsiveness** | Works on mobile (360px), tablet, and desktop. No horizontal scroll. |
| **Config** | All secrets in `.env`; a complete `.env.example` committed; no hard-coded URLs. |
| **Code quality** | Sensible folder structure, reusable components, no dead code dumps, consistent naming, ESLint/Prettier. |
| **Security basics** | CORS configured, helmet, rate limiting on auth routes, input sanitisation, authorisation checks on every protected endpoint (not just hidden buttons). |
| **Data** | Seed script with realistic demo data so the evaluator can test immediately. |

> **RULE · Viva:** Each member will be asked to explain parts of the codebase — an API route, a schema, a component, a design decision. If nobody in the team can explain a piece of code, that feature is treated as not implemented.

---

## 2. Problem Overview
Kahoot turned classroom quizzes into a game show: a big screen shows the question, everyone answers on their phone, faster correct answers score more, and a leaderboard after each question keeps the room loud.

Underneath, it is a hard real-time problem: one host, hundreds of players, a timer that must be fair for everyone, and results that appear the instant the timer ends.

**Build Kahoot Battle:** hosts create quizzes (manually or with AI from a topic or a PDF), launch a live game with a PIN and QR code, players join anonymously with a nickname, and the system runs the game — questions, timers, scoring with speed + streak bonuses, leaderboards, a final podium, and a detailed report for the host.

> **IMPORTANT · The real challenge:**  
> The server owns the timer and the scoring. Answer time is measured on the server from the moment the question was released, corrected for each player's latency — not from the phone's clock. With 300 players, a naive design that writes every answer to MongoDB and broadcasts the leaderboard on every answer will fall over. **Design for fan-out.**

**Real-world references (research these for inspiration):**
- Kahoot!, Quizizz, Mentimeter, Slido, Blooket
- Study: join flow on mobile, the “waiting for others” state, podium animation, host reports

---

## 3. Objectives — What Is Being Tested

| Skill | How it shows up in this PS |
|---|---|
| **Real-time fan-out** | 1 host → 300 players: rooms, batched leaderboard updates, small payloads. |
| **Server-authoritative timing** | Question release time, answer windows, late-answer rejection, latency compensation. |
| **State machines** | Game phases: LOBBY → QUESTION → REVEAL → LEADERBOARD → ... → PODIUM. |
| **AI integration** | Generate questions from a topic or uploaded PDF as validated JSON; host reviews before use. |
| **Resilience** | Players and even the host can refresh/reconnect without breaking the game. |
| **Reporting** | Per-question accuracy, hardest questions, per-player results, CSV export. |

---

## 4. Key Concepts & Glossary

| Term | Meaning in this application |
|---|---|
| **Quiz** | A reusable set of questions owned by a host. Has title, cover, visibility (private/public). |
| **Question types** | **MCQ** (2–4 options, 1 correct), **MULTI** (several correct), **TRUE_FALSE**, **TYPE_ANSWER** (short text, accepted variants), **POLL** (no score), **SLIDER** (numeric range, P2). |
| **Game / Session** | One live run of a quiz. Identified by a 6-digit PIN. Ends with a podium. |
| **Phase** | LOBBY → QUESTION → REVEAL → LEADERBOARD → (next)... → PODIUM → ENDED. |
| **Answer window** | Time limit per question (5–120 s). Server rejects answers after `releasedAt + limit + grace`. |
| **Points** | Base points (1000 standard, 2000 double, 0 no-points) scaled by speed. |
| **Streak** | Consecutive correct answers; gives a bonus from the 2nd correct answer onwards. |
| **Player token** | Anonymous token issued at join, stored on the phone; lets a player rejoin with the same score. |

---

## 5. User Roles & Permission Matrix

**Host** — teacher/organiser (registered)  
- Creates and edits quizzes, generates with AI, launches games, controls flow (start, skip, next, kick, lock lobby), sees reports.

**Player** — anyone with the PIN (no account)  
- Joins with nickname, answers questions, sees own result after each question and own final rank.

**Admin**  
- Manages users, moderates public quizzes, sees platform metrics (live games, players online).

### Permission Matrix
| Action | Admin | Host | Player |
|---|---|---|---|
| Create / edit / delete own quiz | — | ✓ (Own) | — |
| Generate questions with AI | — | ✓ | — |
| Launch game, control phases | — | ✓ (Own game) | — |
| Kick player / lock lobby | — | ✓ (Own game) | — |
| Join game & answer | — | — | ✓ |
| See correct answer before reveal | — | ✓ (Host screen only) | — |
| View reports & export CSV | — | ✓ (Own games) | — |
| Copy a public quiz | ✓ | ✓ | — |
| Moderate public quizzes / users | ✓ | — | — |

> **RULE:** The correct answer never reaches a player before REVEAL. The `question:show` payload sent to players contains no `isCorrect` flags. Evaluators will inspect the WebSocket frames in DevTools.

---

## 6. Example Use Case — End-to-End Walkthrough
*Follow this story exactly when you record your demo video.*

1. **Ms. Sharma (Host)** uploads a 6-page PDF on “Operating Systems — Deadlocks” and asks AI for 10 MCQs. She edits 2 questions, deletes 1, adds a poll, and saves.
2. She clicks **Host live** → big screen shows PIN `482 913`, a QR code, and a lobby where nicknames pop in. 42 students join from phones.
3. She locks the lobby and starts. **Q1** (20 s, standard points): the question appears on the big screen; phones show only coloured shapes.
4. **Aditya** answers correctly in 4.2 s → 895 points. **Meera** answers correctly in 12.0 s → 700 points. Late answers after 20 s + 0.5 s grace are rejected.
5. When everyone has answered (or time is up) → **REVEAL**: bar chart of answers, correct one highlighted; each phone shows “Correct +895” or “Wrong”.
6. **LEADERBOARD** shows the top 5 with rank changes. Aditya gets a streak bonus on Q2 (+100).
7. Meera's phone loses network on Q5; she reopens the page and rejoins with the same nickname and score.
8. After Q10 → animated **PODIUM**. Host opens the **Report**: Q7 only 23% correct (flagged “hardest”), per-student table, CSV export.

### Scoring for this example (20 s question, 1000 base points)
| Player | Correct? | Response time | Points |
|---|---|---|---|
| Aditya | Yes | 4.2 s | `1000 × (1 − (4.2 / 20) ÷ 2)` = **895** |
| Meera | Yes | 12.0 s | `1000 × (1 − (12 / 20) ÷ 2)` = **700** |
| Kunal | No | 2.1 s | **0** (streak resets) |
| Late player | — | 20.9 s | **Rejected** — `ANSWER_WINDOW_CLOSED` |

---

## 7. Functional Requirements
*P0 = must have (mandatory for passing) · P1 = should have (needed for high marks) · P2 = bonus.*

| ID | Requirement | Priority |
|---|---|---|
| **AUTH-1** | Host signup/login/logout, JWT; Admin seeded; players join without an account. | P0 |
| **QZ-1** | Quiz builder: title, cover image, questions (MCQ, TRUE_FALSE, TYPE_ANSWER, POLL), images per question, time limit, points (0/1×/2×), reorder by drag. | P0 |
| **QZ-2** | Validation: MCQ needs ≥ 2 options and exactly one correct; TYPE_ANSWER needs ≥ 1 accepted answer. | P0 |
| **AI-1** | AI generate: from topic text or uploaded PDF (text extracted server-side) → N questions as validated JSON → review screen before saving. | P0 |
| **AI-2** | AI difficulty level and Bloom tag per question; “regenerate this question”. | P2 |
| **GAME-1** | Launch game → unique 6-digit PIN + QR; lobby with live nickname list; host can kick and lock. | P0 |
| **GAME-2** | Server-driven phases with server timers; host controls start / next / skip / end. | P0 |
| **GAME-3** | Separate host screen (projector) and player screen (phone) layouts. | P0 |
| **GAME-4** | Scoring with speed formula, streak bonus, double-points questions; latency compensation. | P0 |
| **GAME-5** | Early reveal when all connected players have answered. | P1 |
| **GAME-6** | Reconnect: players (via player token) and host (via JWT) restore the current phase and score. | P0 |
| **GAME-7** | Nickname rules: unique per game, 2–15 chars, profanity filter; host can rename/kick. | P1 |
| **GAME-8** | Team mode: players grouped into teams, team score = average. | P2 |
| **REP-1** | Report: summary, per-question accuracy chart, hardest questions, per-player table, CSV export. | P0 |
| **LIB-1** | Quiz library: my quizzes, public quizzes (search, copy to my library). | P1 |
| **ASYNC-1** | Self-paced “assignment” mode with a deadline (players play alone, same scoring). | P2 |
| **PERF-1** | 300 players in one game: join < 2 s, answer ack < 200 ms p95 (load test). | P1 |
| **ADM-1** | Admin: users, public quiz moderation, live games and players count. | P1 |

---

## 8. User Flows

### Live game flow
1. Host creates quiz (manual / AI)
2. Host launches → PIN + QR
3. Players join with nickname
4. Host starts → QUESTION
5. Players answer (server-timed)
6. REVEAL: chart + per-phone result
7. LEADERBOARD (top 5)
8. Next... → PODIUM → Report

| From | To | Who | Condition |
|---|---|---|---|
| LOBBY | QUESTION | Host | ≥ 1 player joined |
| QUESTION | REVEAL | System / Host | Timer ended, all answered, or host skips |
| REVEAL | LEADERBOARD | Host / auto | 5 s (Not shown after the last question) |
| LEADERBOARD | QUESTION | Host | More questions remain |
| REVEAL (last) | PODIUM | Host | Last question done |
| PODIUM | ENDED | Host / auto | Results persisted, report available |

---

## 9. Pages & Screens
*Routes are suggestions; naming may differ but every screen must exist.*

| Route | Page | What it must contain |
|---|---|---|
| `/` | Landing + Join | Big “Enter game PIN” input (works on mobile), host login link, how it works. |
| `/join/:pin` | Nickname | Nickname input with validation, “You're in! See your nickname on screen?”. |
| `/play` | Player screen | Phase-aware: waiting, coloured answer buttons (shapes + colours), TYPE_ANSWER input, answered → waiting, result (correct/wrong, points, rank), final rank. |
| `/host/quizzes` | My quizzes | Grid with cover, questions count, last played, actions (edit, host, duplicate, delete). |
| `/host/quizzes/:id/edit` | Quiz builder | Left: question list (drag), centre: question editor, right: settings (time, points, type). AI generate drawer. |
| `/host/game/:pin` | Host / projector screen | Lobby (PIN, QR, names), question with timer ring and answer count, reveal chart, leaderboard, podium. Controls bar. |
| `/host/reports/:gameId` | Report | Summary cards, accuracy per question chart, hardest 3 questions, player table, CSV. |
| `/library` | Public library | Search, filters (subject), preview, copy. |
| `/admin` | Admin | Live games, players online, users, moderation queue. |

---

## 10. API Specification

### API conventions (apply to every endpoint)
- **Base URL:** `/api/v1`. All request/response bodies are JSON unless uploading files (`multipart/form-data`).
- **Auth header:** `Authorization: Bearer <accessToken>` (or an httpOnly cookie — pick one and be consistent).
- **Success shape:** `{ success: true, data: ..., message?: string }`
- **Error shape:** `{ success: false, error: { code: 'VALIDATION_ERROR', message: '...', details?: [...] } }`
- **Status codes:** 200 OK, 201 Created, 400 Validation, 401 Unauthenticated, 403 Forbidden (wrong role), 404 Not found, 409 Conflict, 429 Too many requests, 500 Server error.
- **List endpoints** support `?page=1&limit=20&sort=-createdAt&search=...` and return `{ items, page, limit, total, totalPages }`.

### REST endpoints
| Method | Endpoint | Access | Purpose |
|---|---|---|---|
| POST | `/auth/register`, `/auth/login` | Public | Host auth |
| GET / POST | `/quizzes` | Host | List my quizzes / create |
| GET / PATCH / DELETE | `/quizzes/:id` | Owner | Read / update / delete |
| POST | `/quizzes/:id/duplicate` | Host | Copy (own or public) |
| POST | `/ai/generate` | Host | `multipart`: pdf? + `{ topic?, count, types[], difficulty }` → draft questions |
| POST | `/games` | Host | `{ quizId }` → `{ gameId, pin }` |
| POST | `/games/:pin/join` | Public | `{ nickname }` → `{ playerToken }` |
| GET | `/games/:id/report` or `/report.csv` | Owner | Report JSON / CSV |
| GET | `/library?search=` | Host | Public quizzes |
| GET / PATCH | `/admin/...` | Admin | Users, moderation, metrics |

### Socket.io events
| Direction | Event | Payload / Meaning |
|---|---|---|
| C → S | `player:connect` | `{ pin, playerToken }` → current phase snapshot (reconnect-safe) |
| S → host | `lobby:players` | batched list changes (max every 500 ms) |
| S → all | `question:show` | `{ index, total, type, text, image, options: [{id, text}], timeLimit, releasedAt }` — **no answers** |
| C → S | `answer:submit` | `{ questionIndex, optionIds \| text, clientElapsedMs }` |
| S → player | `answer:ack` | `{ accepted: true }` or `{ code: "ANSWER_WINDOW_CLOSED" }` |
| S → host | `answer:count` | `{ answered: 37, total: 42 }` (throttled) |
| S → all | `question:reveal` | `{ correctIds, distribution }`; each player also gets `{ correct, points, streak, rank }` |
| S → all | `leaderboard` | top 5 with rank deltas |
| S → all | `game:podium` | top 3 + each player's own final rank |
| host → S | `host:start` \| `host:next` \| `host:skip` \| `host:end` | — |
| host → S | `host:kick` \| `host:lock` | — |

---

## 11. Database Design (MongoDB)

### Collections
| Collection | Key fields |
|---|---|
| **users** | `name`, `email` (unique), `passwordHash`, `role` (HOST \| ADMIN), `isActive` |
| **quizzes** | `ownerId`, `title`, `description`, `coverUrl`, `visibility` (PRIVATE \| PUBLIC), `subject`, `questions` [{ `_id`, `type`, `text`, `imageUrl`, `options` [{ `id`, `text`, `isCorrect` }], `acceptedAnswers` [], `timeLimitSec`, `pointsMultiplier` (0 \| 1 \| 2), `order` }], `timesPlayed` |
| **games** | `quizId`, `hostId`, `pin` (unique while active), `status`, `quizSnapshot` (questions copied at launch), `currentIndex`, `phase`, `startedAt`, `endedAt` |
| **players** | `gameId`, `nickname`, `tokenHash`, `score`, `streak`, `answers` [{ `qIndex`, `optionIds`, `text`, `correct`, `points`, `responseMs` }], `connected`, `kicked` — *index:* `{ gameId, score: -1 }` |
| **aijobs** | `hostId`, `source` (TOPIC \| PDF), `status`, `draftQuestions[]`, `error`, `tokensUsed` |

> **IMPORTANT · Snapshot the quiz at launch:**  
> Copy the questions into the game document when it starts. If the host edits the quiz during or after the game, reports must still match what was actually played.

> **NOTE · Hot state:**  
> During a live game keep phase, timers, and scores in memory (or Redis) and write answers to MongoDB in batches (e.g., once per question at REVEAL). Reconnection reads from the in-memory state.

---

## 12. Business Rules, Calculations & Edge Cases

### Formulas & Calculations
```text
responseMs = serverReceivedAt - releasedAt - (playerRtt / 2) // latency compensation, rtt from ping
responseMs = clamp(responseMs, 0, timeLimitMs)
basePoints = 1000 * pointsMultiplier
points = correct ? round(basePoints * (1 - (responseMs / timeLimitMs) / 2)) : 0
streakBonus = correct && streak >= 2 ? min(100 * (streak - 1), 500) : 0
MULTI = points * (correctChosen - wrongChosen) / totalCorrect (min 0)
TYPE_ANSWER = match after trim + lowercase + collapse spaces against acceptedAnswers
grace = 500 ms after timeLimit for network delay
```

### Rules
- One answer per player per question — the first accepted answer is final (idempotent by `{playerId, qIndex}`).
- **Never** send `isCorrect` / `acceptedAnswers` to players before REVEAL.
- Leaderboard ties: higher score first, then lower total response time, then earlier join.
- Host disconnects: game pauses (timer frozen) for up to 60 s; host can resume from any device after login.
- PIN is unique among active games; freed when the game ends. PINs are not guessable sequences.
- AI questions must pass the same Zod validation as manual ones and are always saved as a draft the host reviews.
- PDF upload: max 10 MB, text-based PDFs; extract text server-side and send at most ~12k characters to the AI.

### Edge cases you must handle
| Scenario | Expected behaviour |
|---|---|
| Player refreshes during a question | Rejoins with token, sees the same question with remaining time; can still answer if not answered. |
| Two phones join with the same nickname | Second gets “nickname taken” with suggestions. |
| Answer arrives 2 s after time-up (slow 3G) | Rejected with `ANSWER_WINDOW_CLOSED`; UI shows “Time's up”. |
| Kicked player tries to rejoin | Blocked for that game. |
| Host closes laptop mid-game | Paused; players see “Waiting for host...”. |
| Poll question | No points; distribution shown; streak not broken. |
| All 300 players answer in the last second | Acks within 200 ms; host count updates throttled; no dropped answers. |

---

## 13. UI/UX & Design System
**Theme:** loud, game-show, high contrast. Host screen is read from the back of a classroom; phone screen is used with one thumb.

| Color | Hex | Usage |
|---|---|---|
| Red | `#E21B3C` | Answer 1 |
| Blue | `#1368CE` | Answer 2 |
| Yellow | `#D89E00` | Answer 3 |
| Green | `#26890C` | Answer 4 |
| Purple | `#46178F` | Brand background |
| Surface | `#FFFFFF` | Cards, question text |

| Element | Guideline |
|---|---|
| **Answer buttons** | Shape + colour (never colour only); full-width on phones, min 64px tall; haptic feedback on tap. |
| **Host screen** | Question 40px+, timer ring, answer counter, image area; readable at 1080p from 8 m. |
| **Reveal** | Animated bar chart of answer counts; correct bar marked with ✓. |
| **Leaderboard / podium** | Rank change arrows, smooth reordering animation, podium reveal 3rd → 2nd → 1st with confetti and sound (host toggle). |
| **Builder** | Autosave, inline validation, keyboard shortcuts for adding options. |

**Design principles to follow:**
- Phone UI is minimal — players look at the projector; the phone is a controller.
- Feedback within 200 ms — every tap gets an immediate “answer locked” state.
- Never confuse — clear waiting states for every phase.
- Accessibility — shapes + colours, large tap targets, high contrast.

---

## 14. Authentication & Security
- **Hosts:** bcrypt + JWT. **Players:** random player token (stored hashed), scoped to one game.
- **Socket handshake:** host sockets verify JWT and game ownership; player sockets verify player token.
- Rate-limit joins per IP (prevent bot-flooding a lobby) and answers per socket.
- Escape nicknames and quiz text; profanity filter on nicknames.
- File uploads: whitelist (PDF, images), size limits, store on Cloudinary.
- `helmet`, CORS, `express-mongo-sanitize`.

---

## 15. Tech Stack & Libraries

| Layer | Required | Recommended libraries |
|---|---|---|
| **Frontend** | React (Vite) or Next.js | Tailwind, Framer Motion (leaderboard reorder, podium), dnd-kit, qrcode.react, Recharts, canvas-confetti |
| **Backend** | Node.js + Express + Socket.io | Mongoose, zod, pdf-parse, multer + Cloudinary, Redis adapter (P2) |
| **AI** | Any LLM API | Gemini / OpenAI / Groq / Claude — JSON mode |
| **Load test** | — | Artillery socket.io engine / custom node script with socket.io-client |
| **Deploy** | — | Render/Railway (sockets), Vercel/Netlify (frontend), Atlas |

---

## 16. Suggested Folder Structure

```text
kahoot-battle/
├── client/src/
│   ├── pages/          (Join, Play, HostGame, Builder, Report, Library, Admin)
│   └── components/     (AnswerButton, TimerRing, Leaderboard, Podium, QuestionEditor)
├── server/src/
│   ├── realtime/       (game.engine.js <- phase machine + timers, host.handlers.js, player.handlers.js)
│   ├── services/       (scoring.service.js, ai.service.js, report.service.js)
│   ├── models/
│   ├── routes/
│   ├── controllers/
│   ├── middlewares/
│   ├── validators/
│   └── loadtest/       (join-and-answer.js)
├── server/scripts/     (seed.js)
└── server/.env.example
```

**.env.example**
```env
PORT=5000
MONGO_URI=
JWT_SECRET=change_me
CLIENT_URL=http://localhost:5173
AI_API_KEY=
CLOUDINARY_URL=
ANSWER_GRACE_MS=500
MAX_PLAYERS_PER_GAME=300
```

---

## 17. Team Division & Milestones

### Role in team
| Role | Owns |
|---|---|
| **Realtime lead** | Game engine (phase machine, timers, pause/resume), sockets, reconnection, load test |
| **Backend** | Quiz CRUD + validation, scoring, batching answers, reports + CSV |
| **AI** | PDF extraction, prompts, JSON validation, review UI |
| **Frontend lead** | Host screen, player screen, builder, podium animations |

### Milestones
| Phase | Share of time | Done when... |
|---|---|---|
| **0. Plan** | ~5% | `SPEC.md`, event table |
| **1. Foundation** | ~15% | Auth, quiz CRUD, join with PIN |
| **2. Core game** | ~35% | Full game loop with server timers and scoring on 3 phones |
| **3. AI & reports** | ~20% | AI generation + review, reports, CSV |
| **4. Polish** | ~15% | Reconnect, podium, load test 300 |
| **5. Ship** | ~10% | Deploy, README, video |

---

## 18. Vibe Coding Playbook
**How to vibe-code this well (general):**
1. **Plan before you prompt.** Spend the first slice of time agreeing on the data models, the API list, and the page list (this document already gives you most of it). Paste them into a `SPEC.md` in the repo so every AI session can read it.
2. **Scaffold first, features second.** Get an empty frontend talking to an empty backend talking to MongoDB, deployed, before building features.
3. **One feature per prompt.** Ask for the schema, then the route, then the UI. Giant “build the whole app” prompts produce code that breaks in ten places.
4. **Give the AI context.** Attach the relevant files and the spec. Tell it your stack, folder structure, and conventions explicitly.
5. **Review every diff.** Read what the AI wrote. Run it. Test the unhappy paths (wrong password, empty form, unauthorised role, network drop).
6. **Commit after every working step** so you can roll back when a prompt breaks something.

### Starter prompts (adapt, don't copy blindly)
**PROMPTS.md (examples)**
- **PROMPT 1 - Game engine:** "Write `game.engine.js`: a class `LiveGame` with phases LOBBY, QUESTION, REVEAL, LEADERBOARD, PODIUM, ENDED. Server timers per question, pause/resume, early reveal when all connected players answered. Emits events through an injected emitter so it can be unit-tested without sockets."
- **PROMPT 2 - Scoring:** "Implement `scoring.service.js` exactly as the formulas in `SPEC.md` (speed, streak, MULTI, TYPE_ANSWER normalisation). Pure functions + tests."
- **PROMPT 3 - AI from PDF:** "POST `/ai/generate`: extract text with `pdf-parse`, trim to 12k chars, call the LLM in JSON mode for N MCQs, validate with zod (exactly one correct option, 2-4 options, text <= 120 chars), return drafts. Never save directly."

---

## 19. Submission Format
Submit the following through the form/channel announced by your instructor before the deadline. Late or incomplete submissions are penalised.

| # | Deliverable | Details |
|---|---|---|
| 1 | **GitHub repository** | Public (or shared with the evaluator). Default branch must contain the final code. Every team member must appear in the commit history. |
| 2 | **README.md** | Use the template below. Must include setup steps that work on a fresh machine. |
| 3 | **.env.example** | Every variable your app reads, with a one-line comment explaining it. No real secrets. |
| 4 | **Live deployment** | Frontend + backend URLs (Vercel / Netlify / Render / Railway). If deployment is not possible, a flawless local setup is mandatory. |
| 5 | **Demo video (3–5 min)** | Screen recording with voice-over covering every P0 feature end-to-end. Upload to Google Drive / YouTube (unlisted) and share the link. |
| 6 | **Test credentials** | One account per role, listed in the README (e.g., `admin@demo.com` / `Admin@123`). |
| 7 | **PROMPTS.md** | The 10–20 most important prompts your team used, in order, with a one-line note on what each produced. |
| 8 | **Load test** | Script that joins 300 simulated players into one game and answers every question; screenshot of results (join time, answer latency, errors). |
| 9 | **Classroom demo** | In the video: host on a laptop, at least 3 real phones joining via PIN/QR, one phone losing network and rejoining with its score intact. |
| 10 | **Postman / socket docs** | REST collection + socket event table. |

### README.md template
```markdown
# <Project Name> — PS 04 | Team <Team Name>

## Team
| Name | Roll No. | GitHub | Primary responsibility |
|------|----------|--------|------------------------|
|      |          |        |                        |

## Live Links
- Frontend: https://...
- Backend: https://...
- Demo video: https://...

## Tech Stack
React/Next.js, Node.js, Express, MongoDB, ... (list every major library)

## Features
- [x] P0 feature 1
- [x] P0 feature 2
- [ ] P2 bonus feature (not done)

## Architecture
Short paragraph + diagram/screenshot of how the pieces talk to each other.

## Local Setup
1. `git clone ... && cd ...`
2. `cd server && npm install && cp .env.example .env` # fill values
3. `npm run seed && npm run dev`
4. `cd ../client && npm install && npm run dev`

## Test Credentials
`admin@demo.com` / `Admin@123` (role: admin)

## API Documentation
Link to Postman collection / Swagger, or a table of endpoints.

## Known Limitations
Be honest. What does not work yet?
```

---

## 20. Evaluation Rubric (100 marks)

| Criterion | What evaluators check | Marks |
|---|---|---|
| **Game engine & phases** | All phases, server timers, host controls, early reveal, pause/resume | 18 |
| **Scoring & fairness** | Formula correct, latency compensation, late answers rejected, no answer leak | 15 |
| **Quiz builder** | All question types, validation, images, drag reorder | 10 |
| **AI generation** | Topic + PDF, validated JSON, review before save | 10 |
| **Reconnection & scale** | Player/host rejoin, 300-player load test | 12 |
| **Reports** | Per-question accuracy, hardest questions, CSV | 8 |
| **UI/UX** | Projector vs phone layouts, animations, feedback speed | 10 |
| **Code, deploy & docs** | Structure, README, event docs, live links | 7 |
| **Viva & PROMPTS.md** | Every member can explain their part | 10 |
| **Bonus (max +10)** | Team mode, assignment mode, slider questions, Redis adapter | +10 |

---

## 21. Hints
- **TIP · Hint 1 — Build the engine without sockets first:** Write the phase machine as a plain class with an `emit(event, payload)` dependency. Test a whole game in Node with fake players in a loop. Then plug Socket.io in. Debugging timers through a browser is painful.
- **TIP · Hint 2 — Two kinds of messages:** Room broadcasts (question, reveal, leaderboard) go to everyone; personal results go to `socket.id`. Don't broadcast 300 personal results to 300 people.
- **TIP · Hint 3 — Throttle the host counter:** The “37/42 answered” counter can update at most every 250 ms. That alone turns 300 messages per second into 4.

---

## 22. Common Mistakes to Avoid
- Using the phone's clock to compute response time.
- Including `isCorrect` in the question payload “because the UI hides it”.
- Writing to MongoDB on every answer and recomputing the leaderboard with a query each time.
- Losing a player's score on refresh.
- Saving AI questions without human review.
- Host and player screens that are the same page with a toggle.

---

## 23. FAQ & Extra Information

| Question | Answer |
|---|---|
| **Do players need accounts?** | No. PIN + nickname. Optional login for history is a bonus. |
| **Can we use Kahoot's brand?** | No logos or names in the UI — call your product something else. |
| **Scanned PDFs?** | Text-based PDFs only for P0. OCR is a bonus. |
| **Seed data?** | 2 hosts, 6 quizzes (all question types), 3 finished games with reports. |