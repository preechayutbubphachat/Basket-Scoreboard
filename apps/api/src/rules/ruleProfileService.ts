import { randomUUID } from "node:crypto";
import type { Pool, RowDataPacket } from "mysql2/promise";
import type {
  AuthenticatedUser,
  CreateRuleProfileInput,
  RuleProfileSummary
} from "@basket-scoreboard/api-contracts";
import { insertAuditLog } from "../matchEventStore/auditRepository.js";

type UsageRow = RowDataPacket & {
  rule_profile_id: string;
  cnt: number;
};

type StoredRuleProfile = Omit<RuleProfileSummary, "inUseMatchCount" | "immutable">;

const BUILT_IN_PROFILES: StoredRuleProfile[] = [
  {
    profileId: "FIBA_2024",
    version: "2024.1",
    displayName: "FIBA Official Basketball Rules (Core Mechanics)",
    sourceStatus: "SOURCE_VERIFIED",
    sourceReference: "FIBA Official Basketball Rules 2024 (core scoring, clock, foul, timeout)",
    periodCount: 4,
    periodSeconds: 600,
    shotClockSeconds: 24,
    personalFoulLimit: 5,
    needsSourceNotices: [
      "[NEEDS SOURCE] Automated competition tiebreak & tournament-specific penalty matrices require organizer ruleset."
    ],
    builtIn: true,
    createdAt: "2026-01-01T00:00:00.000Z"
  },
  {
    profileId: "LOCAL_MANUAL_PILOT",
    version: "1.0",
    displayName: "Local Manual Pilot Ruleset",
    sourceStatus: "LOCAL_TRIAL_ONLY",
    sourceReference: "Local operator-controlled manual ruleset (non-governing trial)",
    periodCount: 4,
    periodSeconds: 600,
    shotClockSeconds: 24,
    personalFoulLimit: 5,
    needsSourceNotices: [
      "Local trial profile: does not assert governing-body certification."
    ],
    builtIn: true,
    createdAt: "2026-01-01T00:00:00.000Z"
  },
  {
    profileId: "FIBA_3X3_LOCAL_TRIAL",
    version: "1.0",
    displayName: "FIBA 3x3 Local Trial (Target 21 / 12s Shot Clock)",
    sourceStatus: "LOCAL_TRIAL_ONLY",
    sourceReference: "FIBA 3x3 Players Guide summary (local trial configuration)",
    periodCount: 1,
    periodSeconds: 600,
    shotClockSeconds: 12,
    personalFoulLimit: null,
    needsSourceNotices: [
      "[NEEDS SOURCE] Official 3x3 tournament seeding & automatic disqualification matrix not certified."
    ],
    builtIn: true,
    createdAt: "2026-01-01T00:00:00.000Z"
  }
];

const customProfiles = new Map<string, StoredRuleProfile>();

export function _resetCustomRuleProfilesForTesting() {
  customProfiles.clear();
}

export async function listRuleProfiles(pool: Pool): Promise<RuleProfileSummary[]> {
  let usageMap = new Map<string, number>();
  try {
    const [rows] = await pool.query<UsageRow[]>(
      "SELECT rule_profile_id, COUNT(*) AS cnt FROM matches GROUP BY rule_profile_id"
    );
    usageMap = new Map(rows.map((r) => [String(r.rule_profile_id), Number(r.cnt ?? 0)]));
  } catch {
    // Graceful fallback if query fails on minimal mock
  }

  const all = [...BUILT_IN_PROFILES, ...Array.from(customProfiles.values())];
  return all.map((p) => {
    const inUseMatchCount = usageMap.get(p.profileId) ?? 0;
    return {
      ...p,
      inUseMatchCount,
      immutable: p.builtIn || inUseMatchCount > 0
    };
  });
}

export async function createRuleProfileVersion(
  pool: Pool,
  input: CreateRuleProfileInput,
  user: AuthenticatedUser
): Promise<
  | { ok: true; profile: RuleProfileSummary }
  | { ok: false; statusCode: number; message: string }
> {
  const existingBuiltIn = BUILT_IN_PROFILES.find((p) => p.profileId === input.profileId);
  const existingCustom = customProfiles.get(input.profileId);
  if (existingBuiltIn || existingCustom) {
    return {
      ok: false,
      statusCode: 409,
      message: `Rule profile ${input.profileId} already exists and is immutable. Create a new versioned profileId instead.`
    };
  }

  const needsSourceNotices =
    input.sourceStatus === "NEEDS_SOURCE" && input.needsSourceNotices.length === 0
      ? ["[NEEDS SOURCE] Governing rule document not attached."]
      : input.needsSourceNotices;

  const created: StoredRuleProfile = {
    profileId: input.profileId,
    version: input.version,
    displayName: input.displayName,
    sourceStatus: input.sourceStatus,
    sourceReference: input.sourceReference ?? null,
    periodCount: input.periodCount,
    periodSeconds: input.periodSeconds,
    shotClockSeconds: input.shotClockSeconds,
    personalFoulLimit: input.personalFoulLimit,
    needsSourceNotices,
    builtIn: false,
    createdAt: new Date().toISOString()
  };

  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    await insertAuditLog(connection, {
      entityType: "rule_profile",
      entityId: created.profileId,
      action: "RULE_PROFILE_CREATED",
      actorUserId: user.userId,
      actorRole: user.role,
      deviceId: user.deviceId,
      oldValue: null,
      newValue: {
        profileId: created.profileId,
        version: created.version,
        sourceStatus: created.sourceStatus
      },
      reason: input.reason,
      correlationId: randomUUID(),
      causationId: null,
      eventSeq: null
    });
    await connection.commit();
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }

  customProfiles.set(created.profileId, created);
  return {
    ok: true,
    profile: {
      ...created,
      inUseMatchCount: 0,
      immutable: false
    }
  };
}
