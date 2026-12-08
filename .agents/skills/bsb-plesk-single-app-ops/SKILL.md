---
name: bsb-plesk-single-app-ops
description: >-
  Build, configure, bootstrap, smoke-test, and troubleshoot Basket-Scoreboard
  as a Single Node.js Fastify app on Hostatom/Plesk (scoreboard.ob-gate.com),
  covering build:single, MariaDB migrations, session/CSRF login diagnostics,
  polling-first Socket.IO settings, and pre/post-deploy checks.
---

# Basket Scoreboard — Plesk Single-App Operations & Runbook

Use this skill when building, configuring, migrating, smoke-testing, or troubleshooting `Basket-Scoreboard` on Hostatom/Plesk (`https://scoreboard.ob-gate.com`). Canonical references: `docs/deployment/SINGLE_NODE_APP_PLESK.md` and `README.md`.

## 1. Architecture & Plesk Node.js Settings

One Fastify Node.js app (`app.js` -> `apps/api/dist/index.js`) serves both `/api/v1/*` and the React/Vite SPA (`apps/web/dist`):

- **Application Root / Document Root:** project root
- **Application Startup File:** `app.js` (never runs migrations automatically)
- **Application Mode:** `production`
- **Proxy mode:** `ON`
- **Smart static files processing:** `OFF`
- **Serve static files directly by nginx:** `OFF`
- **Routing rule:** Non-API browser `GET` routes (`/login`, `/admin/matches`, `/operator/matches`, `/public/scoreboard/:matchId`) fall back to `apps/web/dist/index.html`; `/api/*` misses must return Fastify JSON `404` (never HTML).

## 2. Production Environment Variables (Never Commit `.env`)

Set in Plesk Custom Environment Variables (preferred) or server-only `.env`:

```bash
NODE_ENV=production
APP_NAME=Basketball Scoreboard
PUBLIC_BASE_URL=https://scoreboard.ob-gate.com
API_BASE_URL=https://scoreboard.ob-gate.com/api/v1
API_ALLOWED_ORIGINS=https://scoreboard.ob-gate.com
API_CORS_CREDENTIALS=true
WEB_DIST_DIR=apps/web/dist

AUTH_COOKIE_NAME=basket_session
AUTH_SESSION_TTL_MINUTES=480
AUTH_COOKIE_SECURE=true
AUTH_COOKIE_SAME_SITE=Lax
AUTH_COOKIE_DOMAIN=
DEV_AUTH_ENABLED=false
AUTH_BOOTSTRAP_ENABLED=false

REALTIME_MODE=polling
SOCKET_IO_ENABLED=true
REALTIME_SOCKET_TRANSPORTS=polling
VITE_REALTIME_SOCKET_TRANSPORTS=polling
POLLING_INTERVAL_PUBLIC_FAST_MS=300
POLLING_INTERVAL_OPERATOR_FAST_MS=300
```

- Keep `VITE_API_BASE_URL=` empty in `apps/web/.env.production` so browser calls stay same-origin (`/api/v1/...`).
- Leave `AUTH_COOKIE_DOMAIN` empty (host-only cookie).
- Keep `DEV_AUTH_ENABLED=false` and `AUTH_BOOTSTRAP_ENABLED=false` in normal production.
- Use `REALTIME_SOCKET_TRANSPORTS=polling` on Plesk/Passenger when WebSocket upgrades reconnect repeatedly; REST polling remains the fallback.

## 3. Build, Migration & Admin Bootstrap Sequence

Run before clicking **Restart App** in Plesk:

```bash
npm install
npm run build:single
npm run db:check
npm run migrate:status
npm run migrate
npm run auth:seed
```

One-time initial admin creation (remove `AUTH_BOOTSTRAP_ENABLED` and `ADMIN_*` env vars immediately afterward):

```bash
AUTH_BOOTSTRAP_ENABLED=true ADMIN_EMAIL=admin@example.com ADMIN_PASSWORD='replace-with-12-plus-chars' ADMIN_DISPLAY_NAME='Admin' npm run auth:create-admin
```

## 4. Production Smoke Test & Diagnostics

### Health & Login Diagnostics
- `GET https://scoreboard.ob-gate.com/api/v1/health` -> `{"status":"ok","service":"basket-scoreboard-api"}`.
- `GET /api/v1/auth/me` returning `401` before login is expected.
- `POST /api/v1/auth/login` must be the **only** write route exempted from pre-login CSRF; all other private writes require session cookie + `x-csrf-token`.
- If login returns `403`, run:
  ```bash
  npm run auth:probe-login-route
  ```
  Expected result for built-in bad-password probe: `INVALID_CREDENTIALS`. Any `403`, `CSRF_REQUIRED`, or `UNAUTHENTICATED` means middleware or Plesk/nginx blocked the route before credential validation.
- Optional temporary POST probe: set `DEPLOY_DIAGNOSTICS=true` and test `POST /api/v1/_diag/post-probe` (Fastify JSON = reached app; nginx/Plesk HTML 403 = blocked upstream). Reset `DEPLOY_DIAGNOSTICS=false` after debugging.

### Real DB Smoke Match
```bash
SMOKE_TEST_ENABLED=true SMOKE_TEST_HOME_NAME="HOME" SMOKE_TEST_AWAY_NAME="AWAY" npm run smoke:create-match
```
Browser verification checklist:
1. Login as Admin -> `/admin/matches` -> assign a scorer to the smoke match.
2. Login as Scorer -> `/operator/matches` -> open score control -> click `HOME +2`.
3. Open `/public/scoreboard/:matchId` -> verify score updates via polling and zero private audit/session/token/user fields are exposed.
4. Confirm corrections require a reason and `VIEWER` cannot issue commands.
