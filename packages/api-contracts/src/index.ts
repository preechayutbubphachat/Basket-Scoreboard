import { z } from "zod";
export {
  localOfficiatingActionSchema,
  localOfficiatingStateSchema,
  type LocalOfficiatingAction,
  type LocalOfficiatingState
} from "./localOfficiating.js";
export {
  localManualRulesSchema,
  fiba3x3LocalDefaults,
  localPersonalFoulLimitReached,
  type LocalManualRules
} from "./localManualRules.js";

export const healthResponseSchema = z.object({
  status: z.literal("ok"),
  service: z.literal("basket-scoreboard-api")
});

export type HealthResponse = z.infer<typeof healthResponseSchema>;

export const reasonCodes = {
  VALIDATION_ERROR: "VALIDATION_ERROR",
  UNAUTHORIZED: "UNAUTHORIZED",
  UNAUTHENTICATED: "UNAUTHENTICATED",
  FORBIDDEN: "FORBIDDEN",
  INVALID_CREDENTIALS: "INVALID_CREDENTIALS",
  USER_INACTIVE: "USER_INACTIVE",
  SESSION_EXPIRED: "SESSION_EXPIRED",
  SESSION_REVOKED: "SESSION_REVOKED",
  CSRF_REQUIRED: "CSRF_REQUIRED",
  CSRF_INVALID: "CSRF_INVALID",
  MATCH_NOT_ASSIGNED: "MATCH_NOT_ASSIGNED",
  USER_REQUIRED: "USER_REQUIRED",
  USER_NOT_FOUND: "USER_NOT_FOUND",
  ROLE_REQUIRED: "ROLE_REQUIRED",
  INVALID_OFFICIAL_ROLE: "INVALID_OFFICIAL_ROLE",
  ASSIGNMENT_NOT_FOUND: "ASSIGNMENT_NOT_FOUND",
  ASSIGNMENT_INACTIVE: "ASSIGNMENT_INACTIVE",
  DUPLICATE_ASSIGNMENT: "DUPLICATE_ASSIGNMENT",
  REASON_REQUIRED: "REASON_REQUIRED",
  INSUFFICIENT_PERMISSION: "INSUFFICIENT_PERMISSION",
  DEV_AUTH_DISABLED: "DEV_AUTH_DISABLED",
  MATCH_NOT_FOUND: "MATCH_NOT_FOUND",
  INVALID_EXPECTED_SEQ: "INVALID_EXPECTED_SEQ",
  DUPLICATE_COMMAND: "DUPLICATE_COMMAND",
  COMMAND_ID_COLLISION: "COMMAND_ID_COLLISION",
  POLICY_NOT_CONFIGURED: "POLICY_NOT_CONFIGURED",
  DB_CONSTRAINT_ERROR: "DB_CONSTRAINT_ERROR",
  DUPLICATE_DIVISION_PLAYER: "DUPLICATE_DIVISION_PLAYER",
  TEAM_OFFICIAL_LIMIT_REACHED: "TEAM_OFFICIAL_LIMIT_REACHED",
  DIVISION_REGISTRATION_REQUIRED: "DIVISION_REGISTRATION_REQUIRED",
  INTERNAL_ERROR: "INTERNAL_ERROR"
} as const;

export type ReasonCode = (typeof reasonCodes)[keyof typeof reasonCodes];

export type ApiErrorResponse = {
  error: {
    reasonCode: ReasonCode;
    message: string;
    details?: unknown;
  };
};

export type RoleCode =
  | "SUPER_ADMIN"
  | "ADMIN"
  | "REFEREE"
  | "COACH"
  | "ATHLETE"
  | "SCORER"
  | "VIEWER";

export const restrictedModuleCodes = [
  "finance.manage",
  "donation.manage",
  "match.override",
  "staff.manage"
] as const;

export type RestrictedModuleCode = (typeof restrictedModuleCodes)[number];

export const permissionRequestStatuses = [
  "PENDING",
  "APPROVED",
  "REJECTED",
  "EXPIRED"
] as const;

export type PermissionRequestStatus = (typeof permissionRequestStatuses)[number];

export const createPermissionRequestSchema = z.object({
  moduleCode: z.enum(restrictedModuleCodes),
  reason: z.string().trim().min(1, "Reason is required").max(1000),
  durationHours: z.number().int().min(1).max(720).optional().default(24)
});

export type CreatePermissionRequestInput = z.infer<typeof createPermissionRequestSchema>;

export const reviewPermissionRequestSchema = z.object({
  status: z.enum(["APPROVED", "REJECTED"]),
  durationHours: z.number().int().min(1).max(8760).optional(),
  note: z.string().trim().max(1000).optional()
});

export type ReviewPermissionRequestInput = z.infer<typeof reviewPermissionRequestSchema>;

export type PermissionRequest = {
  requestId: string;
  requesterUserId: string;
  requesterName?: string | null;
  requesterEmail?: string | null;
  moduleCode: RestrictedModuleCode;
  reason: string;
  durationHours: number;
  status: PermissionRequestStatus;
  createdAt: string;
  reviewedByUserId?: string | null;
  reviewedByName?: string | null;
  reviewedAt?: string | null;
  reviewNote?: string | null;
  grantedAt?: string | null;
  expiresAt?: string | null;
};

export type MatchOfficialRoleCode =
  | "REFEREE"
  | "SCORER"
  | "ASSISTANT_SCORER"
  | "TIMER"
  | "SHOT_CLOCK_OPERATOR"
  | "MATCH_OPERATOR";

export type MatchAssignment = {
  id: string;
  matchId: string;
  userId: string;
  displayName?: string | null;
  roleCode: MatchOfficialRoleCode;
  assignmentStatus: "ACTIVE" | "REVOKED" | string;
  assignedAt: string;
  revokedAt: string | null;
};

export type OfficialCandidate = {
  userId: string;
  displayName: string | null;
  roles: RoleCode[];
};

export type OperatorMatchSummary = {
  matchId: string;
  matchCode: string | null;
  tournamentId?: string | null;
  tournamentName?: string | null;
  homeTeamId: string | null;
  homeTeamName: string | null;
  awayTeamId: string | null;
  awayTeamName: string | null;
  status: string;
  scheduledAt: string | null;
  venueName: string | null;
  venueLabel?: string | null;
  courtLabel?: string | null;
  assignedRoleCodes: MatchOfficialRoleCode[];
  currentSeq: number;
  homeScore: number | null;
  awayScore: number | null;
  readiness?: MatchReadiness;
};

export const playerPositionSchema = z.enum(["GUARD", "FORWARD", "CENTER", "UNKNOWN"]);
export const rosterStatusSchema = z.enum(["ACTIVE", "BENCH", "INACTIVE"]);

export const createPlayerSchema = z.object({
  playerId: z.string().uuid().optional(),
  divisionId: z.string().uuid().optional(),
  divisionCode: z.string().trim().min(1).max(80).optional(),
  displayName: z.string().trim().min(1).max(200),
  jerseyNumber: z.string().trim().min(1).max(12).nullable().optional(),
  position: playerPositionSchema.default("UNKNOWN"),
  active: z.boolean().default(true)
});

export const registerTeamOfficialSchema = z.object({
  divisionCode: z.string().trim().min(1).max(80),
  officialId: z.string().uuid(),
  displayName: z.string().trim().min(1).max(200),
  roleCode: z.string().trim().min(1).max(40).nullable().optional()
});

export const updatePlayerSchema = z.object({
  displayName: z.string().trim().min(1).max(200).optional(),
  jerseyNumber: z.string().trim().min(1).max(12).nullable().optional(),
  position: playerPositionSchema.optional(),
  active: z.boolean().optional()
});

export const assignRosterPlayerSchema = z.object({
  playerId: z.string().uuid()
});

export const updateRosterPlayerSchema = z.object({
  status: rosterStatusSchema,
  isStarter: z.boolean(),
  isCaptain: z.boolean()
});

export const lineupActionSchema = z.object({
  expectedSeq: z.number().int().min(0).nullable().optional(),
  commandId: z.string().uuid().nullable().optional(),
  reason: z.string().trim().max(500).nullable().optional()
});

export type PlayerPosition = z.infer<typeof playerPositionSchema>;
export type RosterStatus = z.infer<typeof rosterStatusSchema>;
export type CreatePlayerRequest = z.infer<typeof createPlayerSchema>;
export type RegisterTeamOfficialRequest = z.infer<typeof registerTeamOfficialSchema>;
export type UpdatePlayerRequest = z.infer<typeof updatePlayerSchema>;
export type AssignRosterPlayerRequest = z.infer<typeof assignRosterPlayerSchema>;
export type UpdateRosterPlayerRequest = z.infer<typeof updateRosterPlayerSchema>;
export type LineupActionRequest = z.infer<typeof lineupActionSchema>;

export type PlayerRecord = {
  playerId: string;
  teamId: string;
  displayName: string;
  jerseyNumber: string | null;
  position: PlayerPosition;
  active: boolean;
  createdAt?: string;
  updatedAt?: string | null;
};

export type MatchRosterPlayer = {
  rosterPlayerId: string;
  matchId: string;
  teamSide: "HOME" | "AWAY";
  teamId: string;
  playerId: string;
  displayNameSnapshot: string;
  jerseyNumberSnapshot: string | null;
  position: PlayerPosition;
  status: RosterStatus;
  isStarter: boolean;
  isCaptain: boolean;
};

export type RosterReadiness = {
  playerCount: number;
  starterCount: number;
  captainSet: boolean;
  confirmed: boolean;
  ready: boolean;
};

export const RM08_SOURCE_AUTHORITY_BOUNDARY = {
  sourceAuthorityEvidence: "INSUFFICIENT",
  sourceAcceptance: "NOT_ACCEPTED / UNVERIFIED",
  officialRuleClaimsAllowed: false,
  eligibilityAndRegistrationSemantics: "UNRESOLVED / NOT_EVALUATED"
} as const;

export type RosterSourceAuthorityBoundary = typeof RM08_SOURCE_AUTHORITY_BOUNDARY;

/**
 * Compatibility-only payload from the pre-existing RM08 policy endpoint.
 * Its shape is deliberately opaque: consumers must not interpret it as an
 * accepted governing source while the source-authority boundary is unresolved.
 */
export type Rm08RosterPolicyView = unknown;

export type PublicRosterPlayer = {
  displayName: string;
  jerseyNumber: string | null;
  team: "HOME" | "AWAY";
  captain: boolean;
};

export type MatchRostersResponse = {
  matchId: string;
  rosters: {
    HOME: MatchRosterPlayer[];
    AWAY: MatchRosterPlayer[];
  };
  readiness?: {
    home: RosterReadiness;
    away: RosterReadiness;
  };
  sourceAuthority?: RosterSourceAuthorityBoundary;
  policy?: Rm08RosterPolicyView;
};

export type LineupTeamResponse = {
  teamId: string | null;
  teamName: string | null;
  players: MatchRosterPlayer[];
  readiness: RosterReadiness;
};

export type MatchLineupResponse = {
  matchId: string;
  home: LineupTeamResponse;
  away: LineupTeamResponse;
};

export type MatchSummaryPlayer = {
  playerId: string;
  jerseyNumber: string | null;
  displayName: string;
  teamSide: "HOME" | "AWAY";
  isStarter: boolean;
  isCaptain: boolean;
  status: RosterStatus | string;
  points: number;
  personalFouls: number;
};

export type MatchSummaryTeam = {
  teamId: string | null;
  teamName: string;
  score: number;
  teamFouls: number;
  timeoutsUsed: number;
  timeoutsRemaining: number;
  unattributedPoints: number;
  players: MatchSummaryPlayer[];
};

export type MatchSummaryOutcome = "HOME_WIN" | "AWAY_WIN" | "TIE" | "IN_PROGRESS";

export type MatchSummaryPeriodBreakdown = {
  periodNumber: number;
  periodType: "REGULATION" | "OVERTIME";
  label: string;
  homePoints: number;
  awayPoints: number;
  homeFouls: number;
  awayFouls: number;
};

export type MatchSummaryResponse = {
  matchId: string;
  status: string;
  outcome?: MatchSummaryOutcome;
  periodNumber: number;
  periodType: string;
  currentSeq: number;
  home: MatchSummaryTeam;
  away: MatchSummaryTeam;
  periodBreakdown?: MatchSummaryPeriodBreakdown[];
  events: {
    total: number;
    scoreEvents: number;
    foulEvents: number;
    timeoutEvents: number;
    lifecycleEvents: number;
    correctionEvents: number;
  };
  generatedAt: string;
};

export type PublicMatchSummaryResponse = {
  matchId: string;
  status: "FINAL" | "FINISHED";
  outcome: "HOME_WIN" | "AWAY_WIN" | "TIE";
  periodNumber: number;
  periodType: string;
  home: {
    teamName: string;
    score: number;
  };
  away: {
    teamName: string;
    score: number;
  };
  periodBreakdown: MatchSummaryPeriodBreakdown[];
  generatedAt: string;
};

export const replayGroupFilterSchema = z.enum([
  "all",
  "score",
  "foul",
  "timeout",
  "clock",
  "lifecycle",
  "correction"
]);

export const replayQuerySchema = z.object({
  group: replayGroupFilterSchema.default("all"),
  limit: z.coerce.number().int().min(1).default(300).transform((value) => Math.min(value, 500)),
  afterSeq: z.coerce.number().int().min(0).optional(),
  beforeSeq: z.coerce.number().int().min(0).optional()
});

export type ReplayGroupFilter = z.infer<typeof replayGroupFilterSchema>;
export type ReplayEventGroup =
  | "SCORE"
  | "FOUL"
  | "TIMEOUT"
  | "CLOCK"
  | "LIFECYCLE"
  | "CORRECTION"
  | "OTHER";

export type CorrectionDetail = {
  correctedEventSeq: number | null;
  correctedEventType: string | null;
  correctionKind: string | null;
  reason: string | null;
  oldValue: Record<string, unknown> | null;
  newValue: Record<string, unknown> | null;
  delta: Record<string, unknown> | null;
};

export type ReplayItem = {
  matchId: string;
  seq: number;
  eventType: string;
  eventGroup: ReplayEventGroup;
  periodNumber: number | null;
  periodType: string | null;
  teamSide: "HOME" | "AWAY" | null;
  title: string;
  description: string;
  scoreAfter: {
    home: number;
    away: number;
  } | null;
  player: {
    playerId: string | null;
    displayName: string;
    jerseyNumber: string | null;
  } | null;
  actor: {
    userId: string | null;
    displayName: string | null;
    role: string | null;
  } | null;
  correctionDetails?: CorrectionDetail | null;
  createdAt: string;
};

export type MatchReplayResponse = {
  matchId: string;
  status: string;
  currentSeq: number;
  homeTeamName: string;
  awayTeamName: string;
  group: ReplayGroupFilter;
  limit: number;
  totalEventCount?: number;
  correctionChainCount?: number;
  items: ReplayItem[];
  generatedAt: string;
};

export type MatchReplayStateAtResponse = {
  matchId: string;
  requestedSeq: number;
  effectiveSeq: number;
  currentSeq: number;
  status: string;
  periodNumber: number;
  periodType: string;
  homeTeamName: string;
  awayTeamName: string;
  homeScore: number;
  awayScore: number;
  homeTeamFouls: number;
  awayTeamFouls: number;
  gameClockMs: number;
  shotClockMs: number;
  eventAtSeq: ReplayItem | null;
  correctionChainCount: number;
  generatedAt: string;
};

export const auditLogGroupFilterSchema = z.enum([
  "all",
  "score",
  "foul",
  "clock",
  "shot_clock",
  "timeout",
  "lifecycle",
  "roster_lineup",
  "correction",
  "rejected",
  "other"
]);

export const auditLogQuerySchema = z.object({
  group: auditLogGroupFilterSchema.default("all"),
  limit: z.coerce.number().int().min(1).default(300).transform((value) => Math.min(value, 500)),
  afterSeq: z.coerce.number().int().min(0).optional(),
  beforeSeq: z.coerce.number().int().min(0).optional(),
  actorId: z.string().trim().min(1).max(100).optional(),
  eventType: z.string().trim().min(1).max(100).optional(),
  hasReason: z.coerce.boolean().optional()
});

export type AuditLogGroupFilter = z.infer<typeof auditLogGroupFilterSchema>;
export type AuditLogRowGroup =
  | "SCORE"
  | "FOUL"
  | "CLOCK"
  | "SHOT_CLOCK"
  | "TIMEOUT"
  | "LIFECYCLE"
  | "ROSTER_LINEUP"
  | "CORRECTION"
  | "AUTH"
  | "OTHER";

export type AuditLogRow = {
  matchId: string;
  seq: number | null;
  source: "MATCH_EVENT" | "AUDIT_LOG" | "COMMAND_RESULT" | "UNKNOWN";
  group: AuditLogRowGroup;
  eventType: string;
  status: "APPENDED" | "REJECTED" | "CORRECTED" | "INFO" | "UNKNOWN";
  title: string;
  description: string;
  actor: {
    userId: string | null;
    displayName: string | null;
    role: string | null;
  };
  device: {
    label: string | null;
    ipMasked: string | null;
    userAgentSummary: string | null;
  };
  reason: string | null;
  commandId: string | null;
  correlationId: string | null;
  causationId: string | null;
  correctionDetails?: CorrectionDetail | null;
  createdAt: string;
};

export type MatchAuditLogResponse = {
  matchId: string;
  status: string;
  currentSeq: number;
  group: AuditLogGroupFilter;
  limit: number;
  rows: AuditLogRow[];
  summary: {
    totalRows: number;
    eventRows: number;
    correctionRows: number;
    rejectedRows: number;
    missingReasonRows: number;
  };
  generatedAt: string;
};

export type TournamentSummary = {
  tournamentId: string;
  name: string;
  status: string;
  matchCount: number;
  liveMatchCount: number;
  finishedMatchCount: number;
};

export type TournamentSetupStatus = "DRAFT" | "ACTIVE" | "COMPLETED" | "ARCHIVED";

export type TournamentSetupTeam = {
  teamId: string;
  tournamentId: string | null;
  name: string;
  shortName: string | null;
  status: string;
};

export type VenueCourt = {
  courtId: string;
  label: string;
  displayName: string | null;
  active: boolean;
};

export type VenueSummary = {
  venueId: string;
  name: string;
  shortName: string | null;
  address: string | null;
  active: boolean;
  courts: VenueCourt[];
};

export type ScheduleConflictWarning = {
  conflictId: string;
  severity: "WARNING";
  type: "SAME_COURT_SAME_TIME" | "LEGACY_SAME_COURT_SAME_TIME" | "TEAM_TIME_CONFLICT";
  message: string;
  matchId: string;
  conflictingMatchId: string;
  scheduledAt: string;
  courtId: string | null;
  venueLabel: string | null;
  courtLabel: string | null;
};

export type MatchReadinessState = "READY" | "PARTIAL" | "MISSING" | "UNKNOWN" | "INCOMPLETE";
export type MatchLifecycleReadinessState = "NOT_STARTED" | "LIVE" | "FINISHED" | "UNKNOWN";

export type AuthoritativeReadinessSource = "EVENT_BACKED_BASELINE" | "LEGACY_COMPATIBILITY_PATH";

export type AuthoritativeTeamReadiness = {
  initialized: boolean;
  state: string;
  effective: boolean;
  rosterCount: number;
  starterCount: number;
  confirmed: boolean;
  blockingCode: string | null;
};

export type PublicMatchReadiness = {
  home: { status: "READY" | "NOT_READY"; initialized: boolean };
  away: { status: "READY" | "NOT_READY"; initialized: boolean };
};

export type MatchReadiness = {
  officials: {
    state: "READY" | "PARTIAL" | "MISSING" | "UNKNOWN";
    label: string;
    assignedCount?: number;
    roles?: Array<{
      role: MatchOfficialRoleCode | string;
      displayName: string | null;
    }>;
  };
  roster: {
    state: "READY" | "INCOMPLETE" | "MISSING";
    homeCount: number;
    awayCount: number;
  };
  lineup: {
    state: "READY" | "INCOMPLETE" | "MISSING";
    homeStarters: number;
    awayStarters: number;
    homeConfirmed: boolean;
    awayConfirmed: boolean;
  };
  lifecycle: {
    state: MatchLifecycleReadinessState;
    label: string;
  };
  authoritativeBaseline?: {
    source: AuthoritativeReadinessSource;
    home: AuthoritativeTeamReadiness;
    away: AuthoritativeTeamReadiness;
  };
};

export type MatchOperationLinks = {
  operatorScoreUrl: string;
  operatorFoulsUrl: string;
  operatorClockUrl: string;
  operatorTimeoutsUrl: string;
  operatorLifecycleUrl: string;
  officialsUrl: string;
  rostersUrl: string;
  lineupUrl: string;
  summaryUrl: string;
  replayUrl: string;
  auditLogUrl: string;
};

export type TournamentScheduleMatch = {
  matchId: string;
  tournamentId: string | null;
  stageName: string | null;
  groupName: string | null;
  roundLabel: string | null;
  courtId: string | null;
  courtLabel: string | null;
  venueLabel: string | null;
  scheduledAt: string | null;
  homeTeamId: string | null;
  homeTeamName: string;
  awayTeamId: string | null;
  awayTeamName: string;
  status: string;
  periodNumber?: number;
  periodType?: string;
  gameClockRemainingMs?: number;
  gameClockRunning?: boolean;
  shotClockRemainingMs?: number | null;
  shotClockRunning?: boolean;
  homeScore: number;
  awayScore: number;
  currentSeq?: number;
  publicScoreboardPath: string;
  conflicts?: ScheduleConflictWarning[];
  operations?: MatchOperationLinks;
  readiness?: MatchReadiness;
  publicReadiness?: PublicMatchReadiness;
};

export type TournamentListResponse = {
  tournaments: TournamentSummary[];
};

export type TeamListResponse = {
  teams: TournamentSetupTeam[];
};

export type VenueListResponse = {
  venues: VenueSummary[];
};

export type CourtOperationsDisplaySummary = {
  screenId: string;
  screenSlug: string;
  displayName: string;
  tournamentId: string | null;
  publicEnabled: boolean;
  active: boolean;
  activeSceneName: string | null;
  activeSceneType: string | null;
  heartbeatStatus: "NOT_INSTRUMENTED";
};

export type CourtOperationsCourtItem = {
  courtId: string;
  venueId: string;
  venueName: string;
  label: string;
  displayName: string | null;
  active: boolean;
  status: "LIVE" | "SCHEDULED" | "IDLE" | "INACTIVE";
  liveMatch: TournamentScheduleMatch | null;
  upcomingMatches: TournamentScheduleMatch[];
  conflictCount: number;
};

export type CourtOperationsVenueGroup = {
  venueId: string;
  name: string;
  shortName: string | null;
  address: string | null;
  active: boolean;
  courts: CourtOperationsCourtItem[];
};

export type CourtOperationsResponse = {
  tournamentId: string | null;
  generatedAt: string;
  summary: {
    venueCount: number;
    courtCount: number;
    activeCourtCount: number;
    liveCourtCount: number;
    conflictCount: number;
    unassignedMatchCount: number;
  };
  venues: CourtOperationsVenueGroup[];
  unassignedMatches: TournamentScheduleMatch[];
  displayScreens: CourtOperationsDisplaySummary[];
};

export const publicScheduleQuerySchema = z.object({
  status: z.enum(["ALL", "LIVE", "SCHEDULED", "FINAL"]).optional().default("ALL"),
  court: z.string().trim().max(120).optional(),
  q: z.string().trim().max(120).optional(),
  limit: z.coerce.number().int().min(1).max(200).optional()
});

export type PublicScheduleQueryInput = z.infer<typeof publicScheduleQuerySchema>;

export type PublicScheduleMeta = {
  totalMatches: number;
  filteredMatches: number;
  availableCourts: string[];
  appliedFilters: {
    status: "ALL" | "LIVE" | "SCHEDULED" | "FINAL";
    court: string | null;
    q: string | null;
    limit: number | null;
  };
};

export type TournamentScheduleResponse = {
  tournament: TournamentSummary;
  matches: TournamentScheduleMatch[];
  generatedAt: string;
  publicScheduleMeta?: PublicScheduleMeta;
};

export type LiveDashboardWarning = {
  code: string;
  label: string;
  severity: "INFO" | "WARNING" | "CRITICAL";
};

export type LiveDashboardMatchLinks = {
  score: string;
  fouls: string;
  clock: string;
  timeouts: string;
  corrections: string;
  summary: string;
  replay: string;
  auditLog: string;
  publicScoreboard: string;
};

export type LiveDashboardMatchItem = {
  matchId: string;
  tournamentId: string;
  homeTeamName: string;
  awayTeamName: string;
  venueLabel: string | null;
  courtLabel: string | null;
  scheduledAt: string | null;
  status: string;
  period: number;
  periodType: string;
  homeScore: number;
  awayScore: number;
  gameClockRemainingMs: number;
  gameClockRunning: boolean;
  shotClockRemainingMs: number | null;
  shotClockRunning: boolean;
  currentSeq: number;
  readiness: MatchReadiness | null;
  warnings: LiveDashboardWarning[];
  links: LiveDashboardMatchLinks;
};

export type TournamentLiveDashboardResponse = {
  tournamentId: string;
  tournament: TournamentSummary;
  generatedAt: string;
  matches: LiveDashboardMatchItem[];
};

export type TournamentStandingsTieStatus = "CLEAR" | "TIE_UNRESOLVED";

export type TournamentStandingsFormResult = "W" | "L" | "T";

export type TournamentStandingsRow = {
  rank?: number;
  teamId: string;
  teamName: string;
  played: number;
  wins: number;
  losses: number;
  winPct?: number | null;
  pointsFor: number;
  pointsAgainst: number;
  pointDifferential: number;
  finishedMatchesCounted: number;
  liveMatchesExcluded: number;
  scheduledMatchesExcluded: number;
  recentForm?: TournamentStandingsFormResult[];
  tieStatus: TournamentStandingsTieStatus;
};

export type TournamentStandingsResponse = {
  tournamentId: string;
  tournamentName: string;
  status: string;
  isOfficial: false;
  rulesNotice: string;
  generatedAt: string;
  rows: TournamentStandingsRow[];
  summary: {
    teamCount: number;
    finishedMatchCount: number;
    excludedMatchCount: number;
  };
};

export type DisplayBackgroundStyle = "DEFAULT_ARENA" | "SOLID" | "DARK_GRADIENT" | "HIGH_CONTRAST";

export type DisplayColors = {
  primaryColor: string | null;
  secondaryColor: string | null;
  accentColor: string | null;
  textColor: string | null;
};

export type TournamentDisplayThemeResponse = DisplayColors & {
  tournamentId: string;
  displayName: string | null;
  logoUrl: string | null;
  backgroundStyle: DisplayBackgroundStyle;
  showTournamentLogo: boolean;
  active: boolean;
};

export type TeamDisplayProfileResponse = DisplayColors & {
  teamId: string;
  displayName: string | null;
  logoUrl: string | null;
  showTeamLogo: boolean;
  active: boolean;
};

export type MatchDisplayOverrideResponse = {
  matchId: string;
  home: DisplayColors;
  away: DisplayColors;
  showTeamLogos: boolean;
  textOnlyFallback: boolean;
  neutralHighContrast: boolean;
  emergencyOverrideEnabled: boolean;
  emergencyReason: string | null;
};

export type PublicDisplayResolvedTeam = {
  displayName: string;
  logoUrl: string | null;
  showLogo: boolean;
  colors: DisplayColors;
};

export type PublicDisplayTheme = {
  tournament: {
    displayName: string | null;
    logoUrl: string | null;
    showLogo: boolean;
    backgroundStyle: DisplayBackgroundStyle;
    colors: DisplayColors;
  };
  home: PublicDisplayResolvedTeam;
  away: PublicDisplayResolvedTeam;
  flags: {
    textOnlyFallback: boolean;
    neutralHighContrast: boolean;
  };
};

export type DisplaySceneType = "LIVE_SCOREBOARD" | "SCHEDULE" | "FINAL_SUMMARY" | "BLANK";

export type LiveScoreboardSceneConfig = {
  matchId: string;
};

export type ScheduleSceneConfig = {
  tournamentId: string;
  courtId?: string | null | undefined;
  limit?: number | undefined;
};

export type PublicScheduleDisplayStatus = "SCHEDULED" | "LIVE" | "FINAL";

export type PublicScheduleDisplayRow = {
  matchId: string;
  scheduledAt: string | null;
  homeTeamName: string;
  awayTeamName: string;
  status: PublicScheduleDisplayStatus;
  courtLabel: string | null;
  venueLabel: string | null;
  tournamentLabel: string;
  stageLabel: string | null;
  roundLabel: string | null;
};

export type PublicScheduleDisplayProjection = {
  tournamentLabel: string;
  rows: PublicScheduleDisplayRow[];
  emptyMessage: string | null;
};

export type FinalSummarySceneConfig = {
  matchId: string;
};

export type PublicFinalSummary = {
  matchId: string;
  status: "FINAL";
  homeTeamName: string;
  awayTeamName: string;
  homeScore: number;
  awayScore: number;
  winnerSide: "HOME" | "AWAY" | null;
  winnerDisplayName: string | null;
  tournamentLabel: string | null;
  roundLabel: string | null;
  venueLabel: string | null;
  courtLabel: string | null;
  completedAt: string | null;
};

export type PublicFinalSummaryUnavailable = {
  matchId: string;
  status: "UNAVAILABLE";
  message: string;
};

export type PublicFinalSummaryProjection = PublicFinalSummary | PublicFinalSummaryUnavailable;

export type BlankSceneConfig = {
  message?: string | null | undefined;
};

export type DisplaySceneConfig =
  | LiveScoreboardSceneConfig
  | ScheduleSceneConfig
  | FinalSummarySceneConfig
  | BlankSceneConfig;

export type DisplayScreenResponse = {
  screenId: string;
  screenSlug: string;
  displayName: string;
  tournamentId: string | null;
  description: string | null;
  publicEnabled: boolean;
  active: boolean;
};

export type DisplaySceneResponse = {
  sceneId: string;
  screenId: string;
  sceneType: DisplaySceneType;
  sceneName: string;
  sceneConfig: DisplaySceneConfig;
  sortOrder: number;
  active: boolean;
};

export type ActiveDisplaySceneResponse = {
  screenId: string;
  scene: DisplaySceneResponse;
  assignedAt: string;
};

export type PublicDisplayScreenResponse = {
  ok: true;
  data: {
    screen: {
      screenSlug: string;
      displayName: string;
    };
    activeScene: {
      sceneType: DisplaySceneType;
      publicData: unknown;
      refreshAfterMs: number;
    };
    serverTime: string;
  };
};

export type SmokeMatchResponse = {
  matchId: string;
  created: boolean;
  publicScoreboardPath: string;
  operatorScorePath: string;
};

export type PermissionCode =
  | "match.create"
  | "match.read"
  | "match.score.operate"
  | "match.foul.operate"
  | "match.clock.game.operate"
  | "match.clock.shot.operate"
  | "match.timeout.operate"
  | "match.lifecycle.operate"
  | "match.roster.confirm"
  | "match.correction.request"
  | "match.correction.apply"
  | "match.correction.reject"
  | "match.audit.read"
  | "public.scoreboard.read";

export type MatchOperatorPermission =
  | "match.score.operate"
  | "match.foul.operate"
  | "match.clock.game.operate"
  | "match.clock.shot.operate"
  | "match.timeout.operate"
  | "match.lifecycle.operate"
  | "match.roster.confirm";

export type EffectiveMatchCapabilities = {
  matchRead: boolean;
  scoreOperate: boolean;
  foulOperate: boolean;
  gameClockOperate: boolean;
  shotClockOperate: boolean;
  timeoutOperate: boolean;
  lifecycleOperate: boolean;
  correctionRequest: boolean;
  correctionApply: boolean;
  correctionReject: boolean;
  auditRead: boolean;
};

export type EffectiveMatchAccess = {
  matchId: string;
  capabilities: EffectiveMatchCapabilities;
};

export type EffectiveMatchAccessResponse = {
  ok: true;
  data: EffectiveMatchAccess;
};

export const matchOperatorPermissions: readonly MatchOperatorPermission[] = [
  "match.score.operate",
  "match.foul.operate",
  "match.clock.game.operate",
  "match.clock.shot.operate",
  "match.timeout.operate",
  "match.lifecycle.operate",
  "match.roster.confirm"
];

export function assignmentRoleAllowsPermission(roleCode: string, permission: PermissionCode) {
  if (permission === "match.read") return true;

  const operatorPermissionsByAssignment: Partial<Record<MatchOfficialRoleCode, readonly MatchOperatorPermission[]>> = {
    SCORER: ["match.score.operate", "match.foul.operate", "match.roster.confirm"],
    ASSISTANT_SCORER: ["match.score.operate", "match.foul.operate", "match.roster.confirm"],
    TIMER: ["match.clock.game.operate"],
    SHOT_CLOCK_OPERATOR: ["match.clock.shot.operate"],
    MATCH_OPERATOR: matchOperatorPermissions
  };

  if (matchOperatorPermissions.includes(permission as MatchOperatorPermission)) {
    return operatorPermissionsByAssignment[roleCode as MatchOfficialRoleCode]?.includes(
      permission as MatchOperatorPermission
    ) ?? false;
  }

  if (permission === "match.correction.request") {
    return ["SCORER", "ASSISTANT_SCORER", "MATCH_OPERATOR", "REFEREE"].includes(roleCode);
  }

  if (permission === "match.correction.apply" || permission === "match.correction.reject") {
    return roleCode === "REFEREE";
  }

  return false;
}

export type AuthenticatedUser = {
  userId: string;
  email?: string;
  username?: string | null;
  displayName?: string;
  role: RoleCode;
  roles?: RoleCode[];
  permissions: PermissionCode[];
  assignedMatchIds: string[];
  matchAssignments?: MatchAssignment[];
  deviceId: string;
  authMode: "DEV_HEADER" | "SESSION" | "TEST_PROVIDER";
  sessionId?: string;
  csrfToken?: string;
};

export type AuthContext = {
  user: AuthenticatedUser | null;
};

export type AuthorizationDecision = {
  allowed: boolean;
  reasonCode?: ReasonCode;
  message?: string;
};

export const createMatchSchema = z.object({
  matchCode: z.string().min(1).max(80).nullable().optional(),
  tournamentId: z.string().uuid().nullable().optional(),
  homeTeamId: z.string().uuid().nullable().optional(),
  awayTeamId: z.string().uuid().nullable().optional(),
  scheduledAt: z.string().datetime().nullable().optional(),
  venueName: z.string().max(200).nullable().optional(),
  ruleProfileId: z.string().min(1).max(80).default("FIBA_2024"),
  metadata: z.record(z.unknown()).optional()
});

export const createTournamentSchema = z.object({
  name: z.string().trim().min(1).max(200),
  status: z.enum(["DRAFT", "ACTIVE", "COMPLETED", "ARCHIVED"]).default("ACTIVE"),
  startsAt: z.string().datetime().nullable().optional(),
  endsAt: z.string().datetime().nullable().optional()
});

export const createTeamSchema = z.object({
  tournamentId: z.string().uuid().nullable().optional(),
  name: z.string().trim().min(1).max(200),
  shortName: z.string().trim().min(1).max(40).nullable().optional()
});

export const createVenueSchema = z.object({
  name: z.string().trim().min(1).max(200),
  shortName: z.string().trim().min(1).max(80).nullable().optional(),
  address: z.string().trim().min(1).max(500).nullable().optional()
});

export const createCourtSchema = z.object({
  label: z.string().trim().min(1).max(80),
  displayName: z.string().trim().min(1).max(120).nullable().optional()
});

export const updateCourtSchema = z.object({
  label: z.string().trim().min(1).max(80).optional(),
  displayName: z.string().trim().min(1).max(120).nullable().optional(),
  active: z.boolean().optional(),
  reason: z.string().trim().min(3).max(300).nullable().optional()
});

export const createTournamentMatchSchema = z.object({
  homeTeamId: z.string().uuid(),
  awayTeamId: z.string().uuid(),
  scheduledAt: z.string().datetime().nullable().optional(),
  courtId: z.string().uuid().nullable().optional(),
  roundLabel: z.string().trim().min(1).max(80).nullable().optional(),
  courtLabel: z.string().trim().min(1).max(80).nullable().optional(),
  venueLabel: z.string().trim().min(1).max(200).nullable().optional()
}).refine((value) => value.homeTeamId !== value.awayTeamId, {
  message: "Home and away teams must be different",
  path: ["awayTeamId"]
});

export const updateMatchScheduleSchema = z.object({
  homeTeamId: z.string().uuid().optional(),
  awayTeamId: z.string().uuid().optional(),
  scheduledAt: z.string().datetime().nullable().optional(),
  courtId: z.string().uuid().nullable().optional(),
  roundLabel: z.string().trim().min(1).max(80).nullable().optional(),
  courtLabel: z.string().trim().min(1).max(80).nullable().optional(),
  venueLabel: z.string().trim().min(1).max(200).nullable().optional(),
  reason: z.string().trim().min(3).max(300).nullable().optional()
}).refine((value) => !value.homeTeamId || !value.awayTeamId || value.homeTeamId !== value.awayTeamId, {
  message: "Home and away teams must be different",
  path: ["awayTeamId"]
});

export const postponeMatchSchema = z.object({
  scheduledAt: z.string().datetime().nullable().optional(),
  reason: z.string().trim().min(3).max(300)
});

export const cancelMatchSchema = z.object({
  reason: z.string().trim().min(3).max(300)
});

export const joinTeamInputSchema = z.object({
  inviteCode: z.string().trim().min(3).max(50),
  playerId: z.string().min(1)
});

export const displayBackgroundStyleSchema = z.enum([
  "DEFAULT_ARENA",
  "SOLID",
  "DARK_GRADIENT",
  "HIGH_CONTRAST"
]);

const displayColorSchema = z.string().trim().regex(/^#[0-9A-Fa-f]{6}$/);

const nullableDisplayColorSchema = z.preprocess(
  (value) => (typeof value === "string" && value.trim() === "" ? null : value),
  displayColorSchema.nullable().optional()
);

const brandAssetRoot = "/assets/branding/";
const brandAssetExtension = /\.(?:png|jpe?g|webp|avif|svg)$/i;

export function normalizeBrandAssetReference(input: unknown): string | null {
  if (input === null || input === undefined) {
    return null;
  }
  if (typeof input !== "string") {
    return null;
  }

  let value = input.trim();
  if (!value) {
    return null;
  }
  if (/[\u0000-\u001F\u007F<>\\]/.test(value)) {
    return null;
  }

  for (let pass = 0; pass < 5; pass += 1) {
    let decoded: string;
    try {
      decoded = decodeURIComponent(value);
    } catch {
      return null;
    }
    if (decoded === value) {
      break;
    }
    value = decoded;
    if (/[\u0000-\u001F\u007F<>\\]/.test(value)) {
      return null;
    }
    if (pass === 4 && /%[0-9a-f]{2}/i.test(value)) {
      return null;
    }
  }

  if (!value.startsWith(brandAssetRoot) || value.includes("?") || value.includes("#")) {
    return null;
  }

  const segments = value.split("/");
  if (segments.some((segment) => segment === "." || segment === "..")) {
    return null;
  }

  const normalized = `/${segments.filter(Boolean).join("/")}`;
  if (!normalized.startsWith(brandAssetRoot) || !brandAssetExtension.test(normalized)) {
    return null;
  }

  return normalized;
}

const safeLogoUrlSchema = z.preprocess(
  (value) => (typeof value === "string" && value.trim() === "" ? null : value),
  z.string()
    .trim()
    .max(1024)
    .refine((value) => normalizeBrandAssetReference(value) !== null, "Logo must use a first-party branding asset path")
    .transform((value) => normalizeBrandAssetReference(value) as string)
    .nullable()
    .optional()
);

const nullableDisplayName = (maxLength: number) =>
  z.preprocess(
    (value) => (typeof value === "string" && value.trim() === "" ? null : value),
    z.string().trim().min(1).max(maxLength).nullable().optional()
  );

const displayColorsInputShape = {
  primaryColor: nullableDisplayColorSchema,
  secondaryColor: nullableDisplayColorSchema,
  accentColor: nullableDisplayColorSchema,
  textColor: nullableDisplayColorSchema
};

export const tournamentDisplayThemeSchema = z.object({
  displayName: nullableDisplayName(120),
  logoUrl: safeLogoUrlSchema,
  ...displayColorsInputShape,
  backgroundStyle: displayBackgroundStyleSchema.default("DEFAULT_ARENA"),
  showTournamentLogo: z.boolean().default(true),
  active: z.boolean().default(true)
});

export const teamDisplayProfileSchema = z.object({
  displayName: nullableDisplayName(80),
  logoUrl: safeLogoUrlSchema,
  ...displayColorsInputShape,
  showTeamLogo: z.boolean().default(true),
  active: z.boolean().default(true)
});

export const matchDisplayOverrideSchema = z.object({
  homePrimaryColor: nullableDisplayColorSchema,
  homeSecondaryColor: nullableDisplayColorSchema,
  homeAccentColor: nullableDisplayColorSchema,
  homeTextColor: nullableDisplayColorSchema,
  awayPrimaryColor: nullableDisplayColorSchema,
  awaySecondaryColor: nullableDisplayColorSchema,
  awayAccentColor: nullableDisplayColorSchema,
  awayTextColor: nullableDisplayColorSchema,
  showTeamLogos: z.boolean().default(true),
  textOnlyFallback: z.boolean().default(false),
  neutralHighContrast: z.boolean().default(false),
  emergencyOverrideEnabled: z.boolean().default(false),
  emergencyReason: z.preprocess(
    (value) => (typeof value === "string" && value.trim() === "" ? null : value),
    z.string().trim().max(255).nullable().optional()
  )
});

const displayScreenSlugSchema = z.string()
  .trim()
  .min(3)
  .max(80)
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);

const nullableDisplayDescriptionSchema = z.preprocess(
  (value) => (typeof value === "string" && value.trim() === "" ? null : value),
  z.string().trim().max(255).nullable().optional()
);

export const displaySceneTypeSchema = z.enum(["LIVE_SCOREBOARD", "SCHEDULE", "FINAL_SUMMARY", "BLANK"]);

export const liveScoreboardSceneConfigSchema = z.object({
  matchId: z.string().uuid()
});

export const scheduleSceneConfigSchema = z.object({
  tournamentId: z.string().uuid(),
  courtId: z.string().uuid().nullable().optional(),
  limit: z.number().int().min(1).max(20).default(8)
});

export const finalSummarySceneConfigSchema = z.object({
  matchId: z.string().uuid()
});

export const blankSceneConfigSchema = z.object({
  message: z.preprocess(
    (value) => (typeof value === "string" && value.trim() === "" ? null : value),
    z.string().trim().max(120).nullable().optional()
  )
});

const displaySceneConfigSchemaByType = {
  LIVE_SCOREBOARD: liveScoreboardSceneConfigSchema,
  SCHEDULE: scheduleSceneConfigSchema,
  FINAL_SUMMARY: finalSummarySceneConfigSchema,
  BLANK: blankSceneConfigSchema
} as const;

export function parseDisplaySceneConfig(sceneType: DisplaySceneType, sceneConfig: unknown) {
  return displaySceneConfigSchemaByType[sceneType].parse(sceneConfig);
}

export const createDisplayScreenSchema = z.object({
  screenId: z.string().uuid().optional(),
  screenSlug: displayScreenSlugSchema,
  displayName: z.string().trim().min(1).max(120),
  tournamentId: z.string().uuid().nullable().optional(),
  description: nullableDisplayDescriptionSchema,
  publicEnabled: z.boolean().default(true),
  active: z.boolean().default(true)
});

export const updateDisplayScreenSchema = createDisplayScreenSchema
  .omit({ screenId: true })
  .partial()
  .refine((value) => Object.keys(value).length > 0, "At least one screen field is required");

const displaySceneInputBaseSchema = z.object({
  sceneId: z.string().uuid().optional(),
  sceneType: displaySceneTypeSchema,
  sceneName: z.string().trim().min(1).max(120),
  sceneConfig: z.unknown(),
  sortOrder: z.number().int().min(0).max(1000).default(0),
  active: z.boolean().default(true)
});

export const createDisplaySceneSchema = displaySceneInputBaseSchema.superRefine((value, context) => {
  const result = displaySceneConfigSchemaByType[value.sceneType].safeParse(value.sceneConfig);
  if (!result.success) {
    for (const issue of result.error.issues) {
      context.addIssue({
        ...issue,
        path: ["sceneConfig", ...issue.path]
      });
    }
  }
});

export const updateDisplaySceneSchema = displaySceneInputBaseSchema
  .omit({ sceneId: true })
  .partial()
  .superRefine((value, context) => {
    if (Object.keys(value).length === 0) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        message: "At least one scene field is required"
      });
      return;
    }

    if (value.sceneConfig !== undefined) {
      if (!value.sceneType) {
        context.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["sceneType"],
          message: "sceneType is required when sceneConfig is provided"
        });
        return;
      }

      const result = displaySceneConfigSchemaByType[value.sceneType].safeParse(value.sceneConfig);
      if (!result.success) {
        for (const issue of result.error.issues) {
          context.addIssue({
            ...issue,
            path: ["sceneConfig", ...issue.path]
          });
        }
      }
    }
  });

export const activeDisplaySceneSchema = z.object({
  sceneId: z.string().uuid()
});

export const scoreAddedPayloadSchema = z.object({
  teamSide: z.enum(["HOME", "AWAY"]),
  points: z.union([z.literal(1), z.literal(2), z.literal(3)]),
  playerId: z.string().uuid().nullable(),
  playerNameSnapshot: z.string().max(200).nullable().optional(),
  jerseyNumberSnapshot: z.string().max(12).nullable().optional(),
  periodNumber: z.number().int().positive(),
  gameClockRemainingMs: z.number().int().min(0),
  note: z.string().max(500).nullable()
});

export const foulTypeSchema = z.enum([
  "PERSONAL",
  "TECHNICAL",
  "UNSPORTSMANLIKE",
  "DISQUALIFYING",
  "OTHER"
]);

export const teamFoulAddedPayloadSchema = z.object({
  teamSide: z.enum(["HOME", "AWAY"]),
  foulType: foulTypeSchema,
  reason: z.string().max(500).nullable()
});

export const playerFoulAddedPayloadSchema = teamFoulAddedPayloadSchema.extend({
  playerId: z.string().uuid()
});

export const gameClockSetPayloadSchema = z.object({
  remainingMs: z.number().int().min(0).max(600000),
  reason: z.string().trim().min(1).max(500)
});

export const shotClockResetPayloadSchema = z.object({
  resetToMs: z.union([z.literal(24000), z.literal(14000)]),
  reason: z.string().max(500).nullable()
});

export const shotClockSetPayloadSchema = z.object({
  remainingMs: z.number().int().min(0).max(24000),
  reason: z.string().trim().min(1).max(500)
});

export const timeoutRequestedBySchema = z.enum([
  "HEAD_COACH",
  "ASSISTANT_COACH",
  "BENCH",
  "OFFICIAL",
  "OTHER"
]);

export const timeoutGrantedPayloadSchema = z.object({
  teamSide: z.enum(["HOME", "AWAY"]),
  requestedBy: timeoutRequestedBySchema,
  durationMs: z.number().int().min(1000).max(120000).default(60000),
  reason: z.string().max(500).nullable()
});

export const timeoutEndedPayloadSchema = z.object({
  reason: z.string().max(500).nullable()
});

export const lifecycleCommandPayloadSchema = z.object({
  reason: z.string().max(500).nullable()
});

export const correctionRequestPayloadSchema = z.object({
  targetSeq: z.number().int().positive(),
  correctionType: z.literal("SCORE_CORRECTION"),
  reason: z.string().trim().min(1).max(500),
  note: z.string().max(500).nullable()
});

export const applyScoreCorrectionPayloadSchema = z.object({
  correctionRequestSeq: z.number().int().positive(),
  targetSeq: z.number().int().positive(),
  reason: z.string().trim().min(1).max(500),
  removeOriginalScore: z.boolean(),
  replacement: scoreAddedPayloadSchema.nullable()
});

export const rejectCorrectionPayloadSchema = z.object({
  correctionRequestSeq: z.number().int().positive(),
  reason: z.string().trim().min(1).max(500)
});

export const alphaCorrectionKindSchema = z.enum([
  "SCORE_UNDO",
  "TEAM_FOUL_UNDO",
  "PLAYER_FOUL_UNDO",
  "TIMEOUT_UNDO",
  "HEAD_COACH_TECHNICAL_UNDO",
  "BENCH_TECHNICAL_UNDO",
  "GAME_CLOCK_SET_CORRECTION",
  "SHOT_CLOCK_SET_CORRECTION"
]);

export const alphaCorrectionPayloadSchema = z.object({
  correctionKind: alphaCorrectionKindSchema,
  target: z.record(z.unknown()).default({}),
  delta: z.record(z.unknown()).nullable().default(null),
  newValue: z.record(z.unknown()).nullable().default(null)
});

export const addScoreCommandSchema = z.object({
  commandId: z.string().uuid(),
  matchId: z.string().uuid(),
  expectedSeq: z.number().int().min(0),
  correlationId: z.string().uuid(),
  clientTimestamp: z.string().datetime(),
  payload: scoreAddedPayloadSchema
});

const commandEnvelopeBaseSchema = z.object({
  commandId: z.string().uuid(),
  matchId: z.string().uuid(),
  expectedSeq: z.number().int().min(0),
  correlationId: z.string().uuid(),
  clientTimestamp: z.string().datetime()
});

export const rosterBaselineVersionSchema = z.object({
  eventSeq: z.number().int().positive(),
  eventId: z.string().uuid(),
  canonicalPayloadHash: z.string().regex(/^[0-9a-f]{64}$/)
}).strict();

export const confirmRosterReadinessCommandSchema = commandEnvelopeBaseSchema.extend({
  payload: z.object({
    teamSide: z.enum(["HOME", "AWAY"]),
    rosterVersion: rosterBaselineVersionSchema
  }).strict()
}).strict();

export const correctionRequestCommandSchema = commandEnvelopeBaseSchema.extend({
  payload: correctionRequestPayloadSchema
});

export const addTeamFoulCommandSchema = commandEnvelopeBaseSchema.extend({
  payload: teamFoulAddedPayloadSchema
}).superRefine((_command, context) => {
  context.addIssue({
    code: z.ZodIssueCode.custom,
    path: ["payload"],
    message: "Direct team foul commands are not supported"
  });
});

export const addPlayerFoulCommandSchema = commandEnvelopeBaseSchema.extend({
  payload: playerFoulAddedPayloadSchema.extend({
    foulType: z.literal("PERSONAL")
  })
});

export const recordPlayerTechnicalFoulCommandSchema = commandEnvelopeBaseSchema.strict().extend({
  payload: z.object({
    playerId: z.string().uuid()
  }).strict()
});

export const recordHeadCoachTechnicalFoulCommandSchema = commandEnvelopeBaseSchema.strict().extend({
  payload: z.object({
    teamSide: z.enum(["HOME", "AWAY"])
  }).strict()
});

export const recordAssistantCoachBenchTechnicalFoulCommandSchema = commandEnvelopeBaseSchema.strict().extend({
  payload: z.object({ teamSide: z.enum(["HOME", "AWAY"]) }).strict()
});

export const setMatchHeadCoachDesignationCommandSchema = commandEnvelopeBaseSchema.strict().extend({
  payload: z.object({
    teamSide: z.enum(["HOME", "AWAY"]),
    displayName: z.string().trim().min(1).max(200),
    externalReference: z.string().max(200).nullable().optional()
  }).strict()
});

export const createMatchAssistantCoachDesignationCommandSchema = commandEnvelopeBaseSchema.strict().extend({
  payload: z.object({
    teamSide: z.enum(["HOME", "AWAY"]),
    displayName: z.string().trim().min(1).max(200),
    externalReference: z.string().max(200).nullable().optional()
  }).strict()
});

export const gameClockStartCommandSchema = commandEnvelopeBaseSchema.extend({
  payload: z.object({}).default({})
});

export const gameClockStopCommandSchema = commandEnvelopeBaseSchema.extend({
  payload: z.object({}).default({})
});

export const gameClockSetCommandSchema = commandEnvelopeBaseSchema.extend({
  payload: gameClockSetPayloadSchema
});

export const shotClockResetCommandSchema = commandEnvelopeBaseSchema.extend({
  payload: shotClockResetPayloadSchema
});

export const shotClockSetCommandSchema = commandEnvelopeBaseSchema.extend({
  payload: shotClockSetPayloadSchema
});

/** Strict grant envelope: every legality and accounting field is server-owned. */
export const timeoutGrantCommandSchema = commandEnvelopeBaseSchema.strict().extend({
  payload: z.object({ teamSide: z.enum(["HOME", "AWAY"]) }).strict()
});

export const timeoutEndCommandSchema = commandEnvelopeBaseSchema.extend({
  payload: timeoutEndedPayloadSchema
});

export const lifecycleCommandSchema = commandEnvelopeBaseSchema.extend({
  payload: lifecycleCommandPayloadSchema
});

/** Operator-observed facts only. Ordering and all legal conclusions are server-derived. */
export const timeoutOpportunityFactCommandSchema = commandEnvelopeBaseSchema.strict().extend({
  payload: z.discriminatedUnion("factType", [
    z.object({ factType: z.literal("DEAD_BALL_CONFIRMED") }).strict(),
    z.object({ factType: z.literal("TABLE_COMMUNICATION_COMPLETED") }).strict(),
    z.object({ factType: z.literal("THROW_IN_DISPOSAL") }).strict(),
    z.object({ factType: z.literal("FIRST_FREE_THROW_DISPOSAL") }).strict(),
    z.object({ factType: z.literal("FINAL_FREE_THROW_DISPOSAL") }).strict(),
    z.object({
      factType: z.literal("REFEREE_INTERRUPTION"),
      referencedGoalEventId: z.string().uuid()
    }).strict()
  ])
});

export const timeoutOpportunityCorrectionCommandSchema = commandEnvelopeBaseSchema.strict().extend({
  payload: z.object({
    targetEventId: z.string().uuid(),
    targetSeq: z.number().int().positive(),
    reason: z.string().trim().min(1).max(500)
  }).strict()
});

export const applyScoreCorrectionCommandSchema = commandEnvelopeBaseSchema.extend({
  payload: applyScoreCorrectionPayloadSchema
});

export const rejectCorrectionCommandSchema = commandEnvelopeBaseSchema.extend({
  payload: rejectCorrectionPayloadSchema
});

export const alphaCorrectionCommandSchema = commandEnvelopeBaseSchema.extend({
  correctedEventSeq: z.number().int().positive(),
  correctionKind: alphaCorrectionKindSchema,
  reason: z.string().trim().min(5).max(500),
  payload: alphaCorrectionPayloadSchema
}).refine((command) => command.correctionKind === command.payload.correctionKind, {
  message: "payload.correctionKind must match correctionKind",
  path: ["payload", "correctionKind"]
});

export const eligibleCorrectionEventsQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(20),
  eventTypes: z.string().optional()
});

export const syncQuerySchema = z.object({
  lastEventSeq: z.coerce.number().int().min(0).default(0)
});

export const realtimeViewSchema = z.enum(["PUBLIC_SCOREBOARD", "OPERATOR"]);

export const matchJoinPayloadSchema = z.object({
  matchId: z.string().uuid(),
  lastSeq: z.number().int().min(0).optional(),
  view: realtimeViewSchema
});

export const commandResultStatusSchema = z.enum([
  "ACCEPTED",
  "REJECTED",
  "DUPLICATE_ACCEPTED",
  "SYNC_REQUIRED"
]);

export type CreateMatchRequest = z.infer<typeof createMatchSchema>;
export type CreateTournamentRequest = z.infer<typeof createTournamentSchema>;
export type CreateTeamRequest = z.infer<typeof createTeamSchema>;
export type CreateVenueRequest = z.infer<typeof createVenueSchema>;
export type CreateCourtRequest = z.infer<typeof createCourtSchema>;
export type UpdateCourtRequest = z.infer<typeof updateCourtSchema>;
export type CreateTournamentMatchRequest = z.infer<typeof createTournamentMatchSchema>;
export type UpdateMatchScheduleRequest = z.infer<typeof updateMatchScheduleSchema>;
export type PostponeMatchRequest = z.infer<typeof postponeMatchSchema>;
export type CancelMatchRequest = z.infer<typeof cancelMatchSchema>;
export type TournamentDisplayThemeInput = z.infer<typeof tournamentDisplayThemeSchema>;
export type TeamDisplayProfileInput = z.infer<typeof teamDisplayProfileSchema>;
export type MatchDisplayOverrideInput = z.infer<typeof matchDisplayOverrideSchema>;
export type CreateDisplayScreenInput = z.infer<typeof createDisplayScreenSchema>;
export type UpdateDisplayScreenInput = z.infer<typeof updateDisplayScreenSchema>;
export type CreateDisplaySceneInput = z.infer<typeof createDisplaySceneSchema>;
export type UpdateDisplaySceneInput = z.infer<typeof updateDisplaySceneSchema>;
export type ActiveDisplaySceneInput = z.infer<typeof activeDisplaySceneSchema>;
export type ScoreAddedPayload = z.infer<typeof scoreAddedPayloadSchema>;
export type FoulType = z.infer<typeof foulTypeSchema>;
export type TeamFoulAddedPayload = z.infer<typeof teamFoulAddedPayloadSchema>;
export type PlayerFoulAddedPayload = z.infer<typeof playerFoulAddedPayloadSchema>;
export type GameClockSetPayload = z.infer<typeof gameClockSetPayloadSchema>;
export type ShotClockResetPayload = z.infer<typeof shotClockResetPayloadSchema>;
export type ShotClockSetPayload = z.infer<typeof shotClockSetPayloadSchema>;
export type TimeoutRequestedBy = z.infer<typeof timeoutRequestedBySchema>;
export type TimeoutGrantedPayload = z.infer<typeof timeoutGrantedPayloadSchema>;
export type TimeoutEndedPayload = z.infer<typeof timeoutEndedPayloadSchema>;
export type LifecycleCommandPayload = z.infer<typeof lifecycleCommandPayloadSchema>;
export type AddScoreCommand = z.infer<typeof addScoreCommandSchema>;
export type AddTeamFoulCommand = z.infer<typeof addTeamFoulCommandSchema>;
export type AddPlayerFoulCommand = z.infer<typeof addPlayerFoulCommandSchema>;
export type RecordPlayerTechnicalFoulCommand = z.infer<typeof recordPlayerTechnicalFoulCommandSchema>;
export type RecordHeadCoachTechnicalFoulCommand = z.infer<typeof recordHeadCoachTechnicalFoulCommandSchema>;
export type SetMatchHeadCoachDesignationCommand = z.infer<typeof setMatchHeadCoachDesignationCommandSchema>;
export type RecordAssistantCoachBenchTechnicalFoulCommand = z.infer<typeof recordAssistantCoachBenchTechnicalFoulCommandSchema>;
export type CreateMatchAssistantCoachDesignationCommand = z.infer<typeof createMatchAssistantCoachDesignationCommandSchema>;
export type GameClockStartCommand = z.infer<typeof gameClockStartCommandSchema>;
export type GameClockStopCommand = z.infer<typeof gameClockStopCommandSchema>;
export type GameClockSetCommand = z.infer<typeof gameClockSetCommandSchema>;
export type ShotClockResetCommand = z.infer<typeof shotClockResetCommandSchema>;
export type ShotClockSetCommand = z.infer<typeof shotClockSetCommandSchema>;
export type TimeoutGrantCommand = z.infer<typeof timeoutGrantCommandSchema>;
export type TimeoutEndCommand = z.infer<typeof timeoutEndCommandSchema>;
export type LifecycleCommand = z.infer<typeof lifecycleCommandSchema>;
export type TimeoutOpportunityFactCommand = z.infer<typeof timeoutOpportunityFactCommandSchema>;
export type TimeoutOpportunityCorrectionCommand = z.infer<typeof timeoutOpportunityCorrectionCommandSchema>;
export type CorrectionRequestPayload = z.infer<typeof correctionRequestPayloadSchema>;
export type ApplyScoreCorrectionPayload = z.infer<typeof applyScoreCorrectionPayloadSchema>;
export type RejectCorrectionPayload = z.infer<typeof rejectCorrectionPayloadSchema>;
export type CorrectionRequestCommand = z.infer<typeof correctionRequestCommandSchema>;
export type ApplyScoreCorrectionCommand = z.infer<typeof applyScoreCorrectionCommandSchema>;
export type RejectCorrectionCommand = z.infer<typeof rejectCorrectionCommandSchema>;
export type AlphaCorrectionKind = z.infer<typeof alphaCorrectionKindSchema>;
export type AlphaCorrectionCommand = z.infer<typeof alphaCorrectionCommandSchema>;
export type EligibleCorrectionEventsQuery = z.infer<typeof eligibleCorrectionEventsQuerySchema>;
export type CommandResultStatus = z.infer<typeof commandResultStatusSchema>;
export type RealtimeView = z.infer<typeof realtimeViewSchema>;
export type MatchJoinPayload = z.infer<typeof matchJoinPayloadSchema>;
export type ConfirmRosterReadinessCommand = z.infer<typeof confirmRosterReadinessCommandSchema>;

export type MatchEventType =
  | "MATCH_STARTED"
  | "PERIOD_STARTED"
  | "PERIOD_ENDED"
  | "OVERTIME_STARTED"
  | "MATCH_FINISHED"
  | "SCORE_ADDED"
  | "TEAM_FOUL_ADDED"
  | "PLAYER_FOUL_ADDED"
  | "HEAD_COACH_TECHNICAL_FOUL_RECORDED"
  | "HEAD_COACH_TECHNICAL_FOUL_CORRECTED"
  | "BENCH_TECHNICAL_FOUL_RECORDED"
  | "BENCH_TECHNICAL_FOUL_CORRECTED"
  | "FREE_THROW_ENTITLEMENT_CREATED"
  | "PLAY_RESUMPTION_DECLARED"
  | "GAME_CLOCK_STARTED"
  | "GAME_CLOCK_STOPPED"
  | "GAME_CLOCK_SET"
  | "SHOT_CLOCK_RESET"
  | "SHOT_CLOCK_SET"
  | "TIMEOUT_GRANTED"
  | "TIMEOUT_ENDED"
  | "TEAM_TIMEOUT_GRANTED"
  | "TEAM_TIMEOUT_ENDED"
  | "TEAM_TIMEOUT_CORRECTED"
  | "CORRECTION_REQUESTED"
  | "SCORE_REMOVED_BY_CORRECTION"
  | "CORRECTION_APPLIED"
  | "CORRECTION_REJECTED"
  | "SCORE_CORRECTED"
  | "TEAM_FOUL_CORRECTED"
  | "PLAYER_FOUL_CORRECTED"
  | "TIMEOUT_CORRECTED"
  | "GAME_CLOCK_CORRECTED"
  | "SHOT_CLOCK_CORRECTED"
  | "TIMEOUT_OPPORTUNITY_FACT_RECORDED"
  | "TIMEOUT_OPPORTUNITY_CORRECTED"
  | "MATCH_ROSTER_BASELINE_IMPORTED"
  | "ROSTER_READINESS_CONFIRMED";

export const rosterBaselineImportSchema = z.object({
  teamSide: z.enum(["HOME", "AWAY"])
}).strict();
export type RosterBaselineImportRequest = z.infer<typeof rosterBaselineImportSchema>;
export type RosterBaselineVersion = { eventSeq: number; eventId: string; canonicalPayloadHash: string };
export type RosterBaselineReadiness = { status: "READY" | "NOT_READY" };
export type PublicRosterBaselineProjection = {
  teamSide: "HOME" | "AWAY";
  readiness: RosterBaselineReadiness;
  initialized: boolean;
  players: PublicRosterPlayer[];
};

export type RosterLineupMemberSnapshot = {
  playerId: string;
  teamId: string;
  displayNameSnapshot: string;
  jerseyNumberSnapshot: string | null;
  rosterStatus: "ACTIVE" | "BENCH" | "INACTIVE";
  isStarter: boolean;
  isCaptain: boolean;
  eligibilityStatus: "NOT_EVALUATED" | "POLICY_NOT_CONFIGURED";
};

export type RosterLineupSideProjection = {
  teamSide: "HOME" | "AWAY";
  matchTeamId: string | null;
  initialized: boolean;
  rosterVersion: RosterBaselineVersion | null;
  members: RosterLineupMemberSnapshot[];
  starterIds: string[];
  captainId: string | null;
  confirmation: {
    status: "NOT_CONFIRMED" | "CONFIRMED" | "STALE";
    rosterVersion: RosterBaselineVersion | null;
    eventId: string | null;
    eventSeq: number | null;
  };
  readiness: {
    dataReady: boolean;
    eligibilityVerified: false;
    eligibilityStatus: "POLICY_NOT_CONFIGURED";
    status: "EMPTY" | "MALFORMED_LEGACY_STATE" | "READY_NOT_CONFIRMED" | "POLICY_NOT_CONFIGURED";
    blockingReasons: string[];
    sourceAuthority?: RosterSourceAuthorityBoundary;
  };
};

export type RosterLineupProjection = {
  matchId: string;
  currentSeq: number;
  projectionVersion: "roster-lineup-v1";
  home: RosterLineupSideProjection;
  away: RosterLineupSideProjection;
  lockState: "OUT_OF_SCOPE";
  correctionState: "OUT_OF_SCOPE";
  updatedAt: string | null;
};

export type PublicRosterLineupProjection = {
  matchId: string;
  currentSeq: number;
  projectionVersion: "roster-lineup-public-v1";
  readiness: {
    home: { status: "READY" | "NOT_READY"; initialized: boolean };
    away: { status: "READY" | "NOT_READY"; initialized: boolean };
  };
};

export type RosterReadinessCommandResult = {
  status: "ACCEPTED" | "REJECTED" | "SYNC_REQUIRED";
  commandId: string;
  matchId: string;
  currentSeq: number;
  appendedEvents: Array<{ eventId: string; seqNo: number; eventType: "ROSTER_READINESS_CONFIRMED" }>;
  reasonCode: string | null;
  message: string | null;
  projection?: RosterLineupProjection;
};

export type CorrectionEligibleEvent = {
  seqNo: number;
  eventType: string;
  occurredAt: string;
  actorDisplayName: string | null;
  summary: string;
  eligible: boolean;
  ineligibleReason: string | null;
  correctionKind: AlphaCorrectionKind;
  currentValue: Record<string, unknown>;
  proposedCompensation: Record<string, unknown>;
};

export type CorrectionEligibleEventsResponse = {
  matchId: string;
  currentSeq: number;
  events: CorrectionEligibleEvent[];
};

export type AlphaCorrectionResponse = {
  ok: true;
  matchId: string;
  seqNo: number;
  eventType: MatchEventType;
  projection: ScoreboardProjection | null;
};

export type CommandResult = {
  status: CommandResultStatus;
  commandId: string;
  matchId: string;
  currentSeq: number;
  appendedEvents: Array<{
    eventId: string;
    seqNo: number;
    eventType: MatchEventType;
  }>;
  reasonCode: string | null;
  message: string | null;
  projection?: ScoreboardProjection | null;
};

export type ScoreboardProjection = {
 matchId: string;
 homeTeamId?: string | null;
 homeTeamName?: string | null;
 awayTeamId?: string | null;
 awayTeamName?: string | null;
 homeScore: number;
 awayScore: number;
 teamFouls: {
   home: number;
   away: number;
 };
 teamFoulsByPeriod?: Record<string, { home: number; away: number }>;
  playerFouls: Array<{
   playerId: string;
   teamSide: "HOME" | "AWAY";
   playerName: string | null;
   jerseyNumber: string | null;
   fouls: number;
   personalFouls: number;
   technicalFouls: number;
   totalTowardLimit: number;
  }>;
  /** Protected operator-only state. Public mappers must never serialize it. */
  headCoachTechnicals?: Array<{
    designationId: string;
    teamSide: "HOME" | "AWAY";
    displayNameSnapshot: string;
    coachTechnicalCount: number;
    benchTechnicalCount: number;
    disqualificationReviewRequired: boolean;
    disqualificationReviewReason: "TWO_COACH_TECHNICALS" | "THREE_BENCH_TECHNICALS" | "ONE_COACH_TWO_BENCH_TECHNICALS" | null;
  }>;
 timeouts?: {
   home: { used: number; remaining: number };
   away: { used: number; remaining: number };
 };
 timeoutsByHalf?: {
   firstHalf: { home: number; away: number };
   secondHalf: { home: number; away: number };
   overtime: { home: number; away: number };
 };
 activeTimeout?: {
   timeoutEventId: string;
   teamSide: "HOME" | "AWAY";
   grantedAtSeq: number;
   period: number;
   opportunitySourceEventId: string;
   opportunitySourceEventSeq: number;
   startedAt: string;
   durationMs: number;
   remainingMs: number;
   requestedBy: TimeoutRequestedBy;
 } | null;
 periodType?: "REGULATION" | "OVERTIME";
 regulationPeriods?: number;
 periodDurationMs?: number;
 overtimeDurationMs?: number;
 winnerSide?: "HOME" | "AWAY" | null;
 finalScore?: { home: number; away: number } | null;
 matchStartedAt?: string | null;
 matchFinishedAt?: string | null;
 currentPeriodStartedAt?: string | null;
 currentPeriodEndedAt?: string | null;
 period?: number;
 periodNumber: number;
 gameClockRemainingMs: number;
 shotClockRemainingMs: number | null;
 gameClock?: {
   remainingMs: number;
   running: boolean;
   lastStartedAt: string | null;
 };
 shotClock?: {
   remainingMs: number;
   running: boolean;
   lastStartedAt: string | null;
 };
 clockUpdatedAt?: string | null;
 serverTime?: string;
 status: "SCHEDULED" | "READY" | "LIVE" | "PERIOD_BREAK" | "OVERTIME" | "FINISHED" | "FINAL" | string;
 currentSeq: number;
 lastEventSeq?: number;
 updatedAt?: string | null;
 projectionVersion: "scoreboard-v1";
 displayTheme?: PublicDisplayTheme | null;
};

export type PublicRecentAction =
  | {
      kind: "SCORE";
      teamSide: "HOME" | "AWAY";
      points: 1 | 2 | 3;
    }
  | {
      kind: "TEAM_FOUL";
      teamSide: "HOME" | "AWAY";
    }
  | {
      kind: "TIMEOUT";
      teamSide: "HOME" | "AWAY";
    }
  | {
      kind: "PERIOD";
      phase: "STARTED" | "ENDED";
      periodType: "REGULATION" | "OVERTIME";
      periodNumber: number;
    }
  | {
      kind: "GAME_STATUS";
      status: "STARTED" | "FINAL";
    };

export type PublicScoreboardProjection = {
  matchId: string;
  homeTeamName?: string | null;
  awayTeamName?: string | null;
  homeScore: number;
  awayScore: number;
  teamFouls: {
    home: number;
    away: number;
  };
  timeouts?: {
    home: { used: number; remaining: number };
    away: { used: number; remaining: number };
  };
  activeTimeout?: {
    teamSide: "HOME" | "AWAY";
    remainingMs: number;
  } | null;
  periodType?: "REGULATION" | "OVERTIME";
  periodNumber: number;
  gameClockRemainingMs: number;
  shotClockRemainingMs: number | null;
  gameClock?: {
    remainingMs: number;
    running: boolean;
    lastStartedAt: string | null;
  };
  shotClock?: {
    remainingMs: number;
    running: boolean;
    lastStartedAt: string | null;
  };
  serverTime?: string;
  status: ScoreboardProjection["status"];
  recentActions: PublicRecentAction[];
  finalScore?: { home: number; away: number } | null;
  displayTheme?: PublicDisplayTheme | null;
  matchMetadata?: PublicMatchMetadata;
};

export type PublicMatchMetadata = {
  roundLabel?: string;
  courtLabel?: string;
  venueLabel?: string;
  scheduledStart?: string;
};

export type MatchSyncResponse = {
  matchId: string;
  currentSeq: number;
  lastEventSeq: number;
  projection: ScoreboardProjection | null;
  missedEvents: unknown[];
  fullStateSyncRequired: boolean;
  serverTime: string;
  projectionVersion: "scoreboard-v1";
  connectionStatus: "ONLINE" | "OFFLINE" | string;
};

export type MatchSnapshotPayload = {
  matchId: string;
  lastEventSeq: number;
  publicScoreboard: PublicScoreboardProjection;
  serverTime: string;
};

export type PublicMatchSnapshotPayload = {
  matchId: string;
  publicScoreboard: PublicScoreboardProjection;
  serverTime: string;
};

export type ProjectionUpdatedPayload = {
  matchId: string;
  lastEventSeq: number;
  updatedAt: string;
  publicScoreboard: PublicScoreboardProjection;
};

export type PublicProjectionUpdatedPayload = {
  matchId: string;
  updatedAt: string;
  publicScoreboard: PublicScoreboardProjection;
};

export type RealtimeErrorPayload = {
  reasonCode: string;
  message: string;
  matchId?: string;
  serverTime: string;
};

/* --------------------------------------------------------------------------
   Phase 2 Finance, Donations & Sponsors Contracts
   -------------------------------------------------------------------------- */
export const financeEntryTypes = ["INCOME", "EXPENSE"] as const;
export type FinanceEntryType = (typeof financeEntryTypes)[number];

export const financeCategories = [
  "TEAM_FEE",
  "SPONSOR_FUND",
  "DONATION",
  "VENUE_RENTAL",
  "REFEREE_PAY",
  "EQUIPMENT",
  "OTHER"
] as const;
export type FinanceCategory = (typeof financeCategories)[number];

export const financeEntryStatuses = ["RECORDED", "APPROVED", "REJECTED"] as const;
export type FinanceEntryStatus = (typeof financeEntryStatuses)[number];

export const createFinanceEntrySchema = z.object({
  tournamentId: z.string().uuid().optional(),
  type: z.enum(financeEntryTypes),
  category: z.enum(financeCategories),
  amount: z.number().positive(),
  description: z.string().min(2).max(500),
  referenceSlipUrl: z.string().url().or(z.string().min(1)).optional(),
  note: z.string().max(500).optional()
});
export type CreateFinanceEntryInput = z.infer<typeof createFinanceEntrySchema>;

export const reviewFinanceEntrySchema = z.object({
  action: z.enum(["APPROVE", "REJECT"]),
  note: z.string().max(500).optional()
});
export type ReviewFinanceEntryInput = z.infer<typeof reviewFinanceEntrySchema>;

export const sponsorTiers = ["PLATINUM", "GOLD", "SILVER", "COMMUNITY"] as const;
export type SponsorTier = (typeof sponsorTiers)[number];

export const sponsorEmblemThemes = [
  "emblem-amber",
  "emblem-green",
  "emblem-cyan",
  "emblem-rose",
  "emblem-purple"
] as const;
export type SponsorEmblemTheme = (typeof sponsorEmblemThemes)[number];

export const sponsorStatuses = ["ACTIVE", "PENDING_APPROVAL", "ARCHIVED"] as const;
export type SponsorStatus = (typeof sponsorStatuses)[number];

export const createSponsorSchema = z.object({
  code: z.string().min(1).max(20),
  shortNameTh: z.string().min(2).max(100),
  shortNameEn: z.string().min(2).max(100),
  fullNameTh: z.string().min(2).max(200),
  fullNameEn: z.string().min(2).max(200),
  categoryTh: z.string().min(2).max(150),
  categoryEn: z.string().min(2).max(150),
  descTh: z.string().min(5).max(1000),
  descEn: z.string().min(5).max(1000),
  perkTh: z.string().max(250).optional(),
  perkEn: z.string().max(250).optional(),
  tier: z.enum(sponsorTiers).default("COMMUNITY"),
  icon: z.string().min(1).max(10).default("🏀"),
  logoUrl: z.string().url().or(z.string().min(1)).optional(),
  websiteUrl: z.string().url().optional(),
  emblemTheme: z.enum(sponsorEmblemThemes).default("emblem-green"),
  displayOrder: z.number().int().default(0)
});
export type CreateSponsorInput = z.infer<typeof createSponsorSchema>;

export const updateSponsorSchema = createSponsorSchema.partial().extend({
  status: z.enum(sponsorStatuses).optional()
});
export type UpdateSponsorInput = z.infer<typeof updateSponsorSchema>;

export const donationStatuses = ["PENDING_APPROVAL", "APPROVED", "REJECTED"] as const;
export type DonationStatus = (typeof donationStatuses)[number];

export const createDonationSchema = z.object({
  tournamentId: z.string().uuid().optional(),
  donorNameTh: z.string().min(2).max(150),
  donorNameEn: z.string().max(150).optional(),
  amount: z.number().positive(),
  purposeTh: z.string().min(2).max(250),
  purposeEn: z.string().max(250).optional(),
  messageTh: z.string().max(500).optional(),
  messageEn: z.string().max(500).optional(),
  slipUrl: z.string().url().or(z.string().min(1)).optional()
});
export type CreateDonationInput = z.infer<typeof createDonationSchema>;

export const reviewDonationSchema = z.object({
  action: z.enum(["APPROVE", "REJECT"]),
  note: z.string().max(500).optional()
});
export type ReviewDonationInput = z.infer<typeof reviewDonationSchema>;

/* --------------------------------------------------------------------------
   RM-13 Admin Tournament Dashboard Contracts
   -------------------------------------------------------------------------- */
export const updateTournamentStatusSchema = z
  .object({
    status: z.enum(["DRAFT", "ACTIVE", "COMPLETED", "ARCHIVED"]),
    reason: z.string().trim().min(3, "Reason must be at least 3 characters").max(500)
  })
  .strict();

export type UpdateTournamentStatusInput = z.infer<typeof updateTournamentStatusSchema>;

export type AdminTournamentAuditItem = {
  auditId: string;
  entityType: string;
  entityId: string;
  action: string;
  actorRole: string | null;
  reason: string | null;
  createdAt: string;
};

export type AdminTournamentOverviewResponse = {
  metrics: {
    totalTournaments: number;
    activeTournaments: number;
    draftTournaments: number;
    completedTournaments: number;
    totalMatches: number;
    liveMatches: number;
    scheduledMatches: number;
    finishedMatches: number;
    totalTeams: number;
    totalVenues: number;
    totalCourts: number;
  };
  tournaments: Array<{
    tournamentId: string;
    name: string;
    status: string;
    matchCount: number;
    liveMatchCount: number;
    finishedMatchCount: number;
  }>;
  recentAuditActivity: AdminTournamentAuditItem[];
  generatedAt: string;
};

/* --------------------------------------------------------------------------
   RM-14 Rule Profile Dashboard Contracts
   -------------------------------------------------------------------------- */
export const ruleProfileSourceStatuses = [
  "SOURCE_VERIFIED",
  "LOCAL_TRIAL_ONLY",
  "NEEDS_SOURCE"
] as const;
export type RuleProfileSourceStatus = (typeof ruleProfileSourceStatuses)[number];

export const createRuleProfileSchema = z
  .object({
    profileId: z
      .string()
      .trim()
      .min(3)
      .max(80)
      .regex(/^[A-Z0-9_.-]+$/, "Profile ID must use uppercase letters, numbers, _, ., or -"),
    version: z.string().trim().min(1).max(32),
    displayName: z.string().trim().min(2).max(160),
    sourceStatus: z.enum(ruleProfileSourceStatuses),
    sourceReference: z.string().trim().max(300).nullable().optional(),
    periodCount: z.number().int().min(1).max(12),
    periodSeconds: z.number().int().min(60).max(3600),
    shotClockSeconds: z.number().int().min(5).max(120),
    personalFoulLimit: z.number().int().min(1).max(99).nullable(),
    needsSourceNotices: z.array(z.string().trim().min(1).max(300)).max(10).optional().default([]),
    reason: z.string().trim().min(3, "Audit reason must be at least 3 characters").max(500)
  })
  .strict();

export type CreateRuleProfileInput = z.infer<typeof createRuleProfileSchema>;

export type RuleProfileSummary = {
  profileId: string;
  version: string;
  displayName: string;
  sourceStatus: RuleProfileSourceStatus;
  sourceReference: string | null;
  periodCount: number;
  periodSeconds: number;
  shotClockSeconds: number;
  personalFoulLimit: number | null;
  needsSourceNotices: string[];
  inUseMatchCount: number;
  immutable: boolean;
  builtIn: boolean;
  createdAt: string;
};

/* --------------------------------------------------------------------------
   RM-15 Global Audit Log Dashboard Contracts
   -------------------------------------------------------------------------- */
export const globalAuditLogQuerySchema = z.object({
  entityType: z.string().trim().max(120).optional(),
  entityId: z.string().trim().max(80).optional(),
  action: z.string().trim().max(120).optional(),
  actorRole: z.string().trim().max(80).optional(),
  hasReason: z
    .enum(["true", "false"])
    .transform((v) => v === "true")
    .optional(),
  search: z.string().trim().max(200).optional(),
  limit: z.coerce.number().int().min(1).max(200).optional().default(50),
  offset: z.coerce.number().int().min(0).optional().default(0)
});

export type GlobalAuditLogQuery = z.infer<typeof globalAuditLogQuerySchema>;

export type GlobalAuditLogEntry = {
  auditId: string;
  entityType: string;
  entityId: string;
  action: string;
  actorUserId: string;
  actorRole: string;
  deviceId: string;
  reason: string | null;
  correlationId: string;
  causationId: string | null;
  eventSeq: number | null;
  oldValue: unknown | null;
  newValue: unknown | null;
  createdAt: string;
};

export type GlobalAuditLogResponse = {
  rows: GlobalAuditLogEntry[];
  totalCount: number;
  limit: number;
  offset: number;
  summary: {
    totalRows: number;
    withReasonCount: number;
    missingReasonCount: number;
    correctionActionCount: number;
  };
  generatedAt: string;
};
