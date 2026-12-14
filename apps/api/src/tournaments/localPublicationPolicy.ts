import { createHash } from "node:crypto";

export type LocalPublicationMatchSnapshot = {
  matchId: string;
  ruleProfileId: string | null;
  homeTeamId: string | null;
  awayTeamId: string | null;
  homeName: string | null;
  awayName: string | null;
  status: string | null;
  homeScore: number | null;
  awayScore: number | null;
  projectionSeq: number | null;
  streamSeq: number | null;
};

export function validateLocalPublication(
  tournamentStatus: string,
  matches: LocalPublicationMatchSnapshot[]
): string | null {
  if (tournamentStatus !== "COMPLETED") {
    return "Complete the tournament before publishing.";
  }
  if (!matches.length) {
    return "A result requires at least one completed match.";
  }
  for (const match of matches) {
    if (
      match.ruleProfileId !== "LOCAL_MANUAL_PILOT" ||
      !match.homeTeamId ||
      !match.awayTeamId ||
      match.homeTeamId === match.awayTeamId ||
      !match.homeName ||
      !match.awayName
    ) {
      return "A match is not a valid local match.";
    }
    if (match.status !== "FINISHED") {
      return "A match is unfinished, under review, or has an unsupported FINAL state.";
    }
    if (
      !Number.isSafeInteger(match.projectionSeq) ||
      !Number.isSafeInteger(match.streamSeq) ||
      match.projectionSeq !== match.streamSeq
    ) {
      return "A match is not synchronized.";
    }
    if (
      !Number.isSafeInteger(match.homeScore) ||
      !Number.isSafeInteger(match.awayScore) ||
      (match.homeScore as number) < 0 ||
      (match.awayScore as number) < 0 ||
      match.homeScore === match.awayScore
    ) {
      return "A match has an invalid or unresolved result.";
    }
  }
  return null;
}

export function localPublicationFingerprint(
  rules: unknown,
  matches: LocalPublicationMatchSnapshot[]
): string {
  const ordered = [...matches].sort((a, b) => a.matchId.localeCompare(b.matchId));
  return createHash("sha256").update(JSON.stringify({ rules, matches: ordered })).digest("hex");
}
