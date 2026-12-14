# RM-09-D1 — Match Pairing Dashboard Discovery & Contract/Visual Gap Audit

- Milestone: `RM-09 — Match Pairing Dashboard`
- Slice: `RM-09-D1` (Discovery only — no application source, migration, or test code changed)
- Recorded: `2026-12-14`
- Baseline commit: `c77271d` (`main`, post-RM-08 closure and PR #8–#11 integration)
- Governing references: `docs/ROADMAP_MASTER.md`, `docs/ui/UI_DASHBOARDS.md` (§11), `docs/design/BSB_UI_DESIGN_ASSET_MAP.md`, `docs/agent/CODE_REVIEW_CHECKLIST.md`

---

## 1. Existing Implementation Inventory (Verified on `main`)

### Backend APIs & Services
- `GET /api/v1/tournaments/:tournamentId/schedule` (`apps/api/src/routes/tournamentRoutes.ts`) — Admin-only protected schedule decorated with `readiness` (`matchReadinessService.ts`), `conflicts` (`deriveScheduleConflicts`), and `operations` links.
- `POST /api/v1/tournaments/:tournamentId/matches` (`tournamentSetupService.ts`) — Admin-only creation of scheduled matches with active HOME/AWAY teams, venue/court metadata, `scheduledAt`, and `matchCode`.
- `GET /api/v1/public/tournaments/:tournamentId/schedule` — Public read-only schedule filtered to `m.status IN ('SCHEDULED', 'LIVE', 'FINAL')`, decorated only with sanitized `publicReadiness` (excludes `operations`, `conflicts`, and private official names).
- `GET /api/v1/operator/matches` & `GET /api/v1/tournaments/:tournamentId/live-dashboard` — Operator-scoped assigned matches and live dashboard views.
- `POST / GET / DELETE /api/v1/matches/:matchId/officials` (`matchOfficialRoutes.ts`) — Admin official assignments with `audit_logs`.

### Frontend UI (Post-PR #11)
- `/admin/tournaments/:tournamentId/schedule` (`AdminTournamentSchedulePage` in `apps/web/src/App.tsx`, styled by `apps/web/src/styles/bsb-design-adoption.css`) — includes create-match form, `ScheduleFilterBar`, `ScheduleTable` (`mode="admin"`), and `bsb-pairing-review` selected-match review card with `Open existing match operations` link.
- `/public/tournaments/:tournamentId/schedule` & `/operator/matches` — public schedule and operator landing views.

---

## 2. Gap Analysis (Contract, Backend, Security, UI)

### 2.1 Backend & API Contract Gaps (Blocking RM-09 Closure)
| Gap ID | Area | Current State | Required for RM-09 |
|---|---|---|---|
| **G-RM09-01** | **Edit Pairing / Schedule** | No `PATCH` endpoint to update `scheduledAt`, `courtId`/`venueLabel`, `matchCode`, or pre-start teams. | Add Admin-only `PATCH /api/v1/matches/:matchId/schedule` (CSRF + `audit_logs`). Hard-block team changes if match is `LIVE`/`FINAL`/`CANCELLED` or has any `match_events`. |
| **G-RM09-02** | **Guarded Postpone / Cancel** | No endpoint to postpone or cancel a scheduled match. | Add Admin-only `POST /api/v1/matches/:matchId/postpone` and `POST /api/v1/matches/:matchId/cancel` requiring non-empty `reason` + `audit_logs`. Hard-block `FINAL` matches and matches with live events. |
| **G-RM09-03** | **Team Double-Booking Conflict** | `deriveScheduleConflicts()` checks same-court + same-time only. | Add `TEAM_TIME_CONFLICT` warning when the same team is paired in two overlapping scheduled matches. |
| **G-RM09-04** | **Create-Match Audit Trail** | `createScheduledTournamentMatch()` inserts into `matches` without writing `audit_logs`. | Write an `audit_logs` entry on pairing creation alongside edit/postpone/cancel. |

### 2.2 Deferred / Non-Blocking Metadata Gaps
- `stage_name` and `group_name` return `NULL` in `tournamentScheduleService.ts`; full stage/group/bracket modeling belongs to `RM-13` (Admin Tournament Dashboard) and does not block `RM-09`.

### 2.3 Frontend & Visual Parity Gaps
- `bsb-pairing-review` is currently read-only with a single `Open existing match operations` link; it lacks:
  - Guarded **Edit Schedule**, **Postpone**, and **Cancel** actions (with confirmation + mandatory reason for postpone/cancel).
  - Direct quick links from the selected match detail panel to **Officials** (`/admin/matches/:matchId/officials`), **Roster** (`/admin/matches/:matchId/rosters`), and **Lineup** (`/admin/matches/:matchId/lineup`).
  - Browser screenshot/responsive parity verification at `1920×1080`, `390×844`, and `320px` against `Match Pairing Dashboard.png`.

### 2.4 Security & Event-Store Invariants (Must Preserve)
- Public schedule stays strictly read-only, filtered to published statuses (`SCHEDULED`, `LIVE`, `FINAL`), with zero private audit/official/conflict leakage.
- All pairing mutations require `ADMIN` session + `x-csrf-token` + `audit_logs`.
- Never delete matches that have `match_events`; never update or delete rows in `match_events`.

---

## 3. Recommended Bounded Implementation Plan

### `RM-09-P1` — Guarded Pairing Edit, Postpone, Cancel API & Team-Conflict Detection
- `API_CHANGE_REQUIRED=true` (`PATCH /api/v1/matches/:matchId/schedule`, `POST /api/v1/matches/:matchId/postpone`, `POST /api/v1/matches/:matchId/cancel`)
- `DB_SCHEMA_CHANGE_REQUIRED=false` (uses existing `matches`, `matches.metadata`, `audit_logs`)
- `EVENT_MODEL_CHANGE_REQUIRED=false` (admin schedule lifecycle only; `match_events` untouched)
- `SOCKET_CHANGE_REQUIRED=false`
- Scope allowlist: `packages/api-contracts/src/index.ts`, `apps/api/src/tournaments/tournamentSetupService.ts`, `apps/api/src/tournaments/tournamentScheduleService.ts`, `apps/api/src/routes/tournamentRoutes.ts`, and focused API tests under `tests/api/`.

### `RM-09-P2` — Pairing Dashboard UI Actions & Responsive Closure
- Wire Edit/Postpone/Cancel modals (with confirmation + reason) and Officials/Roster/Lineup quick links into `AdminTournamentSchedulePage` (`bsb-pairing-review`), add web tests, and verify responsive layouts.
