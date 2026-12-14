# RM-16-D1: Public Schedule Dashboard Discovery & Gap Audit

Date: 2026-12-14
Milestone: `RM-16` — Public Schedule Dashboard
Visual Target: `Public Schedule Dashboard.png` (preserving ArenaScore dark-glass public portal styling)
Status: `DISCOVERY COMPLETE`

## 1. Existing Implementation Inventory

| Layer | File | Current State |
|---|---|---|
| API Route | `apps/api/src/routes/tournamentRoutes.ts` | `GET /api/v1/public/tournaments/:tournamentId/schedule` exists; read-only, no auth required, no query params. |
| Service | `apps/api/src/tournaments/tournamentScheduleService.ts` | `getTournamentSchedule(pool, tournamentId, { publicOnly: true })` filters `m.status IN ('SCHEDULED', 'LIVE', 'FINAL')` and excludes `ARCHIVED` tournaments. |
| Display Projection | `apps/api/src/tournaments/publicScheduleDisplayProjection.ts` | Used by `/public/display` SCHEDULE scene; strictly allowlists `SCHEDULED`, `LIVE`, `FINAL`. |
| Web UI | `apps/web/src/components/ArenaTournamentSchedulePage.tsx` | Renders public schedule inside `ArenaScoreShell` with 4-way status filter and KPI cards. |

## 2. Contract, Security & Visual Gaps Identified

1. **Public Allowlist & Internal Sequence Leakage (`tournamentScheduleService.ts`):**
   - `serializeScheduleRow()` includes `currentSeq` (`last_event_seq`) on every row, even when `options.publicOnly === true`.
   - Defense-in-depth status filtering should also filter out `DRAFT`, `POSTPONED`, `CANCELLED`, and unknown statuses at the application layer in addition to SQL.
2. **Missing Query Filter Contract (`tournamentRoutes.ts` & `packages/api-contracts`):**
   - No validated querystring filters (`status`, `court`, `q`, `limit`) or `publicScheduleMeta` (`totalMatches`, `filteredMatches`, `availableCourts`, `appliedFilters`).
3. **Field Name Mismatch in `ArenaTournamentSchedulePage.tsx`:**
   - UI referenced `m.courtName`, `m.venueName`, and `m.matchCode`, whereas the API returns `courtLabel`, `venueLabel`, and `roundLabel`. As a result, cards fell back to `"Court"` and omitted venue/round labels.
4. **Missing `Time TBD` / `Venue TBD` & Fake Scores on Scheduled Matches:**
   - When `scheduledAt` was `null`, the UI hid the timestamp instead of showing `Time TBD`.
   - When `courtLabel` and `venueLabel` were `null`, the UI showed `"Court"` instead of `Venue TBD`.
   - `SCHEDULED` matches displayed `0 — 0` as if they were live/final scores; scheduled fixtures must display `vs` (no fake scores).
5. **Missing Search & Court Filters + Safe Empty State:**
   - UI lacked search (team/round) and court filter controls, and had no filter reset action on empty filter results.

## 3. Delivery Plan

- **RM-16-P1:** Add `publicScheduleQuerySchema` and `publicScheduleMeta` to `@basket-scoreboard/api-contracts`; harden `getTournamentSchedule(..., { publicOnly: true })` to omit `currentSeq`, enforce defense-in-depth public status allowlist, and support `status`, `court`, `q`, and `limit` query filters on `GET /api/v1/public/tournaments/:tournamentId/schedule`.
- **RM-16-P2:** Upgrade `ArenaTournamentSchedulePage.tsx` (preserving ArenaScore styling) to map `courtLabel`/`venueLabel`/`roundLabel`, render `Time TBD` and `Venue TBD`, display `vs` instead of fake `0 — 0` on scheduled matches, show live period context, add court + search filters, and provide safe empty states.
- **Verification:** Add `tests/api/rm16-public-schedule.test.ts` and `tests/web/rm16-public-schedule-ui.test.ts`, run `npm run build`, event-store guard, and full `npm test`.
