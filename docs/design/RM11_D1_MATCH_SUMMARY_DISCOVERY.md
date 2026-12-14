# RM-11-D1 — Match Summary Dashboard Discovery & Gap Audit

- Milestone: `RM-11 — Match Summary Dashboard`
- Slice: `RM-11-D1` (Discovery only — no application source, migration, or test code changed)
- Recorded: `2026-12-14`
- Baseline commit: `cfdc11c` (`main`, post-RM-10 closure and Plesk Git staging verification)
- Governing references: `docs/ROADMAP_MASTER.md`, `docs/ui/UI_DASHBOARDS.md` (§16), `docs/agent/CODE_REVIEW_CHECKLIST.md`

---

## 1. Existing Implementation Inventory (Verified on `main`)

### Backend
- `GET /api/v1/matches/:matchId/summary` (`apps/api/src/matchEventStore/summaryService.ts` + `apps/api/src/routes/matchRoutes.ts`) — protected endpoint deriving team scores, fouls, timeouts, per-player points/personal fouls, unattributed points, and event counts from `match_events`, authoritative roster baseline, and scoreboard projection.
- `apps/api/src/displayScreens/publicFinalSummaryProjection.ts` — sanitized positive-allowlist final summary projection for `FINAL_SUMMARY` display-screen scenes.

### Frontend
- `MatchSummaryPage` (`apps/web/src/App.tsx`) mounted at `/admin/matches/:matchId/summary` and `/operator/matches/:matchId/summary`, linking to Replay and Audit Log.
- `PublicFinalSummaryDisplayScene.tsx` — display-screen scene renderer for finalized matches.

---

## 2. Gap Analysis

| Gap ID | Area | Current State | Required for RM-11 |
|---|---|---|---|
| **G-RM11-01** | **Period-by-Period Breakdown** | `summaryService.ts` returns cumulative totals only; no per-period (`Q1`–`Q4`, `OT*`) score or foul breakdown. | Derive deterministic `periodBreakdown` (per-period HOME/AWAY points and fouls, reflecting compensating `SCORE_CORRECTED` / foul correction events) directly from `match_events` + outcome label (`HOME_WIN`/`AWAY_WIN`/`TIE`/`IN_PROGRESS`). |
| **G-RM11-02** | **Public Match Summary API & Route** | No `GET /api/v1/public/matches/:matchId/summary` endpoint and no `/public/match-summary/:matchId` web route (only display-screen `FINAL_SUMMARY` exists). | Add sanitized `GET /api/v1/public/matches/:matchId/summary` returning **positive allowlist only** for `FINAL`/`FINISHED` matches (team names, final score, period breakdown, outcome, venue/scheduledAt — strictly excluding `playerId`, `currentSeq`, `correctionEvents`/reasons, `actor`/`device`, and unpublished/in-progress matches). Add `/public/match-summary/:matchId` with graceful unavailable state. |
| **G-RM11-03** | **Summary Export & UX Closure** | No CSV/print export on protected `MatchSummaryPage`; no period breakdown table rendered. | Render Period-by-Period table + outcome badge + guarded CSV export on protected `MatchSummaryPage` (Admin/Operator only). |

---

## 3. Security & Privacy Boundary (Non-Negotiable)

- Public summary (`GET /api/v1/public/matches/:matchId/summary` and `/public/match-summary/:matchId`) must **never** expose: `playerId`, `audit_logs`, `correctionEvents`, correction reasons, `currentSeq`, `actorUserId`, `deviceId`, official personal identities, or non-final matches.
- Post-final corrections remain append-only via existing correction/audit workflows; historical `match_events` are never mutated or deleted.

---

## 4. Recommended Bounded Implementation Plan (Zero DB Migration)

### `RM-11-P1` — Period Breakdown Derivation & Public Sanitized Summary Endpoint
- `API_CHANGE_REQUIRED=true` (extend `MatchSummaryResponse` with optional `periodBreakdown` + `outcome`; add `GET /api/v1/public/matches/:matchId/summary`)
- `DB_SCHEMA_CHANGE_REQUIRED=false`
- `EVENT_MODEL_CHANGE_REQUIRED=false`
- `SOCKET_CHANGE_REQUIRED=false`

### `RM-11-P2` — Protected Period Breakdown + Export & Public `/public/match-summary/:matchId` Page
- Update `MatchSummaryPage` with Period Breakdown table, outcome badge, and CSV export.
- Add `PublicMatchSummaryPage` at `/public/match-summary/:matchId` + link from Public Schedule for finalized matches.
- Add focused API (replay/correction consistency + public privacy allowlist) and Web tests.
