import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, test } from "vitest";
import { ArenaHomeLowerSections } from "../../apps/web/src/components/ArenaHomeLowerSections";
import { ArenaScoreHomePage } from "../../apps/web/src/components/ArenaScoreHomePage";

describe("Pack 1: ArenaHomeLowerSections & Home 100% Parity", () => {
  test("ArenaHomeLowerSections SSR renders all 6 lower Home sections cleanly", () => {
    const html = renderToStaticMarkup(
      React.createElement(ArenaHomeLowerSections, { lang: "th" })
    );

    // 1. Featured Arena Hero Carousel
    expect(html).toContain("FIBA 2026 LIVE TOURNAMENT ARENA");
    expect(html).toContain("LIVE TELEMETRY");

    // 2. Announcements Section
    expect(html).toContain("ประกาศจากฝ่ายจัดการแข่งขัน");

    // 3. Sponsors & Merchants Showcase
    expect(html).toContain("Featured Supporters");
    expect(html).toContain("Hoops Corner Sport");

    // 4. Wall of Honor / Youth Fund
    expect(html).toContain("฿185,000");
    expect(html).toContain("92.5%");

    // 5. Arena Dossier 01 • Court A Telemetry
    expect(html).toContain("Arena Dossier 01");
    expect(html).toContain("พร้อมใช้งาน 100%");

    // 6. Live Fund & Readiness Gauge + What-If Simulator
    expect(html).toContain("BREAK-EVEN COVER");
  });

  test("all /assets/... image paths referenced in ArenaHomeLowerSections.tsx exist on disk in apps/web/public/assets/", () => {
    const source = readFileSync("apps/web/src/components/ArenaHomeLowerSections.tsx", "utf8");
    const matches = Array.from(source.matchAll(/["'`](\/assets\/[^"'`]+\.(?:jpg|jpeg|png|webp|svg))["'`]/gi));
    const uniquePaths = Array.from(new Set(matches.map((m) => m[1])));

    expect(uniquePaths.length).toBeGreaterThan(0);
    for (const assetPath of uniquePaths) {
      const diskPath = path.join("apps/web/public", assetPath.replace(/^\/+/, ""));
      expect(existsSync(diskPath), `Missing asset on disk: ${diskPath}`).toBe(true);
    }
  });

  test("ArenaScoreHomePage mounts lower sections on today tab and renders localized tournament cards", () => {
    const html = renderToStaticMarkup(
      React.createElement(ArenaScoreHomePage, {
        initialTab: "today",
        initialTournaments: [
          {
            tournamentId: "tour-pack1",
            name: "FIBA Youth Cup 2026",
            status: "ACTIVE",
            matchCount: 6,
            liveMatchCount: 1,
            finishedMatchCount: 3
          }
        ]
      })
    );

    expect(html).toContain("FIBA Youth Cup 2026");
    expect(html).toContain("จอสด 16:9");
    expect(html).toContain("โปรแกรม");
    expect(html).toContain("ตารางคะแนน");
    expect(html).toContain("ข้อมูลย่อ");
    expect(html).toContain("FIBA 2026 LIVE TOURNAMENT ARENA");
    expect(html).toContain("BREAK-EVEN COVER");
  });
});
