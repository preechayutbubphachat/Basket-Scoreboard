---
name: bsb-roadmap-governance
description: >-
  Enforce Basketball Scoreboard linear roadmap governance, mandatory document
  pre-flight, FIBA rule-source discipline ([OFFICIAL RULE]/[NEEDS SOURCE]),
  pre-commit verification gates, and the 16-item task completion report before
  planning, coding, committing, or pushing in this repository.
---

# Basket Scoreboard — Roadmap & Governance Protocol

Use this skill at the start of every task in `Basket-Scoreboard` and again before committing, merging, or pushing changes.

## 1. Mandatory Fresh-Session Startup Order

Before editing any file, read in order:

1. `AGENTS.md`
2. `docs/ROADMAP_MASTER.md`
3. `README.md`
4. `docs/product/PROJECT_BRIEF.md`
5. `docs/ui/UI_DASHBOARDS.md`
6. `docs/architecture/EVENT_MODEL.md`
7. `docs/security/USER_ROLES_AND_PERMISSIONS.md`
8. `docs/api/API_CONTRACTS.md`

Then read milestone-specific docs under `docs/rules/`, `docs/database/`, `docs/quality/`, and `docs/deployment/`.

## 2. Linear Milestone & Scope Discipline

- Verify `git branch`, `main`, `origin/main`, and clean working tree before making edits.
- Work **only** on the milestone marked `CURRENT` in `docs/ROADMAP_MASTER.md` and the slice marked `NEXT` or explicitly approved.
- Never skip or parallelize top-level milestones (`RM-00` through `RM-18`).
- Respect status boundaries:
  - Visual completion ≠ production completion.
  - Fixture completion ≠ backend integration.
  - Merged commit ≠ production deployment (requires owner/deployment evidence).
- Stop after the approved slice and report the next safe step. Do not auto-advance to unauthorized slices.

## 3. Source Hierarchy & Official Rule Discipline

When sources conflict, follow this priority:
1. Project owner explicit decision
2. Loaded official governing rules (`docs/rules/FIBA_2024_SOURCE_MANIFEST.md`, `docs/rules/RULES_PROFILE_FIBA.md`, `docs/rules/FOUL_PENALTY_MATRIX.md`, `docs/rules/FIBA_2024_TIMEOUT_SOURCE_MAPPING.md`)
3. Approved specs under `docs/`
4. Existing codebase behavior with passing tests
5. `docs/agent/AI_AGENT_RULES.md`
6. General model knowledge (never overrides 1–5)

Label important design/rule statements explicitly:
- `[OFFICIAL RULE]` — verified from a loaded governing document.
- `[SYSTEM RECOMMENDATION]` — architecture, UX, DB, API, security, or QA guidance.
- `[ASSUMPTION]` — unconfirmed project decision.
- `[NEEDS SOURCE] Missing governing document: <rule area>` — mandatory whenever an official FIBA, NBA, NCAA, or tournament eligibility rule is missing. **Never invent official basketball or tournament rules.**

## 4. Mandatory Pre-Commit & Pre-Push Verification

Per `docs/agent/AI_GIT_WORKFLOW_POLICY.md`, run before every commit, merge, or push to `origin/main`:

```bash
npm test
npm run build
```

When MariaDB environment variables (`DATABASE_HOST`, `DATABASE_PORT`, `DATABASE_NAME`, `DATABASE_USER`, `DATABASE_PASSWORD`) are configured, also run:

```bash
npm run test:db
npm run db:check
npm run migrate:status
```

### Mandatory Event-Store Guard Search

Run before merge or push to `main`:

```bash
rg "scoreboard_state|UPDATE match_events|DELETE FROM match_events|DROP TABLE match_events" apps packages migrations tests
```

If any unsafe match appears, stop and report it immediately.

## 5. Forbidden Actions

- Pushing broken code or skipping `npm run build` / `npm test`.
- Committing `.env`, secrets, credentials, production DB details, screenshots, or generated artifacts (`dist`, `build`, `coverage`, `node_modules`).
- Running `npm audit fix --force` without approval.
- Updating, deleting, or truncating `match_events`, or introducing mutable `scoreboard_state`.
- Implementing Socket.IO changes unless explicitly assigned.

## 6. Required 16-Item Task Completion Report

After completing any implementation or governance task, report:
1. Task branch
2. Task commit hash
3. Merge commit hash on `main` (if merged)
4. Current `origin/main` commit hash
5. Files created
6. Files changed
7. Commands run
8. `npm test` result
9. `npm run build` result
10. `npm run test:db` result (if DB env exists)
11. `npm run db:check` result (if DB env exists)
12. `npm run migrate:status` result (if DB env exists)
13. Guard search result
14. Confirmation that `.env` and generated artifacts are not tracked
15. Known limitations
16. Next recommended safe step
