# RM-12-D1 — Historical Replay Dashboard Discovery & Contract/Visual Gap Audit

- **Milestone:** `RM-12` (Historical Replay Dashboard)
- **Status:** `DISCOVERY COMPLETE`
- **Date:** 2026-12-14
- **Architecture Constraints:**
  - Read-only reconstruction strictly from append-only `match_events` — **zero writes / zero mutation paths** from replay.
  - Scoped RBAC via `auth.requireAuth` + `auth.requireProtectedRosterAccess(matchId)` (admin or assigned referee/scorer only; public replay remains disabled unless separately published).
  - Original events are preserved verbatim; compensating corrections link back to `correctedEventSeq`.

## 1. Existing Implementation Baseline
- **Backend:**
  - `GET /api/v1/matches/:matchId/replay` in `apps/api/src/routes/matchRoutes.ts` -> `getMatchReplay` in `apps/api/src/matchEventStore/replayService.ts`.
  - Supports `group` (`all|score|foul|timeout|clock|lifecycle|correction`), `afterSeq`, `beforeSeq`, `limit`.
  - Preserves original events and attaches `correctionDetails` + voided coach-technical consequence labels.
  - Deterministic projector `rebuildTimeoutOpportunityProjection` already exists in `replayService.ts`.
- **Frontend:**
  - `MatchReplayPage` in `apps/web/src/App.tsx` + pure helpers in `apps/web/src/lib/replayControl.ts`.
  - Local read-only cursor (`step backward`, `step forward`, `play/pause`, `jump to sequence`) with zero mutation calls verified by `tests/web/rm12-replay-usability.test.tsx`.

## 2. Identified Gaps (RM-12 Closure Scope)
1. **RM-12-P1 — Backend State-at-Sequence & Stream Telemetry:**
   - Add deterministic read-only endpoint `GET /api/v1/matches/:matchId/replay/state-at/:seq` (`getMatchStateAtSequence`) that reconstructs authoritative scoreboard state (`status`, `periodNumber`, `periodType`, `homeScore`, `awayScore`, `gameClockMs`, `shotClockMs`, `homeTeamFouls`, `awayTeamFouls`, `eventAtSeq`, `correctionLinks`) at any valid `seq` (`0..currentSeq`) without mutating any DB row.
   - Enrich `MatchReplayResponse` with non-breaking optional `totalEventCount` and `correctionChainCount` so UI and operators know total stream size vs returned page.
2. **RM-12-P2 — Frontend Replay Usability (Period Bookmarks, Correction Jump Links, Read-Only CSV Export):**
   - Add pure helpers in `apps/web/src/lib/replayControl.ts`:
     - `extractReplayPeriodBookmarks(items)` — one-click period jump buttons (`Q1`, `Q2`, ..., `OT`).
     - `extractReplayCorrectionLinks(items)` — clickable **"Jump to #seq"** on correction rows to inspect the original target event immediately.
     - `buildReplayCsv(replay)` — RFC 4180 CSV export of the current read-only replay timeline.
   - Wire these read-only controls into `MatchReplayPage` while preserving 100% of existing RM-12 read-only invariants and test markers.
