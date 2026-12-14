import type {
  MatchSummaryOutcome,
  MatchSummaryPlayer,
  MatchSummaryResponse,
  MatchSummaryTeam
} from "@basket-scoreboard/api-contracts";

export function getSummaryTeamTotals(team: MatchSummaryTeam) {
  return [
    { label: "Score", value: String(team.score) },
    { label: "Team fouls", value: String(team.teamFouls) },
    { label: "Timeouts", value: `${team.timeoutsUsed} used / ${team.timeoutsRemaining} remaining` },
    { label: "Unattributed points", value: String(team.unattributedPoints) }
  ];
}

export function buildSummaryPlayerLabels(player: Pick<MatchSummaryPlayer, "isStarter" | "isCaptain">) {
  const labels: string[] = [];
  if (player.isStarter) labels.push("STARTER");
  if (player.isCaptain) labels.push("CAPTAIN");
  return labels;
}

export function formatSummaryOutcomeLabel(
  outcome: MatchSummaryOutcome | undefined,
  homeTeamName: string,
  awayTeamName: string
) {
  if (outcome === "HOME_WIN") return `${homeTeamName} WIN`;
  if (outcome === "AWAY_WIN") return `${awayTeamName} WIN`;
  if (outcome === "TIE") return "TIE";
  return "IN PROGRESS";
}

function escapeCsvCell(value: string | number) {
  const text = String(value);
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

export function buildMatchSummaryCsv(summary: MatchSummaryResponse) {
  const lines: string[] = [
    ["Section", "Team/Period", "Home", "Away", "Notes"].map(escapeCsvCell).join(","),
    ["Final Score", summary.status, `${summary.home.teamName}: ${summary.home.score}`, `${summary.away.teamName}: ${summary.away.score}`, summary.outcome ?? "IN_PROGRESS"].map(escapeCsvCell).join(",")
  ];

  for (const period of summary.periodBreakdown ?? []) {
    lines.push(
      ["Period", period.label, `${period.homePoints} pts (${period.homeFouls} fouls)`, `${period.awayPoints} pts (${period.awayFouls} fouls)`, period.periodType]
        .map(escapeCsvCell)
        .join(",")
    );
  }

  for (const side of [summary.home, summary.away]) {
    for (const player of side.players) {
      lines.push(
        ["Player", side.teamName, player.jerseyNumber ? `#${player.jerseyNumber} ${player.displayName}` : player.displayName, `${player.points} pts`, `${player.personalFouls} fouls`]
          .map(escapeCsvCell)
          .join(",")
      );
    }
  }

  return lines.join("\n");
}

export function hasSummaryMutationControls() {
  return false;
}
