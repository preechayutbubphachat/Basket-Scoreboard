# ArenaScore (Nov–Dec 2026) Backend Recovery Inventory

- Recorded: `2026-12-14`
- Source backup (read-only): `web/scoreboard-staging.ob-gate.com/app-staging-r2` (`apps/api/dist`, `packages/*/dist`, `migrations/001..023.sql`)
- Target repository: `Basket-Scoreboard` (`main`)
- Live Staging safety: `scoreboard-staging.ob-gate.com` remains on `/app-staging-r2` (untouched) until full parity is achieved and verified on `/app-staging-git`.

---

## 1. Completed in Phase 1A (This Commit)
- Imported all 6 missing MariaDB migrations (`018`–`023`) from `app-staging-r2/migrations/`:
  - `018_create_rm08_registration_boundaries.sql`
  - `019_create_tournament_team_management.sql`
  - `020_limit_tournament_athlete_to_one_team.sql`
  - `021_user_identity_profile.sql`
  - `022_tournament_athlete_temporary.sql`
  - `023_allow_tournament_athletes_in_match_roster.sql`
- Fixed `apps/api/src/frontend/spaFallback.ts` to include `"/public/match-summary"` and `"/public/tournaments"` in `browserRoutePrefixes`.

---

## 2. 47 Backend Modules in `app-staging-r2/apps/api/dist/` Pending Port to `src/`

Grouped into 3 bounded, testable recovery slices:

### Slice 1B — Identity, Athletes, Team Profiles, RM-08 Registration & Media (12 modules)
- `auth/googleRoutes.js`, `auth/passwords.js`, `auth/personalStatsService.js`, `auth/userDashboard.js`
- `rosters/athleteService.js`, `rosters/teamProfileService.js`, `rosters/rm08RegistrationService.js`, `rosters/rm08RosterPolicy.js`, `rosters/rm08-task007-successor/registrationPolicy.js`
- `tournaments/tournamentTeamManagement.js`, `tournaments/teamAccounts.js`
- `routes/athleteRoutes.js`, `routes/rm08RegistrationRoutes.js`, `routes/tournamentTeamAthleteRoutes.js`, `routes/mediaRoutes.js`, `routes/matchLineupRoutes.js`, `entity/MatchLineupPlayer.js`, `lib/swrCache.js`

### Slice 1C — Local Manual / 3x3 Rules, Playoff Sync & Publication (25 modules)
- `tournaments/localManualTournament.js`, `tournaments/localManualRulesEngine.js`, `tournaments/localPublicationPolicy.js`, `tournaments/localPublicationService.js`, `tournaments/localRankingPolicy.js`, `tournaments/tournamentPlayoffSyncService.js`, `tournaments/migrateFiba3x3TournamentRules.js`, `tournaments/migrateFiba3x3TournamentRulesCli.js`
- `matchEventStore/appendLocalManualTimeout.js`, `appendLocalOfficiating.js`, `appendLocalTargetResultDecision.js`, `appendTimeoutOpportunityCommand.js`, `configureLocalTargetScore.js`, `localLinkedFoulCorrection.js`, `localManualScoreboardRecovery.js`, `localManualTimeout.js`, `localOfficiating.js`, `localOvertimeReview.js`, `localPostgameCorrection.js`, `scoreHistory.js`
- `rosters/localManualDisqualification.js`, `rosters/localManualRoster.js`, `rosters/localManualSubstitution.js`, `rosters/localMatchRules.js`, `smoke/localManualMatch.js`

### Slice 1D — Finance & Permission Requests (3 modules)
- `finance/financeService.js`, `routes/financeRoutes.js`, `auth/permissionRequestService.js`

### Legacy / Duplicate Migration Helper (Skip — superseded by `019_create_tournament_team_management.sql`)
- `migrations/20231110_create_tournament_team_athletes.js`

---

## 3. Phase 2 — Frontend ArenaScore UI Port
- Port ArenaScore Home (`/`), dark/arena theme tokens (`index-CTlhGUcN.css` reference), and team/athlete/dashboard routes into `apps/web/src`, preserving all RM-09/RM-10/RM-11 features.
