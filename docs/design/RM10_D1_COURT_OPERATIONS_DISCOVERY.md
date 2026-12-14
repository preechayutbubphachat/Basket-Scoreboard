# RM-10-D1 — Court Operations Dashboard Discovery & Gap Audit

- Milestone: `RM-10 — Court Operations Dashboard`
- Slice: `RM-10-D1` (Discovery only — no application source, migration, or test code changed)
- Recorded: `2026-12-14`
- Baseline commit: `ec68995` (`main`, post-RM-09 closure)
- Governing references: `docs/ROADMAP_MASTER.md`, `docs/ui/UI_DASHBOARDS.md`, `docs/agent/CODE_REVIEW_CHECKLIST.md`

---

## 1. Existing Implementation Inventory (Verified on `main`)

### Database Schema (No Migration Required for P1/P2)
- `venues` & `courts` (`migrations/011_create_venues_courts_tables.sql`): `venue_id`, `name`, `short_name`, `address`, `active`; `court_id`, `venue_id`, `label`, `display_name`, `active`, `UNIQUE(venue_id, label)`.
- `display_screens`, `display_scenes`, `display_screen_active_scenes` (`migrations/013_create_display_screen_tables.sql`): tournament-scoped display screens and their active scene assignment.
- `matches` (`003_create_match_tables.sql`): links courts via `metadata.courtId` / `metadata.courtLabel` / `metadata.venueId` and `venue_name`.

### Backend APIs
- `GET /api/v1/venues`, `POST /api/v1/venues`, `POST /api/v1/venues/:venueId/courts` (`apps/api/src/tournaments/venueCourtService.ts`).
- `GET / POST / PUT /api/v1/admin/display-screens*` (`apps/api/src/routes/displayScreenRoutes.ts`).
- `PATCH /api/v1/matches/:matchId/schedule` (added in `RM-09-P1` — supports audited court reassignment).

### Frontend UI
- Venue & court creation forms exist inside `AdminTournamentSchedulePage`.
- Display screen management exists at `/admin/display-screens`.
- **Dedicated Court Operations Dashboard route (`/admin/courts`) is `NOT IMPLEMENTED`.**

---

## 2. Gap Analysis

| Gap ID | Area | Current State | Required for RM-10 |
|---|---|---|---|
| **G-RM10-01** | **Court Operations Read Model API** | No aggregated per-court endpoint combining venues, courts, live/upcoming matches, readiness, conflicts, and linked display screens. | Add ADMIN-only `GET /api/v1/admin/courts/operations` (optional `?tournamentId=`) returning venue-grouped court cards, per-court live & upcoming match timeline, readiness/conflict summaries, unassigned-court matches, and sanitized display-screen status. |
| **G-RM10-02** | **Guarded Court Update / Active Toggle** | `venueCourtService.ts` only creates venues/courts; cannot toggle court `active` (maintenance/closed) or edit `displayName`. | Add ADMIN + CSRF `PATCH /api/v1/courts/:courtId` with `audit_logs`; hard-block deactivating a court that currently has a `LIVE` match assigned. |
| **G-RM10-03** | **Device Telemetry Boundary (Honesty Gate)** | No hardware heartbeat table or device-ping telemetry exists in DB/API. | Do **not** fabricate online/offline hardware percentages. Display authoritative screen configuration state (`publicEnabled`, `active`, active scene) and label hardware heartbeat honestly as `NOT_INSTRUMENTED`. |
| **G-RM10-04** | **Court Operations Dashboard UI** | No `/admin/courts` route or navigation link. | Add `AdminCourtOperationsPage` (`/admin/courts`) with tournament filter, venue/court cards, per-court live/upcoming timeline, conflict/readiness indicators, safe inline **Assign / Reassign Court** (reusing `PATCH /api/v1/matches/:matchId/schedule`), court active toggle, and quick links to Live Operations / Officials / Display Screens. |

---

## 3. Security & Privacy Boundary

- `GET /api/v1/admin/courts/operations` and `PATCH /api/v1/courts/:courtId` are strictly **ADMIN-only** (`requireAuth`, plus `requireCsrf` on writes).
- Public display endpoints remain untouched; no device/session/internal identifiers leak to public views.
- Court reassignment and court status updates write `audit_logs` and never mutate `match_events`.

---

## 4. Recommended Bounded Implementation Plan

### `RM-10-P1` — Court Operations Read Model & Guarded Court Update API
- `API_CHANGE_REQUIRED=true` (`GET /api/v1/admin/courts/operations`, `PATCH /api/v1/courts/:courtId`)
- `DB_SCHEMA_CHANGE_REQUIRED=false`
- `EVENT_MODEL_CHANGE_REQUIRED=false`
- `SOCKET_CHANGE_REQUIRED=false`
- Allowlist: `packages/api-contracts/src/index.ts`, `apps/api/src/tournaments/venueCourtService.ts`, `apps/api/src/tournaments/courtOperationsService.ts`, `apps/api/src/routes/tournamentRoutes.ts`, and focused API tests under `tests/api/`.

### `RM-10-P2` — Court Operations Dashboard UI (`/admin/courts`)
- Add `getCourtOperations` and `updateCourt` to `apps/web/src/lib/apiClient.ts`, implement `AdminCourtOperationsPage` in `apps/web/src/App.tsx` with admin navigation link, and add web contract tests under `tests/web/`.
