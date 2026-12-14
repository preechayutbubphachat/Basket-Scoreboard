# RM-14-D1 — Rule Profile Dashboard Discovery & Gap Audit

- **Milestone:** `RM-14` (Rule Profile Dashboard)
- **Status:** `DISCOVERY COMPLETE`
- **Date:** 2026-12-14
- **Intended Roles:** `ADMIN` and `SUPER_ADMIN` only (CSRF + mandatory `reason` + `audit_logs` on writes).
- **Source Governance Invariant:** Never infer undocumented governing-body rules; every profile declares explicit `sourceStatus` (`SOURCE_VERIFIED`, `LOCAL_TRIAL_ONLY`, or `NEEDS_SOURCE`) and explicit `needsSourceNotices` for unverified matrices (e.g., official tiebreak/penalty matrices).

## 1. Existing Baseline
- `matches.rule_profile_id` (`DEFAULT 'FIBA_2024'`) and `match_streams.rule_profile_id` exist in migrations `003` and `004`.
- `localManualRulesSchema` and `fiba3x3LocalDefaults` exist in `packages/api-contracts/src/localManualRules.ts`.
- No dedicated `/api/v1/admin/rule-profiles` route or `/admin/rule-profiles` dashboard existed yet.

## 2. RM-14 Closure Scope
1. **RM-14-P1 — Versioned Rule Profile Registry & Guarded API:**
   - `apps/api/src/rules/ruleProfileService.ts` + `apps/api/src/routes/ruleProfileRoutes.ts` mounted in `app.ts`.
   - `GET /api/v1/admin/rule-profiles` — returns canonical + custom versioned rule profiles enriched with live `inUseMatchCount` from `matches` and `immutable` lock flag.
   - `POST /api/v1/admin/rule-profiles` — creates a new versioned profile (`profileKey`, `version`, `displayName`, `sourceStatus`, `sourceReference`, `periodCount`, `periodSeconds`, `shotClockSeconds`, `personalFoulLimit`, `reason`) with `ADMIN`/`SUPER_ADMIN` + CSRF + duplicate/immutability conflict protection (`409`) + `audit_logs` entry.
2. **RM-14-P2 — Admin Rule Profiles Dashboard UI (`/admin/rule-profiles`):**
   - `AdminRuleProfilesPage.tsx` showing KPI summary, source verification badges, explicit `NEEDS_SOURCE` warnings, immutability locks, and guarded version creation form.
