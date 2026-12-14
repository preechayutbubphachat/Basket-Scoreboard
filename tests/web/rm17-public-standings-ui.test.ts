import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import {
  ArenaTournamentStandingsPage,
  formatStandingsWinPct
} from "../../apps/web/src/components/ArenaTournamentStandingsPage";

describe("RM-17 Public Standings Dashboard UI", () => {
  it("renders summary KPIs, provisional NEEDS SOURCE notice, win%, recent form, and tie status", () => {
    const html = renderToStaticMarkup(
      React.createElement(ArenaTournamentStandingsPage, {
        tournamentId: "tour-1",
        initialTournaments: [
          { tournamentId: "tour-1", name: "Thailand Cup 2026", status: "ACTIVE", matchCount: 4 }
        ],
        initialData: {
          tournamentId: "tour-1",
          tournamentName: "Thailand Cup 2026",
          isOfficial: false,
          rulesNotice: "[NEEDS SOURCE] Missing governing document: official tournament standings and tiebreak rules.",
          summary: {
            teamCount: 2,
            finishedMatchCount: 2,
            excludedMatchCount: 1
          },
          rows: [
            {
              rank: 1,
              teamId: "team-a",
              teamName: "Alpha Hoops",
              played: 2,
              wins: 2,
              losses: 0,
              winPct: 1,
              pointsFor: 160,
              pointsAgainst: 130,
              pointDifferential: 30,
              recentForm: ["W", "W"],
              tieStatus: "CLEAR"
            },
            {
              rank: 2,
              teamId: "team-b",
              teamName: "Beta Flyers",
              played: 2,
              wins: 1,
              losses: 1,
              winPct: 0.5,
              pointsFor: 140,
              pointsAgainst: 140,
              pointDifferential: 0,
              recentForm: ["W", "L"],
              tieStatus: "TIE_UNRESOLVED"
            }
          ]
        }
      })
    );

    expect(html).toContain("Thailand Cup 2026");
    expect(html).toContain("[NEEDS SOURCE]");
    expect(html).toContain("Alpha Hoops");
    expect(html).toContain("100.0%");
    expect(html).toContain("W-W");
    expect(html).toContain("Beta Flyers");
    expect(html).toContain("50.0%");
    expect(html).toContain("W-L");
    expect(html).toContain("รอตัดสินแต้มเท่า");
  });

  it("renders safe empty state with browse link when no rows exist", () => {
    const html = renderToStaticMarkup(
      React.createElement(ArenaTournamentStandingsPage, {
        tournamentId: "tour-empty",
        initialTournaments: [],
        initialData: {
          tournamentId: "tour-empty",
          tournamentName: "Empty Cup",
          isOfficial: false,
          rows: []
        }
      })
    );

    expect(html).toContain("Empty Cup");
    expect(html).toContain("/public/tournaments");
    expect(formatStandingsWinPct({
      teamId: "t1",
      teamName: "Zero",
      played: 0,
      wins: 0,
      losses: 0,
      pointsFor: 0,
      pointsAgainst: 0,
      pointDifferential: 0,
      winPct: null
    })).toBe("—");
  });
});
