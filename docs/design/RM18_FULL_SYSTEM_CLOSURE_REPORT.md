# RM-18: Full-System UI, Security, Realtime & Production Closure Report

Date: 2026-12-14
Milestone: `RM-18` — Full-System UI, Security, Realtime & Production Closure
Status: `INTEGRATED (PRODUCTION DEPLOYMENT GATE PENDING OWNER APPROVAL)`

## 1. Milestone Integration Matrix (RM-00 through RM-18)

| Milestone | Scope | Integration State | Key Evidence |
|---|---|---|---|
| RM-00 | Accessibility Integration Baseline | `INTEGRATED` | `4811444d` |
| RM-01 | Shared Design System & Application Shell | `INTEGRATED` | Design tokens & public/auth shell split |
| RM-02 | Public Scoreboard Visual Parity Closure | `INTEGRATED` | Public display allowlist & 16:9 broadcast rail |
| RM-03 | Unified LiveMatchShell Foundation | `INTEGRATED` | Operator live shell + realtime/polling fallback |
| RM-04 | Unified Lineup & Match Operations | `INTEGRATED` | Authoritative lineup & starter readiness |
| RM-05 | Score, Clock & Correction Control | `INTEGRATED` | Append-only events & compensating corrections |
| RM-06 | Foul & Coach Technical Governance | `INTEGRATED` | Coach designation, technical fouls, intent queue |
| RM-07 | Timeout Control & Canonical Opportunity | `INTEGRATED` | `178a5aee` |
| RM-08 | Lineup / Roster Dashboard & Policy Decisions | `INTEGRATED` | `ec09074` + `docs/rules/RM08_ROSTER_POLICY_DECISIONS.md` |
| RM-09 | Match Pairing Dashboard | `INTEGRATED` | Guarded edit/postpone/cancel + `TEAM_TIME_CONFLICT` |
| RM-10 | Court Operations Dashboard (`/admin/courts`) | `INTEGRATED` | Court overview API + live-match deactivation `409` guard |
| RM-11 | Match Summary Dashboard | `INTEGRATED` | Period breakdown, CSV export & `/public/match-summary/:matchId` |
| RM-12 | Historical Replay Dashboard | `INTEGRATED` | `c34e37c` (`GET /replay/state-at/:seq`, bookmarks, CSV) |
| RM-13 | Admin Tournament Dashboard | `INTEGRATED` | `700339f` (overview API, audited status transition, UI panel) |
| RM-14 | Rule Profile Dashboard (`/admin/rule-profiles`) | `INTEGRATED` | `34faf75` (versioned registry, immutability `409` guard, `NEEDS_SOURCE`) |
| RM-15 | Global Audit Log Dashboard (`/admin/audit-logs`) | `INTEGRATED` | `8c47e39` (paginated search API, RFC 4180 CSV export, read-only UI) |
| RM-16 | Public Schedule Dashboard | `INTEGRATED` | `b218020` (sequence stripping, filters, `Time TBD`/`Venue TBD`, no fake scores) |
| RM-17 | Public Standings Dashboard | `INTEGRATED` | `774d6ec` (unpublished exclusion, shared rank, `winPct`, `recentForm`, `NEEDS_SOURCE`) |
| RM-18 | Full-System Closure & Production Readiness | `INTEGRATED` | `tests/api/rm18-full-system-security-closure.test.ts` + this report |

Additionally, **ArenaScore Phase 1 Backend Recovery** (`07ec0c0`, `2b78cc5`) and **Phase 2 1:1 ArenaScore UI Recovery** (`44b0198`, `59b7a2e`, `138b679`, `bf10421`) are integrated on `main`.

## 2. Full-System Verification Evidence

- **Event-Store & Audit Immutability Guard:** `EVENT_AUDIT_GUARD_CLEAN` — zero `UPDATE`, `DELETE`, or `TRUNCATE` statements against `match_events` or `audit_logs` across `apps/api/src` and `packages/`.
- **Git Secret Hygiene:** Only `apps/web/.env.production` (`VITE_API_BASE_URL=`, empty same-origin setting) is tracked; zero `.env` secrets, keys, or `staging-db.env` files in Git.
- **Monorepo Typecheck & Web Build:** `npm run build` passed with 0 errors.
- **Single-App Plesk/Passenger Production Build:** `npm run build:single` passed cleanly (`apps/api/dist` + `apps/web/dist`).
- **RBAC, CSRF & Public/Private Boundary Suite:** `tests/api/rm18-full-system-security-closure.test.ts` verifies:
  - Deny-by-default `401` (unauthenticated) and `403` (`VIEWER`) across RM-10..RM-15 admin endpoints.
  - Public endpoints (`/api/v1/public/tournaments`, `/schedule`, `/standings`, `/api/v1/health`) operate without auth and expose zero internal `currentSeq`, `conflicts`, `operations`, `readiness`, or credential fields.
- **Full Automated Test Suite:** `npm test` — 119 passed | 8 skipped (127 test files), 954 passed | 65 skipped (1,019 tests), 0 failed.

## 3. Rollback & Deployment Architecture (Plesk Staging)

- **Active Live Staging (`https://scoreboard-staging.ob-gate.com/`):** Remains untouched on `/scoreboard-staging.ob-gate.com/app-staging-r2` (`staging-passenger-private.cjs` + `staging-db.env`), serving the owner-preferred original ArenaScore UI.
- **Staged Git Deployment Path:** `/scoreboard-staging.ob-gate.com/app-staging-git` synced via Plesk Git (`origin/main`).
- **Instant Rollback Proof:** Switching Plesk Node.js Application Root back to `/scoreboard-staging.ob-gate.com/app-staging-r2` and clicking **Restart App** restores the previous verified release immediately without DB schema loss.

## 4. Honest Disclosure of Remaining Owner-Controlled Gates

1. **Production Deployment Gate:** Intentionally held pending owner approval before switching Staging/Production away from `/app-staging-r2`.
2. **Live MariaDB Integration Suite:** 8 DB-backed test files (`tests/db/*`, `tests/browser/*`) are skipped in local environments without a live disposable MariaDB instance and should be executed against a disposable staging DB prior to production cutover.
3. **Official Governing Rule / Tiebreak Sources (`[NEEDS SOURCE]`):** Rule Profile custom rules and Standings official tiebreak automation remain honestly marked `isOfficial: false` / `[NEEDS SOURCE]` until official federation/tournament governing documents are loaded.
