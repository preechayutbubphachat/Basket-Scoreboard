import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { AuthProvider } from "../../apps/web/src/auth/AuthProvider";
import { ArenaScoreShell } from "../../apps/web/src/components/ArenaScoreShell";
import { ArenaScoreHomePage } from "../../apps/web/src/components/ArenaScoreHomePage";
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

describe("Phase 2 ArenaScore Hub UI", () => {
  it("renders ArenaScoreShell and ArenaScoreHomePage with dark emerald hub sections", () => {
    const html = renderInArenaShell(
      "/",
      React.createElement(ArenaScoreHomePage, { initialTab: "today" })
    );

    expect(html).toContain("ArenaScore");
    expect(html).toContain("หน้าแรก");
    expect(html).toContain("ทัวร์นาเมนต์");
    expect(html).toContain("ตารางคะแนน");
    expect(html).toContain("วันนี้ (Today)");
    expect(html).toContain("ผู้สนับสนุน &amp; ร้านค้า");
    expect(html).toContain("ทำเนียบผู้บริจาค");
    expect(html).toContain("แมตช์เด่นประจำวัน");
    expect(html).toContain("โปรแกรมการแข่งขัน");
    expect(html).toContain("ศูนย์ติดตามการแข่งขันและทัวร์นาเมนต์");
    expect(html).toContain("ซิงก์ผลสดอัตโนมัติ");
  });

  it("renders ArenaScoreHomePage sponsors & donations deep tabs cleanly", () => {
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
    expect(donationsHtml).toContain("ส่งข้อมูลร่วมบริจาค");
  });

  it("renders ArenaUserProfilePage and ArenaFinancePage loading shells without crashing", () => {
    const profileHtml = renderInArenaShell("/profile", React.createElement(ArenaUserProfilePage));
    expect(profileHtml).toContain("กำลังโหลดแดชบอร์ดส่วนตัว");

    const financeHtml = renderInArenaShell("/finance", React.createElement(ArenaFinancePage));
    expect(financeHtml).toContain("การเงินและบัญชีทัวร์นาเมนต์");
  });
});
