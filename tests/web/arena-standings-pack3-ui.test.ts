import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, test } from "vitest";
import { ArenaTournamentStandingsPage } from "../../apps/web/src/components/ArenaTournamentStandingsPage";

const SAMPLE_STANDINGS_PROPS = {
  tournamentId: "tour-pack3",
  initialTournaments: [
    { tournamentId: "tour-pack3", name: "FIBA Finals 2026", status: "COMPLETED", matchCount: 4 }
  ],
  initialData: {
    tournamentId: "tour-pack3",
    tournamentName: "FIBA Finals 2026",
    isOfficial: false,
    rulesNotice: "[NEEDS SOURCE] Provisional standings notice",
    summary: {
      teamCount: 2,
      finishedMatchCount: 2,
      excludedMatchCount: 0
    },
    rows: [
      {
        rank: 1,
        teamId: "t-champ",
        teamName: "Bangkok Titans",
        played: 2,
        wins: 2,
        losses: 0,
        winPct: 1,
        pointsFor: 184,
        pointsAgainst: 142,
        pointDifferential: 42,
        recentForm: ["W", "W"],
        tieStatus: "CLEAR" as const
      },
      {
        rank: 2,
        teamId: "t-runner",
        teamName: "Chiang Mai Hawks",
        played: 2,
        wins: 1,
        losses: 1,
        winPct: 0.5,
        pointsFor: 150,
        pointsAgainst: 160,
        pointDifferential: -10,
        recentForm: ["W", "L"],
        tieStatus: "CLEAR" as const
      }
    ]
  }
};

describe("Pack 3: ArenaTournamentStandingsPage (/public/standings 100% Parity)", () => {
  test("renders breadcrumb, ระดับ 1, 4 KPI sparklines, Gold Champion/MVP banner, all 5 view tabs, and คะแนน (PTS) column", () => {
    const html = renderToStaticMarkup(
      React.createElement(ArenaTournamentStandingsPage, {
        ...SAMPLE_STANDINGS_PROPS,
        initialView: "overall"
      })
    );

    // Breadcrumb & level badge
    expect(html).toContain("ระดับ 1");
    expect(html).toContain("กลับไป หน้าแรก");

    // 4 KPI cards with sparklines
    expect(html).toContain("ทีมเข้าแข่งขัน");
    expect(html).toContain("นัดที่นับผลแล้ว");
    expect(html).toContain("ชนะสูงสุด (จ่าฝูง)");
    expect(html).toContain("ผลต่างแต้มสูงสุด");
    expect(html).toContain("cc-sparkline");
    expect(html).toContain("motion-sparkline");

    // Gold Champion / Runner-up banner
    expect(html).toContain("เปิดหน้าสรุปผลแชมป์ &amp; รางวัล MVP");

    // All 5 view tabs
    expect(html).toContain("สรุปผลแชมป์ &amp; รางวัล");
    expect(html).toContain("ตารางคะแนนรวม");
    expect(html).toContain("ในบ้าน (Home)");
    expect(html).toContain("นอกบ้าน (Away)");
    expect(html).toContain("พบกันหมด (H2H)");

    // Table columns & Win% meter
    expect(html).toContain("คะแนน (PTS)");
    expect(html).toContain("เหย้า / เยือน");
    expect(html).toContain("cc-table-stack");
    expect(html).toContain("cc-meter");
    expect(html).toContain("Bangkok Titans");
    expect(html).toContain("Chiang Mai Hawks");
  });

  test("renders initialView=awards with real Champion/Runner-up/Offense/Defense summary from rows", () => {
    const html = renderToStaticMarkup(
      React.createElement(ArenaTournamentStandingsPage, {
        ...SAMPLE_STANDINGS_PROPS,
        initialView: "awards"
      })
    );

    expect(html).toContain("Bangkok Titans");
    expect(html).toContain("Chiang Mai Hawks");
    expect(html).toContain("184");
    expect(html).toContain("142");
  });

  test("renders initialView=h2h cleanly with participating teams", () => {
    const html = renderToStaticMarkup(
      React.createElement(ArenaTournamentStandingsPage, {
        ...SAMPLE_STANDINGS_PROPS,
        initialView: "h2h"
      })
    );

    expect(html).toContain("พบกันหมด (H2H)");
    expect(html).toContain("Bangkok Titans");
    expect(html).toContain("Chiang Mai Hawks");
  });
});
