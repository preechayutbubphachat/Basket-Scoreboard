import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, test } from "vitest";
import { ArenaPublicTournamentsPage } from "../../apps/web/src/components/ArenaPublicTournamentsPage";

describe("Pack 2: ArenaPublicTournamentsPage (/public/tournaments 100% Parity)", () => {
  test("renders breadcrumb, ระดับ 1, overview header, 4 KPI sparklines, ratio bar, filter/sort toolbar, Featured Matchup, 5 actions, and staff bar", () => {
    const html = renderToStaticMarkup(
      React.createElement(ArenaPublicTournamentsPage, {
        initialIsStaff: true,
        initialTournaments: [
          {
            tournamentId: "tour-final-1",
            name: "Thailand Championship 2026",
            season: "2026",
            status: "COMPLETED",
            matchCount: 8,
            liveMatchCount: 0,
            finishedMatchCount: 8
          }
        ],
        initialMatches: {
          "tour-final-1": {
            matchId: "m-spot-1",
            tournamentId: "tour-final-1",
            status: "FINAL",
            homeTeamName: "Bangkok Titans",
            awayTeamName: "Chiang Mai Hawks",
            homeScore: 92,
            awayScore: 84,
            courtLabel: "Court A",
            venueLabel: "Main Arena"
          }
        }
      })
    );

    // Breadcrumb & level badge
    expect(html).toContain("ระดับ 1");
    expect(html).toContain("กลับไป หน้าแรก");

    // Overview card & controls
    expect(html).toContain("ศูนย์รายการแข่งขันและทัวร์นาเมนต์");
    expect(html).toContain("รีเฟรช");
    expect(html).toContain("ตารางคะแนนรวม");

    // 4 KPI cards with sparklines & ratio bar
    expect(html).toContain("cc-sparkline");
    expect(html).toContain("motion-sparkline");
    expect(html).toContain("สัดส่วนสถานะการแข่งขันทั้งหมด");

    // Filter tabs & sort dropdown
    expect(html).toContain("เรียงตามสถานะ");
    expect(html).toContain("ทั้งหมด");

    // Tournament card: localized Thai status, Featured Matchup, 5 actions, staff bar
    expect(html).toContain("Thailand Championship 2026");
    expect(html).toContain("เสร็จสิ้น");
    expect(html).toContain("mender-match-spotlight");
    expect(html).toContain("Bangkok Titans");
    expect(html).toContain("Chiang Mai Hawks");
    expect(html).toContain("จอสด 16:9");
    expect(html).toContain("โปรแกรม");
    expect(html).toContain("ตารางคะแนน");
    expect(html).toContain("ข้อมูลย่อ");
    expect(html).toContain("สรุปผลแชมป์ &amp; MVP");
    expect(html).toContain("โหมดเจ้าหน้าที่และผู้ดูแล");
  });

  test("hides staff operator bar for anonymous public visitors", () => {
    const html = renderToStaticMarkup(
      React.createElement(ArenaPublicTournamentsPage, {
        initialIsStaff: false,
        initialTournaments: [
          {
            tournamentId: "tour-pub-1",
            name: "Public Open Cup",
            status: "ACTIVE",
            matchCount: 4,
            liveMatchCount: 1,
            finishedMatchCount: 1
          }
        ]
      })
    );

    expect(html).toContain("Public Open Cup");
    expect(html).not.toContain("โหมดเจ้าหน้าที่และผู้ดูแล");
  });
});
