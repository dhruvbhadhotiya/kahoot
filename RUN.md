# Run QuizBlitz

## Requirements

- Node.js 20 or newer
- npm
- Internet access on the first run (the in-memory MongoDB binary is downloaded once, ~600 MB)
- MongoDB is **optional**

## Quick start (no MongoDB needed)

From the repository root:

```bash
npm install
npm run dev
```

Open **http://localhost:5173**.

That is the whole setup. `npm install` also installs the server and client (root `postinstall`). The
server detects that no MongoDB is running, starts an in-memory MongoDB, and seeds:

- 3 users
- 6 quizzes covering every question type
- 3 finished games with reports

The in-memory database resets on every server restart and is re-seeded automatically. No `.env` file
is required for the demo.

### Demo logins

| Role | Email | Password |
|---|---|---|
| Admin | `admin@demo.com` | `Admin@123` |
| Host (Ms. Sharma) | `host1@demo.com` | `Host@123` |
| Host (Mr. Rao) | `host2@demo.com` | `Host@123` |

Players do not need an account: open the landing page, enter a live game PIN, and pick a nickname.

## Run with a real MongoDB

1. Copy the example environment file:

   ```bash
   # macOS/Linux
   cp server/.env.example server/.env

   # Windows PowerShell
   copy server\.env.example server\.env
   ```

2. Put a local or Atlas connection string in `server/.env`:

   ```env
   MONGO_URI=mongodb://127.0.0.1:27017/quizblitz
   JWT_SECRET=replace_with_a_long_random_string
   ```

3. Seed and start:

   ```bash
   npm run seed
   npm run dev
   ```

To reset only the demo records later:

```bash
npm --prefix server run seed -- --reset
```

## All commands (repo root)

| Command | Purpose |
|---|---|
| `npm install` | Install root + server + client dependencies |
| `npm run dev` | Start API (`:5000`) and Vite (`:5173`) together |
| `npm run seed` | Seed demo data (mainly for a real `MONGO_URI`) |
| `npm test` | Run 82 server tests |
| `npm run loadtest` | 300-player Socket.io load test (server must be running) |
| `npm run build` | Production build of the client |
| `npm run install:all` | Same as `npm install` |

## Configuration (optional)

Edit `server/.env`:

```env
# Real AI instead of the deterministic mock
GEMINI_API_KEY=your_key
AI_PROVIDER=gemini
AI_MODEL=gemini-2.5-flash

# Cloudinary instead of server/uploads/
CLOUDINARY_URL=cloudinary://api_key:api_secret@cloud_name
```

Without a Gemini key the AI review flow still works with clearly labelled mock drafts.

## Troubleshooting

### First run looks stuck

The first start downloads a MongoDB binary (~600 MB). Wait for
`In-memory MongoDB ready` in the server console. Later starts are fast.

### `npm run dev` says the port is in use

Ports `5000` (API) and `5173` (client) must be free. Stop the old process or restart the terminal.
On Windows:

```powershell
Get-NetTCPConnection -LocalPort 5000
Stop-Process -Id <OwningProcess> -Force
```

### `esbuild` / install-scripts error (npm 12)

The required install scripts are already pinned in `package.json`. If a build still complains:

```bash
npm install-scripts approve esbuild
npm install-scripts approve mongodb-memory-server
```

### No internet on the target machine

`npm install` itself needs the npm registry. If MongoDB is available locally, set `MONGO_URI` so
the app does not need the in-memory binary.

### Login works but the session expires after a server restart

This is expected in dev when `JWT_SECRET` is not set: a temporary secret is generated per boot. Set
`JWT_SECRET` in `server/.env` for a stable session.

### Tests

```bash
npm test
```

All 82 tests should pass. They use their own in-memory MongoDB and do not touch your demo data.

## Verify a build

```bash
npm run build
```

The client production bundle is written to `client/dist/`.

## Important local URLs

- App: http://localhost:5173
- API health: http://localhost:5000/api/v1/health
- API base: http://localhost:5000/api/v1
- Uploads: http://localhost:5000/uploads/...

Docs: [`README.md`](README.md) · [`docs/API.md`](docs/API.md) · [`docs/SOCKETS.md`](docs/SOCKETS.md) ·
[`docs/TESTING.md`](docs/TESTING.md)
