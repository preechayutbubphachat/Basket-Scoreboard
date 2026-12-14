import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import {
  ArenaTournamentSchedulePage,
  formatPublicPeriodBadge,
  formatPublicScheduleTime,
  formatPublicScheduleVenue,
  shouldDisplayPublicScore
} from "../../apps/web/src/components/ArenaTournamentSchedulePage";

describe("RM-16 Public Schedule Dashboard UI", () => {
  it("renders Time TBD, Venue TBD, no fake score on SCHEDULED, and real scores on LIVE/FINAL", () => {
    const html = renderToStaticMarkup(
      React.createElement(ArenaTournamentSchedulePage, {
        tournamentId: "tour-1",
        initialData: {
          tournament: {
            tournamentId: "tour-1",
            name: "Bangkok Open 2026",
            status: "ACTIVE"
          },
          matches: [
            {
              matchId: "m-scheduled",
              roundLabel: "R1-G2",
              status: "SCHEDULED",
              scheduledAt: null,
              homeTeamName: "Phuket Sharks",
              awayTeamName: "Korat Eagles",
              homeScore: 0,
              awayScore: 0,
              courtLabel: null,
              venueLabel: null
            },
            {
              matchId: "m-live",
              roundLabel: "R1-G1",
              status: "LIVE",
              scheduledAt: "2026-12-14T10:00:00.000Z",
              homeTeamName: "Bangkok Lions",
              awayTeamName: "Chiang Mai Tigers",
              homeScore: 44,
              awayScore: 39,
              periodNumber: 3,
              periodType: "REGULATION",
              courtLabel: "Court A",
              venueLabel: "Main Arena"
            },
            {
              matchId: "m-final",
              roundLabel: "FINAL",
              status: "FINAL",
              scheduledAt: "2026-12-14T08:00:00.000Z",
              homeTeamName: "Bangkok Lions",
              awayTeamName: "Phuket Sharks",
              homeScore: 81,
              awayScore: 76,
              courtLabel: "Court B",
              venueLabel: "Main Arena"
            }
          ],
          publicScheduleMeta: {
            totalMatches: 3,
            filteredMatches: 3,
            availableCourts: ["Court A", "Court B"]
          }
        }
      })
    );

    // Scheduled match: no fake 0 — 0 score, shows "vs", Time TBD, Venue TBD
    expect(html).toContain("Phuket Sharks vs Korat Eagles");
    expect(html).not.toContain("Phuket Sharks 0 — 0 Korat Eagles");
    expect(html).toContain("Time TBD");
    expect(html).toContain("Venue TBD");

    // Live match: real score + period badge + venue/court
    expect(html).toContain("Bangkok Lions 44 — 39 Chiang Mai Tigers");
    expect(html).toContain("LIVE • Q3");
    expect(html).toContain("Main Arena • Court A");

    // Final match: real score + public summary link
    expect(html).toContain("Bangkok Lions 81 — 76 Phuket Sharks");
    expect(html).toContain("/public/match-summary/m-final");
  });

  it("renders a safe empty state when a tournament has no published fixtures", () => {
    const html = renderToStaticMarkup(
      React.createElement(ArenaTournamentSchedulePage, {
        tournamentId: "tour-empty",
        initialData: {
          tournament: {
            tournamentId: "tour-empty",
            name: "Empty Cup",
            status: "ACTIVE"
          },
          matches: []
        }
      })
    );

    expect(html).toContain("Empty Cup");
    expect(html).toContain("ยังไม่มีโปรแกรมการแข่งขันที่เผยแพร่สำหรับทัวร์นาเมนต์นี้");
  });

  it("evaluates pure public schedule formatting helpers accurately", () => {
    expect(shouldDisplayPublicScore("SCHEDULED")).toBe(false);
    expect(shouldDisplayPublicScore("READY")).toBe(false);
    expect(shouldDisplayPublicScore("LIVE")).toBe(true);
    expect(shouldDisplayPublicScore("FINAL")).toBe(true);

    expect(formatPublicScheduleTime(null, "en")).toBe("Time TBD");
    expect(formatPublicScheduleVenue({ matchId: "1", status: "SCHEDULED" }, "en")).toBe("Venue TBD");
    expect(
      formatPublicPeriodBadge({ matchId: "1", status: "LIVE", periodNumber: 5, periodType: "OVERTIME" })
    ).toBe("OT1");
    expect(formatPublicPeriodBadge({ matchId: "1", status: "SCHEDULED", periodNumber: 1 })).toBeNull();
  });
});
