import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { AuthProvider } from "../../apps/web/src/auth/AuthProvider";
import { ArenaScoreShell } from "../../apps/web/src/components/ArenaScoreShell";
import { ArenaScoreHomePage } from "../../apps/web/src/components/ArenaScoreHomePage";
import { ArenaPublicTournamentsPage } from "../../apps/web/src/components/ArenaPublicTournamentsPage";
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

describe("Phase 2 ArenaScore 1:1 Original UI Recovery", () => {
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
    expect(html).toContain("หน้าแรก");
    expect(html).toContain("วันนี้ (Today)");
    expect(html).toContain("แมตช์เด่นประจำวัน");
    expect(html).toContain("ซิงก์ผลสดอัตโนมัติ");
  });

  it("renders 1:1 ArenaPublicTournamentsPage (WC) with original mender-tournaments-stage classes", () => {
    const html = renderInArenaShell(
      "/public/tournaments",
      React.createElement(ArenaPublicTournamentsPage)
    );
    expect(html).toContain("mender-tournaments-stage");
    expect(html).toContain("mender-tourney-toolbar");
    expect(html).toContain("ทัวร์นาเมนต์ทั้งหมด");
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
