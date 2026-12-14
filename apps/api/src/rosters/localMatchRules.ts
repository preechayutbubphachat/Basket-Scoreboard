import type { Pool, PoolConnection, RowDataPacket } from "mysql2/promise";
import { localManualRulesSchema, type LocalManualRules } from "@basket-scoreboard/api-contracts";
import { canUseLocalManualRoster } from "./localManualRoster.js";

type Queryable = Pick<Pool | PoolConnection, "query">;

export function canImportLocalRulesRoster(
  profile: string,
  rules: unknown,
  env: Record<string, string | undefined> = process.env
): boolean {
  return (
    profile === "LOCAL_MANUAL_PILOT" &&
    env.LOCAL_MANUAL_EXPERIMENTAL_RULES === "true" &&
    canUseLocalManualRoster(env, { smokeTest: true }) &&
    localManualRulesSchema.safeParse(rules).success
  );
}

export async function getLocalMatchRules(
  connection: Queryable,
  matchId: string,
  env: Record<string, string | undefined> = process.env
): Promise<LocalManualRules | null> {
  if (!canUseLocalManualRoster(env, { smokeTest: true })) return null;
  const [rows] = await connection.query<RowDataPacket[]>(
    "SELECT metadata FROM matches WHERE match_id = ?",
    [matchId]
  );
  if (!rows[0]) throw new Error("Match not found while reading local rules");
  const metadata =
    typeof rows[0].metadata === "string" ? JSON.parse(rows[0].metadata) : rows[0].metadata;
  if (!metadata || typeof metadata !== "object" || !("localManualRules" in metadata)) return null;
  return localManualRulesSchema.parse((metadata as { localManualRules: unknown }).localManualRules);
}

export async function getLocalMatchStarterCount(
  connection: Queryable,
  matchId: string,
  env: Record<string, string | undefined> = process.env
): Promise<number> {
  const localCount = (await getLocalMatchRules(connection, matchId, env))?.playersPerTeam;
  if (localCount) return localCount;
  const [rows] = await connection.query<RowDataPacket[]>(
    "SELECT t.metadata AS tournament_metadata FROM matches m LEFT JOIN tournaments t ON t.tournament_id = m.tournament_id WHERE m.match_id = ?",
    [matchId]
  );
  const metadata = rows[0]?.tournament_metadata;
  const parsed = typeof metadata === "string" ? JSON.parse(metadata) : metadata;
  const gameType =
    parsed && typeof parsed === "object" && "formatConfig" in parsed
      ? (parsed as { formatConfig?: { gameType?: string } }).formatConfig?.gameType
      : null;
  return gameType === "3x3" ? 3 : gameType === "1v1" ? 1 : 5;
}
