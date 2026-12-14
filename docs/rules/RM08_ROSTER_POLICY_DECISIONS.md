# RM-08 Roster, Lineup, Captain & Eligibility Policy Decisions

- Status: **APPROVED (Product Owner Decision)**
- Recorded: `2026-12-14`
- Applies to: `RM-08 — Lineup / Roster Dashboard` (FIBA 2024 default profile)
- Authority Level: Priority 1 — Project Owner explicit decision (per `docs/agent/AI_AGENT_RULES.md` §6)

---

## 1. Binding Product Owner Decisions

| ID | Policy Area | Approved Decision | Runtime & Audit Contract |
|---|---|---|---|
| **PD-RM08-01** | **Roster Lock Timing** | **No automatic pre-match lock.** Roster and lineup updates remain permitted until the match reaches an immutable terminal state (`FINAL` or `CANCELLED`). | `rosterBaselineService.ts` rejects imports on `FINAL`/`CANCELLED` matches; all pre-final updates append versioned events (`MATCH_ROSTER_BASELINE_IMPORTED`) and write `audit_logs`. |
| **PD-RM08-02** | **Captain Requirement** | **Optional metadata.** Recording a team captain is supported (`isCaptain`) but does **not** block roster confirmation or match start readiness. | `buildRosterBaselineProjection` enforces `FIBA_2024` 5-starter readiness without blocking on unset captain; inactive players cannot be marked starter or captain. |
| **PD-RM08-03** | **Tournament Eligibility** | **FIBA / Local Basic.** Any `ACTIVE` player registered on the match side's roster by an authorized Admin is treated as eligible for local/FIBA basic operation. External registration/document verification is out of scope. | Source-neutral `eligibilityState` remains honest (`NOT_EVALUATED` for external federation verification) and never fabricates external registration claims; invalid team relationships or duplicate player identities remain hard-blocked (`INVALID_ROSTER_RELATIONSHIP`). |
| **PD-RM08-04** | **In-Match / Post-Confirmation Correction Authority** | **Admin and assigned Scorer** (`match_officials` active assignment) may perform roster/lineup corrections before match finalization, with mandatory `reason` and `audit_logs`. | Protected roster routes enforce deny-by-default RBAC + active `match_officials` scope (`canAccessProtectedRosterState`); `VIEWER`, `TIMER`, `SHOT_CLOCK_OPERATOR`, and unassigned/revoked officials are denied. |

---

## 2. Public Privacy Boundary (Preserved)

- Public views receive only positive-allowlist fields (`displayName`, `jerseyNumber`, `team`, `captain`) via `rosterBaselinePublicSerializer.ts`.
- Private/internal fields (`playerId` audit trails, actor/device metadata, confirmation/eligibility internals, unpublished draft rows) are never exposed on public endpoints or DOM.

## 3. Deferred / Future Profile Scope

- Federation-specific external registration checks, suspension registries, and hard pre-tipoff lock/unlock workflows remain deferred and may be added later under a dedicated competition `RuleProfile` without altering `FIBA_2024` local-basic behavior.
