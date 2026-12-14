import { readFileSync } from "node:fs";
import { describe, expect, test } from "vitest";
import { buildMatchSummaryCsv, formatSummaryOutcomeLabel } from "../../apps/web/src/lib/summaryControl";

const appSource = readFileSync("apps/web/src/App.tsx", "utf8");
const publicSummarySource = readFileSync("apps/web/src/components/PublicMatchSummaryPage.tsx", "utf8");

describe("RM-11-P2 Match Summary Dashboard UI & Public Summary", () => {
  test("formats summary outcomes and generates deterministic CSV export", () => {
    expect(formatSummaryOutcomeLabel("HOME_WIN", "Tigers", "Sharks")).toBe("Tigers WIN");
    expect(formatSummaryOutcomeLabel("AWAY_WIN", "Tigers", "Sharks")).toBe("Sharks WIN");
    expect(formatSummaryOutcomeLabel("TIE", "Tigers", "Sharks")).toBe("TIE");
    expect(formatSummaryOutcomeLabel("IN_PROGRESS", "Tigers", "Sharks")).toBe("IN PROGRESS");

    const csv = buildMatchSummaryCsv({
      matchId: "m1",
      status: "FINAL",
      outcome: "HOME_WIN",
      periodNumber: 2,
      periodType: "REGULATION",
      currentSeq: 7,
      home: {
        teamId: "h1",
        teamName: "Tigers",
        score: 4,
        teamFouls: 1,
        timeoutsUsed: 0,
        timeoutsRemaining: 5,
        unattributedPoints: 0,
        players: [{ playerId: "p1", jerseyNumber: "7", displayName: "Narin", teamSide: "HOME", isStarter: true, isCaptain: true, status: "ACTIVE", points: 4, personalFouls: 1 }]
      },
      away: {
        teamId: "a1",
        teamName: "Sharks",
        score: 2,
        teamFouls: 0,
        timeoutsUsed: 0,
        timeoutsRemaining: 5,
        unattributedPoints: 0,
        players: []
      },
      periodBreakdown: [
        { periodNumber: 1, periodType: "REGULATION", label: "Q1", homePoints: 2, awayPoints: 2, homeFouls: 1, awayFouls: 0 }
      ],
      events: { total: 7, scoreEvents: 3, foulEvents: 1, timeoutEvents: 0, lifecycleEvents: 2, correctionEvents: 1 },
      generatedAt: "2026-07-01T10:20:00.000Z"
    });

    expect(csv).toContain("Final Score,FINAL,Tigers: 4,Sharks: 2,HOME_WIN");
    expect(csv).toContain("Period,Q1,2 pts (1 fouls),2 pts (0 fouls),REGULATION");
    expect(csv).toContain("Player,Tigers,#7 Narin,4 pts,1 fouls");
  });

  test("wires /public/match-summary/:matchId and enhanced MatchSummaryPage controls", () => {
    expect(appSource).toContain('return { name: "public-match-summary"');
    expect(appSource).toContain('case "public-match-summary":');
    expect(appSource).toContain("Export Summary CSV");
    expect(appSource).toContain("Score &amp; Fouls by Period");
    expect(publicSummarySource).toContain("api.getPublicMatchSummary(matchId)");
    expect(publicSummarySource).toContain("Summary Unavailable");
    expect(publicSummarySource).not.toContain("currentSeq");
    expect(publicSummarySource).not.toContain("correctionEvents");
  });
});
