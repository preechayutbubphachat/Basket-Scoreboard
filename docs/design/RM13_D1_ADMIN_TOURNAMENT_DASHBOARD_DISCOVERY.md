# RM-13-D1 — Admin Tournament Dashboard Discovery & Gap Audit

- **Milestone:** `RM-13` (Admin Tournament Dashboard)
- **Status:** `DISCOVERY COMPLETE`
- **Date:** 2026-12-14
- **Intended Roles:** `ADMIN` and `SUPER_ADMIN` only (deny by default; CSRF required on all writes; confirmation + non-empty reason + append-only `audit_logs` entry on guarded state transitions).

## 1. Existing Implementation Baseline
- Tournament CRUD, schedule creation, venue/court setup, display themes, and court operations exist in `apps/api/src/routes/tournamentRoutes.ts`.
- `/admin/tournaments` (`AdminTournamentsPage`) currently provides a basic tournament creation form and list, without unified overview KPIs, module readiness links, guarded status transitions, or recent audit activity.
- `requireAdmin` in `tournamentRoutes.ts` checked `user.role !== "ADMIN"` (missing `SUPER_ADMIN` parity).

## 2. RM-13 Closure Scope
1. **RM-13-P1 — Admin Tournament Overview Read-Model & Guarded Status API:**
   - `GET /api/v1/admin/tournaments/overview` (`getAdminTournamentDashboardOverview`) — aggregates live counts across `tournaments`, `matches`, `teams`, `venues`, `courts`, per-tournament operational status, and recent `audit_logs` entries.
   - `PATCH /api/v1/admin/tournaments/:tournamentId/status` (`updateTournamentStatusGuarded`) — requires `ADMIN`/`SUPER_ADMIN` + CSRF + non-empty `reason`, updates `tournaments.status` transactionally, and appends a `TOURNAMENT_STATUS_UPDATED` audit log row.
   - Update `requireAdmin` in `tournamentRoutes.ts` to allow both `ADMIN` and `SUPER_ADMIN`.
2. **RM-13-P2 — Unified Admin Tournament Dashboard Panel UI:**
   - `AdminTournamentDashboardPanel.tsx` using ArenaScore `finora-kpi-*` classes — renders overview metrics, operational module shortcuts, guarded status transition form (with reason), and recent audit activity table inside `/admin/tournaments` without altering any public pages.
