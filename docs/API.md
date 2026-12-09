# QuizBlitz REST API

Base URL: `http://localhost:5000/api/v1` (dev, via Vite proxy: `/api/v1`)

- Success: `{ "success": true, "data": ... }`
- Error: `{ "success": false, "error": { "code": "VALIDATION_ERROR", "message": "...", "details": [...] } }`
- Auth: `Authorization: Bearer <jwt>` for host/admin routes.
- Lists: `?page=1&limit=20&sort=-createdAt&search=...` → `{ items, page, limit, total, totalPages }`.
- Status codes: `200`, `201`, `400`, `401`, `403`, `404`, `409`, `413`, `422`, `429`, `500`.

Full domain rules live in [`../SPEC.md`](../SPEC.md).

## Auth

| Method | Path | Access | Body | Notes |
|---|---|---|---|---|
| POST | `/auth/register` | public | `{name,email,password}` | Always creates `HOST`; returns `{user,token}` |
| POST | `/auth/login` | public | `{email,password}` | Disabled accounts → 403 |
| GET | `/auth/me` | auth | — | `{user}` |
| POST | `/auth/logout` | auth | — | Stateless; client drops token |

## Quizzes

| Method | Path | Access | Notes |
|---|---|---|---|
| GET | `/quizzes` | host | Own quizzes; `search`, `sort`, pagination |
| POST | `/quizzes` | host | Full quiz payload; 201 |
| GET | `/quizzes/:id` | owner/admin | Quiz including questions |
| PATCH | `/quizzes/:id` | owner/admin | Partial update; `questions` replaces the list |
| DELETE | `/quizzes/:id` | owner/admin | 409 if a live game uses it |
| POST | `/quizzes/:id/duplicate` | host/admin | Copy own or PUBLIC quiz; new copy is PRIVATE |
| POST | `/uploads` | host | multipart `file` (image ≤5 MB) → `{url}` |

**Question payload**

```json
{
  "type": "MCQ",
  "text": "What is a deadlock?",
  "options": [
    { "id": "a", "text": "A waiting cycle", "isCorrect": true },
    { "id": "b", "text": "A cache miss", "isCorrect": false }
  ],
  "acceptedAnswers": [],
  "slider": null,
  "timeLimitSec": 20,
  "pointsMultiplier": 1,
  "difficulty": "EASY",
  "bloomTag": "Remember",
  "explanation": "Optional, shown at reveal."
}
```

Validation is enforced by Zod and by the Mongoose question schema (two layers).

## AI

| Method | Path | Access | Notes |
|---|---|---|---|
| POST | `/ai/generate` | host | multipart: `pdf?`, `topic?`, `count` 1–20, `types` (JSON or CSV), `difficulty` → `{aiJobId,provider,questions}`; **never saves a quiz** |
| POST | `/ai/regenerate` | host | `{question,type,difficulty,topic?}` → one draft |
| GET | `/ai/jobs/:id` | owner | Job + drafts (refresh-safe review) |

The provider is configured with `AI_BASE_URL` (any OpenAI-compatible `/chat/completions` endpoint), `AI_API_KEY` and `AI_MODEL`. No key (or `AI_PROVIDER=mock`) → deterministic mock drafts. `GEMINI_API_KEY` remains a legacy fallback for the native API. PDFs must be text-based, ≤10 MB; extracted text is capped at 12,000 characters.

## Games

| Method | Path | Access | Notes |
|---|---|---|---|
| POST | `/games` | host | `{quizId,teamMode?}` → `{gameId,pin,quizTitle,teamMode}` |
| GET | `/games` | host | Own games; `status`, `search`, pagination (excludes snapshot/stats) |
| GET | `/games/:pin/info` | public | Lobby info; no answers |
| POST | `/games/:pin/join` | public | `{nickname,deviceId?}` → `{gameId,playerId,playerToken,nickname,teamId,teamName}` |
| GET | `/games/:pin/host` | owner/admin | Full host snapshot (players, counts, current question with answers) |
| GET | `/games/:id/report` | owner/admin | Report JSON; 409 until PODIUM |
| GET | `/games/:id/report.csv` | owner/admin | RFC-4180 CSV with UTF-8 BOM (Excel-friendly) |

Join rules: lobby only, not locked, not full, unique nickname, device not blocked. Kicked players cannot rejoin with the same token/nickname/device.

## Library

| Method | Path | Access | Notes |
|---|---|---|---|
| GET | `/library` | host/admin | PUBLIC quizzes with owner name; `search`, `subject`, pagination |
| GET | `/library/subjects` | host/admin | Distinct public subjects for filter chips |
| GET | `/library/:id` | host/admin | Public quiz preview |

Copy a public quiz with `POST /quizzes/:id/duplicate`.

## Admin

All routes require `ADMIN`.

| Method | Path | Notes |
|---|---|---|
| GET | `/admin/metrics` | Live games, connected players, users, quizzes, games last 24 h |
| GET | `/admin/users` | `search`, `role`, pagination |
| PATCH | `/admin/users/:id` | `{isActive?,role?}`; guards self-deactivation and last admin |
| GET | `/admin/quizzes` | All quizzes; `visibility`, `search`, pagination |
| PATCH | `/admin/quizzes/:id` | `{visibility}` (publish/unpublish) |
| DELETE | `/admin/quizzes/:id` | 409 if a live game uses it |

## Health

`GET /health` → `{status, db: "mongo"|"local"|"memory", uptime}`.

## Error codes (selection)

`VALIDATION_ERROR`, `UNAUTHENTICATED`, `TOKEN_INVALID`, `FORBIDDEN`, `NOT_FOUND`, `EMAIL_TAKEN`, `INVALID_CREDENTIALS`, `ACCOUNT_DISABLED`, `NICKNAME_TAKEN`, `INVALID_NICKNAME`, `GAME_NOT_FOUND`, `GAME_ALREADY_STARTED`, `LOBBY_LOCKED`, `GAME_FULL`, `KICKED`, `GAME_NOT_FINISHED`, `INVALID_PDF`, `PDF_NO_TEXT`, `AI_PROVIDER_ERROR`, `AI_INVALID_OUTPUT`, `RATE_LIMITED`, `LAST_ADMIN`.

Socket events: see [`SOCKETS.md`](SOCKETS.md). Postman: [`QuizBlitz.postman_collection.json`](QuizBlitz.postman_collection.json).
