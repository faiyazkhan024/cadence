# Cadence — Agile Sprint & Engineering Task Management Suite

Cadence is a full-stack Agile Sprint and Engineering Task Management suite built as a **pnpm workspace monorepo** with a NestJS + Prisma PostgreSQL API, a React 19 + Vite + Tailwind CSS v4 frontend, and shared TypeScript validation contracts.

---

## Architecture & Monorepo Structure

```text
cadence/
├── apps/
│   ├── api/                 # NestJS REST API, Prisma ORM, Swagger (/api/docs), Jest + Supertest
│   │   ├── prisma/          # PostgreSQL schema & migrations
│   │   ├── src/             # auth, health, prisma, sprints, supabase, tasks, users, workspaces
│   │   └── Dockerfile
│   └── web/                 # React 19 + Vite SPA, Tailwind v4, TanStack Query, Zustand, Recharts, dnd-kit
│       ├── e2e/             # Playwright end-to-end smoke suite
│       ├── src/             # pages, components, stores, API clients & Vitest/RTL tests
│       ├── nginx.conf
│       └── Dockerfile
├── packages/
│   └── shared-types/        # Shared TS interfaces, enums, and validation helpers (tsup + node:test)
├── .github/workflows/ci.yml # GitHub Actions CI (format, lint, typecheck, build, unit/integration, E2E)
└── docker-compose.yml       # Local full-stack container orchestration (postgres, api, web)
```

---

## Key Features

- **Authentication & Profiles:** JWT access + refresh token rotation (`bcryptjs`), Auth Guards, protected frontend routes, and user profile/password settings (`/settings/profile`).
- **Workspaces & RBAC:** Multi-workspace creation, switching, slug management, and Admin/Member role management (`/settings/workspace`).
- **Sprints & Cycle Rollover:** Planned/Active/Completed sprint lifecycle with single-active-sprint enforcement and unfinished-task rollover on completion (`/sprints`).
- **Tasks, Subtasks, Comments & Activity:** Rich task CRUD, subtasks checklist, author/admin comment controls, automatic activity logging, archive/restore, and soft-delete.
- **Dual Views (Table & 6-Column Kanban Board):**
  - Paginated, sortable **Data Table** with inline status/priority edits, debounced full-text search, multi-select filters, and URL search-param synchronization (`/`).
  - **6-Column Kanban Board** (`Backlog`, `To Do`, `In Progress`, `In Review`, `Completed`, `Cancelled`) via `@dnd-kit` with optimistic updates, error rollback, column collapse, and atomic backend reindexing (`/?view=board`).
- **Sprint & Workspace Analytics:** Prisma-aggregated KPIs, daily burndown (Tasks / Hours), sprint velocity, and status/priority/category charts powered by Recharts (`/analytics`).
- **System Polish:** Live `/api/v1/health` status indicator, light/dark theme toggle, responsive mobile navigation drawer, and global toast notifications.

---

## Prerequisites

- **Node.js** `>= 20` (CI targets Node `22`)
- **pnpm** `>= 10` (`packageManager: pnpm@12.9.1`)
- **PostgreSQL** (local instance or Supabase PostgreSQL)
- **Docker & Docker Compose** (optional, for containerized startup)

---

## Local Development Setup

### 1. Install Dependencies

```bash
pnpm install
```

### 2. Configure Environment Variables

Copy the example env files (never commit `.env` files):

```bash
cp apps/api/.env.example apps/api/.env
cp apps/web/.env.example apps/web/.env
```

Key variables in `apps/api/.env`:

| Variable                                                                               | Description                                                            | Default / Example       |
| :------------------------------------------------------------------------------------- | :--------------------------------------------------------------------- | :---------------------- |
| `NODE_ENV`                                                                             | Runtime environment (`development`, `production`, `test`)              | `development`           |
| `PORT`                                                                                 | API HTTP listen port                                                   | `3001`                  |
| `API_PREFIX`                                                                           | Global route prefix                                                    | `api/v1`                |
| `CORS_ORIGIN`                                                                          | Comma-separated allowed frontend origins                               | `http://localhost:5173` |
| `DATABASE_URL`                                                                         | PostgreSQL connection string (pooler supported with `?pgbouncer=true`) | —                       |
| `DIRECT_URL`                                                                           | Direct/session PostgreSQL connection string for Prisma migrations      | —                       |
| `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SECRET_KEY`, `SUPABASE_JWKS_URL` | Optional Supabase Server SDK credentials                               | —                       |
| `JWT_ACCESS_SECRET`                                                                    | Signing secret for access tokens (32+ chars in production)             | —                       |
| `JWT_REFRESH_SECRET`                                                                   | Signing secret for refresh tokens (32+ chars in production)            | —                       |
| `JWT_ACCESS_EXPIRES_IN`                                                                | Access token TTL (`15m`, `900`, etc.)                                  | `15m`                   |
| `JWT_REFRESH_EXPIRES_IN`                                                               | Refresh token TTL (`7d`, etc.)                                         | `7d`                    |
| `BCRYPT_SALT_ROUNDS`                                                                   | Bcrypt hashing cost factor                                             | `10`                    |

Key variable in `apps/web/.env`:

| Variable       | Description                                | Default                        |
| :------------- | :----------------------------------------- | :----------------------------- |
| `VITE_API_URL` | Backend API base URL (including `/api/v1`) | `http://localhost:3001/api/v1` |

### 3. Generate Prisma Client & Apply Migrations

```bash
pnpm --filter @cadence/shared-types build
pnpm --filter @cadence/api prisma:generate
pnpm --filter @cadence/api prisma:migrate
pnpm --filter @cadence/api db:verify
```

### 4. Start API & Web Servers

```bash
pnpm dev
```

- **Web App:** `http://localhost:5173`
- **API Base:** `http://localhost:3001/api/v1`
- **Swagger / OpenAPI Docs:** `http://localhost:3001/api/docs`

---

## Docker Compose

Run PostgreSQL, NestJS API (with automatic `prisma:deploy`), and Nginx-hosted Web SPA together:

```bash
docker compose up --build
```

- Web UI: `http://localhost:5173` (Nginx proxies `/api/*` directly to `http://api:3001/api/*`)
- API: `http://localhost:3001/api/v1/health`

Override default credentials/secrets via shell env or a root `.env` file before deploying outside local development (`JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`, `POSTGRES_PASSWORD`).

---

## Scripts & Verification

```bash
pnpm format:check                              # Prettier check
pnpm lint                                      # ESLint across monorepo
pnpm typecheck                                 # TypeScript check across all packages/apps
pnpm build                                     # Build shared-types, api, and web
pnpm -r --workspace-concurrency=1 --if-present test  # Shared-types, Jest API, and Vitest RTL suites
pnpm test:e2e                                  # Playwright Chromium E2E smoke flow
```

For fresh CI/browser environments, install Chromium once via:

```bash
pnpm --filter @cadence/web exec playwright install --with-deps chromium
```
