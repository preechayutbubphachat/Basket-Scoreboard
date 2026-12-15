import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, test } from "vitest";
import { ArenaScoreHomePage } from "../../apps/web/src/components/ArenaScoreHomePage";

describe("Chunk B: ArenaScoreHomePage Complete 7 Hero Tabs SSR", () => {
  test("renders announcements tab (ประกาศสนาม) with FIBA court bulletins and 16:9 / schedule CTAs", () => {
    const html = renderToStaticMarkup(
      React.createElement(ArenaScoreHomePage, {
        initialTab: "announcements"
      })
    );

    expect(html).toContain("ประกาศสนาม");
    expect(html).toContain("zenyvo-announcements-grid");
    expect(html).toContain("เปิดระบบกระดานคะแนนดิจิทัล FIBA Arena 2026");
    expect(html).toContain("สนามหลัก • Court A");
    expect(html).toContain("/public/tournaments");
  });

  test("renders sponsors tab (ผู้สนับสนุน & ร้านค้า) with tier cards from initialSponsors", () => {
    const html = renderToStaticMarkup(
      React.createElement(ArenaScoreHomePage, {
        initialTab: "sponsors",
        initialSponsors: [
          {
            id: "sp-1",
            code: "AS-PLAT",
            shortNameTh: "ProHoops",
            shortNameEn: "ProHoops",
            fullNameTh: "ProHoops Official Gear",
            fullNameEn: "ProHoops Official Gear",
            categoryTh: "อุปกรณ์กีฬา",
            categoryEn: "Sports Gear",
            descTh: "ลูกบาสเกตบอลและรองเท้ามาตรฐานการแข่งขัน",
            descEn: "Official match balls and court footwear",
            perkTh: "ส่วนลดนักกีฬา 15%",
            tier: "Platinum",
            href: "/sponsors"
          }
        ]
      })
    );

    expect(html).toContain("ผู้สนับสนุน");
    expect(html).toContain("zenyvo-sponsors-grid");
    expect(html).toContain("ProHoops Official Gear");
    expect(html).toContain("Platinum");
  });

  test("renders donors tab (ทำเนียบผู้บริจาค) with youth fund banner and donor cards from initialDonors", () => {
    const html = renderToStaticMarkup(
      React.createElement(ArenaScoreHomePage, {
        initialTab: "donors",
        initialDonors: [
          {
            id: "dn-1",
            donorNameTh: "ชมรมศิษย์เก่าบาสเกตบอล",
            donorNameEn: "Basketball Alumni Club",
            amount: 25000,
            purposeTh: "กองทุนอุปกรณ์สนามเยาวชน",
            purposeEn: "Youth Court Equipment Fund",
            tierLabelTh: "ผู้สนับสนุนหลัก",
            status: "VERIFIED"
          }
        ]
      })
    );

    expect(html).toContain("ทำเนียบผู้บริจาค");
    expect(html).toContain("zenyvo-donors-campaign-banner");
    expect(html).toContain("zenyvo-donors-grid");
    expect(html).toContain("ชมรมศิษย์เก่าบาสเกตบอล");
    expect(html).toContain("25,000");
  });

  test("renders finished tab (แมตช์ที่จบแล้ว) filtering finished matches with /public/match-summary/:id link", () => {
    const html = renderToStaticMarkup(
      React.createElement(ArenaScoreHomePage, {
        initialTab: "finished",
        initialMatches: [
          {
            matchId: "m-fin-1",
            tournamentName: "Thailand Cup 2026",
            status: "FINISHED",
            homeTeamName: "Bangkok Titans",
            awayTeamName: "Chiang Mai Hawks",
            homeScore: 88,
            awayScore: 79,
            courtName: "Court A"
          },
          {
            matchId: "m-sched-2",
            tournamentName: "Thailand Cup 2026",
            status: "SCHEDULED",
            homeTeamName: "Phuket Sharks",
            awayTeamName: "Korat Kings",
            courtName: "Court B"
          }
        ]
      })
    );

    expect(html).toContain("แมตช์ที่จบแล้ว");
    expect(html).toContain("cc-match-card");
    expect(html).toContain("Bangkok Titans");
    expect(html).toContain("Chiang Mai Hawks");
    expect(html).toContain("/public/match-summary/m-fin-1");
    expect(html).not.toContain("Phuket Sharks");
  });
});
