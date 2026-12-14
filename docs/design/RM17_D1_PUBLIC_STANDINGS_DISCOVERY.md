# RM-17-D1: Public Standings Dashboard Discovery & Gap Audit

Date: 2026-12-14
Milestone: `RM-17` — Public Standings Dashboard
Visual Target: `Public Standings Dashboard.png` (preserving ArenaScore dark-glass public portal styling)
Status: `DISCOVERY COMPLETE`

## 1. Existing Implementation Inventory

| Layer | File | Current State |
|---|---|---|
| API Route | `apps/api/src/routes/tournamentRoutes.ts` | `GET /api/v1/public/tournaments/:tournamentId/standings` exists; read-only, no auth required. |
| Service | `apps/api/src/tournaments/tournamentStandingsService.ts` | Rebuilds provisional standings from `FINISHED`/`FINAL` scoreboard projections, sets `isOfficial: false`, attaches `[NEEDS SOURCE]` rules notice, and flags `TIE_UNRESOLVED`. |
| Contracts | `packages/api-contracts/src/index.ts` | Defines `TournamentStandingsRow` and `TournamentStandingsResponse`. |
| Web UI | `apps/web/src/components/ArenaTournamentStandingsPage.tsx` | Renders tournament picker carousel + standings table inside `ArenaScoreShell`. |

## 2. Contract, Security & Visual Gaps Identified

1. **Unpublished Match Leakage on Public Standings (`tournamentStandingsService.ts`):**
   - `getTournamentStandings(..., { publicOnly: true })` queries `WHERE m.tournament_id = ?` without excluding `DRAFT`, `POSTPONED`, or `CANCELLED` matches. Draft/cancelled rows can inflate `excludedMatchCount` and materialize unpublished team rows on the public standings table.
2. **Missing Deterministic `rank`, `winPct`, and `recentForm` Fields:**
   - `TournamentStandingsRow` did not expose server-derived `rank` (shared rank on unresolved ties), `winPct`, or `recentForm` (last 5 finished results `"W" | "L" | "T"`).
3. **Provisional / Tiebreak Disclosure Missing in UI (`ArenaTournamentStandingsPage.tsx`):**
   - The UI did not surface `rulesNotice` (`[NEEDS SOURCE]`), `summary` counts (`teamCount`, `finishedMatchCount`, `excludedMatchCount`), `winPct`, `recentForm` badges, or `TIE_UNRESOLVED` badges.
4. **No Unofficial Tiebreak Invention:**
   - Per `RM-17` source requirements, standings remain explicitly provisional (`isOfficial: false`) with `[NEEDS SOURCE]` notice and `TIE_UNRESOLVED` markers until official governing tiebreak documents are loaded.

## 3. Delivery Plan

- **RM-17-P1:** Extend `TournamentStandingsRow` with optional `rank`, `winPct`, and `recentForm`; harden `getTournamentStandings(..., { publicOnly: true })` to exclude `DRAFT`/`POSTPONED`/`CANCELLED` matches in SQL and application logic; compute deterministic `rank` (shared on unresolved ties), `winPct`, and chronological last-5 `recentForm`.
- **RM-17-P2:** Upgrade `ArenaTournamentStandingsPage.tsx` (preserving ArenaScore theme) to display summary KPIs, provisional `[NEEDS SOURCE]` notice banner, `Win%`, `Form` (W/L/T pills), `TIE_UNRESOLVED` status badges, and safe empty/unavailable states.
- **Verification:** Add `tests/api/rm17-public-standings.test.ts` and `tests/web/rm17-public-standings-ui.test.ts`, run `npm run build`, event-store guard, and full `npm test`.
