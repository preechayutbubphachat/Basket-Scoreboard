import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { AuthProvider } from "../../apps/web/src/auth/AuthProvider";
import { ArenaScoreShell } from "../../apps/web/src/components/ArenaScoreShell";
import { ArenaScoreHomePage } from "../../apps/web/src/components/ArenaScoreHomePage";
import { ArenaPublicTournamentsPage } from "../../apps/web/src/components/ArenaPublicTournamentsPage";
import { ArenaTournamentSchedulePage } from "../../apps/web/src/components/ArenaTournamentSchedulePage";
import { ArenaTournamentStandingsPage } from "../../apps/web/src/components/ArenaTournamentStandingsPage";
import { ArenaLoginPage } from "../../apps/web/src/components/ArenaLoginPage";
import { ArenaUserProfilePage } from "../../apps/web/src/components/ArenaUserProfilePage";
import { ArenaFinancePage } from "../../apps/web/src/components/ArenaFinancePage";

function renderInArenaShell(pathname: string, child: React.ReactElement) {
  return renderToStaticMarkup(
    React.createElement(
      AuthProvider,
      { bootstrapCurrentUser: false },
      React.createElement(ArenaScoreShell, { pathname }, child)
    )
  );
}

describe("Phase 2 ArenaScore 1:1 Original UI Recovery (Batch 1 + Batch 2)", () => {
  it("renders ArenaScoreShell (Tf) and ArenaScoreHomePage (tb) with exact original CSS classes", () => {
    const html = renderInArenaShell(
      "/",
      React.createElement(ArenaScoreHomePage, { initialTab: "today" })
    );

    expect(html).toContain("af-root app-shell zenyvo-theme");
    expect(html).toContain("mender-top-nav");
    expect(html).toContain("mender-rail-theme");
    expect(html).toContain("zenyvo-nerdytips-pill-strip");
    expect(html).toContain("zenyvo-nerdytips-feature-grid");
    expect(html).toContain("finora-kpi-section");
    expect(html).toContain("motion-sparkline");
    expect(html).toContain("ArenaScore");
    expect(html).toContain("วันนี้ (Today)");
    expect(html).toContain("แมตช์เด่นประจำวัน");
  });

  it("renders 1:1 Tournaments (WC), Schedule (GC), Standings (ib), and Login pages", () => {
    const tourneyHtml = renderInArenaShell(
      "/public/tournaments",
      React.createElement(ArenaPublicTournamentsPage)
    );
    expect(tourneyHtml).toContain("mender-tournaments-stage");
    expect(tourneyHtml).toContain("ทัวร์นาเมนต์ทั้งหมด");

    const scheduleHtml = renderInArenaShell(
      "/public/tournaments/t-1/schedule",
      React.createElement(ArenaTournamentSchedulePage, { tournamentId: "t-1" })
    );
    expect(scheduleHtml).toContain("zenyvo-schedule-hero");
    expect(scheduleHtml).toContain("FIBA 2026 MATCH FIXTURES");

    const standingsHtml = renderInArenaShell(
      "/public/standings",
      React.createElement(ArenaTournamentStandingsPage)
    );
    expect(standingsHtml).toContain("mender-standings-stage");
    expect(standingsHtml).toContain("ตารางคะแนนและอันดับการแข่งขัน");

    const loginHtml = renderInArenaShell("/login", React.createElement(ArenaLoginPage));
    expect(loginHtml).toContain("เข้าสู่ระบบ ArenaScore");
  });

  it("renders Sponsors, Donors, Profile, and Finance pages inside ArenaScoreShell cleanly", () => {
    const sponsorsHtml = renderInArenaShell(
      "/sponsors",
      React.createElement(ArenaScoreHomePage, { initialTab: "sponsors" })
    );
    expect(sponsorsHtml).toContain("ผู้สนับสนุน &amp; ร้านค้าพันธมิตร");

    const donationsHtml = renderInArenaShell(
      "/donations",
      React.createElement(ArenaScoreHomePage, { initialTab: "donations" })
    );
    expect(donationsHtml).toContain("ทำเนียบผู้บริจาคและกองทุนเยาวชน");

    const profileHtml = renderInArenaShell("/profile", React.createElement(ArenaUserProfilePage));
    expect(profileHtml).toContain("กำลังโหลดแดชบอร์ดส่วนตัว");

    const financeHtml = renderInArenaShell("/finance", React.createElement(ArenaFinancePage));
    expect(financeHtml).toContain("การเงินและบัญชีทัวร์นาเมนต์");
  });
});
