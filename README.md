# HelpHub

Ask questions about your company’s own documents and get answers you can check. Each company has its own workspace, every answer cites the passages it came from, and unrelated questions are refused.

[![CI](https://github.com/Krishna-Keerthan/HelpHub/actions/workflows/ci.yml/badge.svg)](https://github.com/Krishna-Keerthan/HelpHub/actions/workflows/ci.yml)
[![Frontend](https://github.com/Krishna-Keerthan/HelpHub/actions/workflows/frontend.yml/badge.svg)](https://github.com/Krishna-Keerthan/HelpHub/actions/workflows/frontend.yml)

**[Open the live demo](https://frontend-two-blush-lan0ovha4l.vercel.app)** and press **Try the demo**. No account is needed.

## Measured results

| What | Result |
|---|---|
| Tenant isolation under concurrent load | 2,944 forbidden writes attempted over five runs, all blocked, no leaked rows ([method and limits](backend/tests/README.md#isolation-stress-run-2026-11-01)) |
| Right document in the top 5 (32 questions) | Hybrid 32, keyword 32, vector 31 ([details](docs/demo/mode-summary.md)) |
| Refusal at the 0.59 cut-off | All 16 off-topic questions refused; 13 of 15 near-miss questions still reached the model ([details](docs/review/accepted-risks.md)) |

These come from small, local test sets. The questions were written by the project author.

## Try it

The demo is a shared, read-only workspace, so do not enter personal information. The backend runs on a free tier and sleeps when idle, so the first request can be slow.

In **Chat**:

1. Ask `I am getting a 401 error`, then open a citation to read the passage behind the answer.
2. In the same chat, ask `Is there any alternative`. The follow-up is read in context.
3. Ask something the documents don’t cover, such as `What’s the weather?`, to see the refusal.

In **Compare**, the suggested questions show where keyword, vector and hybrid search differ.

## Screenshots

![Chat in dark theme: an answer with a citation chip and its source](docs/images/chat-dark.png)

![Compare page in light theme: vector, keyword and hybrid results side by side](docs/images/compare-light.png)

![Documents page in dark theme](docs/images/documents-dark.png)

## What it does

- Accepts `.txt`, `.md` and `.pdf` uploads, splits them into chunks and embeds each chunk.
- Streams answers built from the signed-in workspace’s documents, with `[n]` citations.
- Shows the cited passage when a citation is opened. If the document has been deleted, it says the passage is no longer available.
- Handles follow-up questions. If one finds nothing, it is rewritten as a standalone question and searched again, or the app asks what you mean.
- Refuses when nothing relevant enough is found.
- Searches by vector, keyword or both, with a page that compares them.
- Has admin, agent and viewer roles. Admins and agents upload; only admins delete documents and manage users.
- Restores the open conversation after a page refresh. Light and dark themes.

## How it works

```mermaid
flowchart LR
    B[Browser] -->|same-origin /api/*, httpOnly cookies| N[Next.js server<br/>BFF on Vercel]
    N -->|Bearer access token| F[FastAPI<br/>on Render]
    F -->|app role, RLS per tenant| P[(PostgreSQL<br/>pgvector + tsvector)]
    F -->|embed chunks and questions| E[Cloudflare Workers AI<br/>embeddings]
    F -->|rewrite follow-ups, stream answers| L[Groq<br/>LLM]
```

The browser never talks to FastAPI directly. The Next.js server keeps the tokens in cookies and forwards requests.

A chat question (`POST /chat/stream`, see [`docs/api/chat-stream.md`](docs/api/chat-stream.md)) goes through these steps:

1. The question is saved, recent history is loaded and the question is embedded.
2. Vector and keyword matches are merged with reciprocal rank fusion, in one SQL statement.
3. Passages below a similarity cut-off (`min_retrieval_score`, 0.59) are dropped.
4. If passages remain, the sources are sent, then the answer streams in.
5. If none remain on a follow-up, one extra model call rewrites the question or asks a clarifying one. A rewrite must pass the same cut-off.
6. Otherwise the user gets a fixed “no answer” reply. A first question that finds nothing never reaches the model.

### Design notes

- **Tenant isolation.** The tenant comes from the signed login token, never from a request field. Postgres row-level security is a second layer, and the app connects as a limited database role.
- **Login.** Access tokens last 15 minutes. Refresh tokens last 7 days and are single-use; reusing a spent one revokes the whole session family. Passwords use Argon2 and login is rate-limited.
- **No open transaction during slow calls.** Embedding and model calls run with no database transaction held.
- **Clarifying questions are restricted.** No citation backs them, so links, citation marks, extra sentences and new numbers are rejected in favour of a fixed sentence.
- **Errors as codes.** A failed chat stream returns a short code. Provider error text is never shown.

## Tech stack

| Layer | Tool |
|---|---|
| Frontend | Next.js 16, React 19, TypeScript, Tailwind CSS 4, TanStack Query |
| API | FastAPI, Pydantic, SQLAlchemy 2 (async), Alembic |
| Database | PostgreSQL with pgvector and `tsvector` |
| Embeddings | Cloudflare Workers AI in production, fastembed locally |
| LLM | Groq API |
| Auth | Argon2 (pwdlib), PyJWT |
| PDF text | pypdf in a resource-limited child process |
| Tests | pytest, Vitest |
| Hosting | Vercel, Render and Supabase, all on free tiers |
| Tooling | uv, ruff, import-linter, pip-audit, gitleaks |

## Run it locally

You need Docker with Compose, [uv](https://docs.astral.sh/uv/) with Python 3.12 or newer, Node 24 (`frontend/.nvmrc`) and a [Groq](https://console.groq.com/) API key. Embeddings run locally unless `EMBEDDING_PROVIDER=cloudflare`.

```bash
cp .env.example .env            # fill in the values; comments explain each
docker compose up -d --wait     # Postgres with pgvector on localhost:5432

cd backend
uv sync
uv run alembic upgrade head
uv run python scripts/seed_tenant.py --help   # creates a workspace and its first admin
uv run fastapi dev app/main.py                # API on :8000, docs at /docs

cd ../frontend
cp .env.example .env.local      # set BACKEND_URL to the running backend
npm ci
npm run dev                     # UI on :3000
```

The demo button needs `DEMO_EMAIL`, `DEMO_PASSWORD` and `DEMO_TENANT_SLUG` on the frontend ([`docs/frontend/deploy.md`](docs/frontend/deploy.md)). Set `DEMO_EMAIL` and `DEMO_TENANT_SLUG` on the backend too, so the shared account gets its higher login limit.

## Testing and CI

Over 600 backend tests (pytest) and 300 frontend tests (Vitest). Start Postgres first, then run `uv run pytest` from `backend/`, and `npm test` from `frontend/`. `scripts/gate.sh` runs lint, layering, secret and security checks (`--full` adds the whole test suite) and refuses a non-local database.

GitHub Actions runs on every pull request and push to main: the gate, a dependency audit, a Docker image build and a secret scan. Frontend changes also run lint, typecheck, tests, build and a colour-contrast check.

Covered: tenant isolation, login and token refresh, rate limits, role checks, the model and embedding clients, refusal and follow-up handling, uploads, search and the API contract.

Not covered: visual layout, animation, most of the home page and the helper scripts. Model behaviour is tested with a scripted stand-in, so answer and rewrite quality are checked by hand.

## Deployment

The frontend runs on Vercel, the backend on Render and the database on Supabase. A manual workflow (`.github/workflows/db-ops.yml`) provides `migrate` and `backup` jobs, but no backups exist: the `backup` job cannot run while the repository is public. See [`docs/deploy/runbook.md`](docs/deploy/runbook.md) and [`docs/frontend/deploy.md`](docs/frontend/deploy.md).

## Known limitations

- **Cold start.** The first request after an idle period is slow. The wake-up time has not been measured.
- **The cut-off is weak on near-miss questions.** Expect some wrong answers on questions close to the documents, and some wrong refusals.
- **The model can stretch a related fact.** Open the citation to check an answer.
- **Follow-ups are imperfect.** The app may ask for clarification when the meaning seemed clear.
- **Free quotas.** Search and chat fail if the embedding allowance runs out, and each rewrite uses part of the Groq limit.
- **Upload size.** The browser caps uploads at 4 MiB; extracted text is capped at 500,000 characters.
- **Rate limits are in-process,** so they reset on restart. All demo visitors share one chat limit.
- **Missing features.** Users cannot be removed or have their password reset from the app, past conversations cannot be browsed, and there is no human hand-off.

New workspaces are created by the operator; there is no public sign-up. The longer list of accepted risks is in [`docs/review/accepted-risks.md`](docs/review/accepted-risks.md).

## Author

Krishna Keerthan K, [github.com/Krishna-Keerthan](https://github.com/Krishna-Keerthan).