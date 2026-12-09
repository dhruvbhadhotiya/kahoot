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

_No build prompts logged yet._
