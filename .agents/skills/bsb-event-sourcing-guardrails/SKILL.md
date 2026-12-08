---
name: bsb-event-sourcing-guardrails
description: >-
  Apply and review Basket-Scoreboard P0 architectural, event-sourcing,
  command-envelope, deadline-clock, RBAC/assignment, fail-closed UI, and
  public-boundary guardrails when designing, implementing, or reviewing
  backend, database, domain, or frontend code.
---

# Basket Scoreboard — Event Sourcing, RBAC & P0 Review Guardrails

Use this skill when designing, modifying, or reviewing any feature touching `apps/api`, `apps/web`, `packages/domain`, `packages/event-model`, `packages/api-contracts`, or `migrations/`. Canonical references: `docs/agent/CODE_REVIEW_CHECKLIST.md`, `docs/architecture/EVENT_MODEL.md`, `docs/security/USER_ROLES_AND_PERMISSIONS.md`.

## 1. P0 Blockers (Must Never Merge)

Reject or fix immediately if a change:
- Updates, deletes, or truncates `match_events`, or stores mutable `scoreboard_state` as source of truth.
- Changes live match state without appending a sequenced event in a MariaDB InnoDB transaction.
- Applies undo/correction without a compensating event, canonical `reason`, target event reference, and `audit_logs` record.
- Accepts a live command without `expectedSeq`, `commandId` deduplication, or server-side RBAC + assignment checks.
- Trusts client-supplied role, permission, score, foul, timeout, possession, or clock state.
- Uses a backend `setInterval()` as an authoritative clock instead of deadline-based calculation.
- Exposes private fields (player IDs, audit/correction reasons, actor/device metadata, session/token/password data, unpublished matches) on public routes, DOM, sockets, or logs.
- Breaks deterministic projection rebuild or historical replay from `match_events`.

## 2. 12-Step Live Command Processing Pipeline

Every live match command (`MatchCommand`: `commandId`, `matchId`, `expectedSeq`, `correlationId`, `clientTimestamp`, `payload`) must follow:

1. Authenticate user from server-side MariaDB session (`basket_session` HttpOnly cookie + `x-csrf-token` on writes).
2. Authorize role permission (`roles`/`permissions`) **and** active `match_officials` assignment for `SCORER`/`REFEREE`. Assignment is a scope check, never a permission grant; `VIEWER` stays read-only even if assigned.
3. Validate payload with Zod (`packages/api-contracts`).
4. Check `command_deduplication(match_id, command_id)` for idempotency (`DUPLICATE_COMMAND`).
5. Open InnoDB transaction and lock stream (`SELECT ... FOR UPDATE` on `match_streams`).
6. Verify `expectedSeq` against `match_streams.last_seq_no` (reject stale with `INVALID_EXPECTED_SEQ` + `currentSeq`).
7. Run server-side rules engine against the match's `RuleProfile` (default `FIBA_2024`; reject unsupported rules with `RULE_VIOLATION` or `[NEEDS SOURCE]`).
8. Create immutable past-tense event (e.g., `SCORE_ADDED`, `PLAYER_FOUL_ADDED`, `TIMEOUT_GRANTED`, `SCORE_CORRECTED`) with full metadata (`eventId`, `matchId`, `seqNo`, `actorUserId`, `actorRole`, `deviceId`, `occurredAt`, `recordedAt`, `correlationId`, `causationId`, `ruleProfileId`, `reason`).
9. Append to `match_events` (`UNIQUE(match_id, seq_no)`) and increment `match_streams.last_seq_no`.
10. Update derived projection/snapshot in the same transaction.
11. Insert `audit_logs` entry when required (corrections, assignments, privileged actions).
12. Commit transaction, then emit optional Socket.IO notification (`match:{matchId}:public|operator|admin`).

## 3. Clock, Replay & Correction Rules

- **Clocks:** Store remaining time + server start timestamp/deadline in events; compute stopped remaining time server-side; never emit per-tick events.
- **Corrections:** Preserve original event; append compensating event (`*_CORRECTED`); clamp projections nonnegative; keep correction capability (`correctionRequest`) independent from live scoring/foul operation.
- **Replay:** Build timeline directly from `match_events` including compensating corrections; never rely solely on current projection.

## 4. Fail-Closed Operator UI & Public Boundary

- **Operator routes:** Gate command surfaces with `EffectiveMatchAccess` (e.g., `matchRead && foulOperate`). Loading, error, malformed, denied, or match-mismatch states must render zero command controls.
- **Rapid intent safety:** Keep at most one active write request per command lease, pass caller-owned `AbortSignal` with bounded timeout (e.g. 15s) entering `NETWORK_AMBIGUOUS` on timeout/failure, pause without auto-replay on `SYNC_REQUIRED`/drift/reconnect, and allow explicit retry only with the exact first-attempt `commandId`/`correlationId` envelope.
- **Public screens:** Read-only, polling-first (`lastEventSeq` / `afterSeq`), 16:9 high-contrast, resilient to stale/offline state, and strictly sanitized.

## 5. Standard Error Codes

Use structured codes from `docs/agent/CODE_REVIEW_CHECKLIST.md`:
`MATCH_NOT_FOUND`, `UNAUTHORIZED_COMMAND`, `INVALID_EXPECTED_SEQ`, `RULE_VIOLATION`, `PLAYER_FOULED_OUT`, `TIMEOUT_QUOTA_EXCEEDED`, `MATCH_ALREADY_FINISHED`, `DUPLICATE_COMMAND`, `CORRECTION_REASON_REQUIRED`, `VALIDATION_FAILED`, `FULL_STATE_SYNC_REQUIRED`.
