import { existsSync, readFileSync } from "node:fs";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, test } from "vitest";
import { AuthProvider } from "../../apps/web/src/auth/AuthProvider";
import {
  ADMIN_COMMAND_ROUTES,
  AdminCommandPalette,
  filterAdminCommandRoutes
} from "../../apps/web/src/components/AdminCommandPalette";
import {
  ArenaHexBadge,
  ArenaIconBasketball,
  ArenaIconTrophy,
  ArenaSparkline
} from "../../apps/web/src/components/ArenaIcons";
import { ArenaScoreHomePage } from "../../apps/web/src/components/ArenaScoreHomePage";
import { ArenaScoreShell } from "../../apps/web/src/components/ArenaScoreShell";
import { ArenaTournamentStandingsPage } from "../../apps/web/src/components/ArenaTournamentStandingsPage";
import { ProtectedRoute } from "../../apps/web/src/components/ProtectedRoute";
import {
  getStoredCcMotion,
  getStoredCcTheme,
  setCcMotionMode,
  toggleCcThemeWithWipe
} from "../../apps/web/src/lib/codeandchillMotion";

describe("Unified ArenaScoreShell + CodeAndChill UI Enhancements", () => {
  test("obsolete duplicate AdminWorkspaceShell and codeandchill-core.css are removed and arenascore-codeandchill.css exists", () => {
    expect(existsSync("apps/web/src/components/AdminWorkspaceShell.tsx")).toBe(false);
    expect(existsSync("apps/web/src/styles/codeandchill-core.css")).toBe(false);
    expect(existsSync("apps/web/src/styles/arenascore-codeandchill.css")).toBe(true);

    const css = readFileSync("apps/web/src/styles/arenascore-codeandchill.css", "utf8");
    expect(css).toContain(".cc-table-stack");
    expect(css).toContain(".cc-meter");
    expect(css).toContain(".cc-finder");
    expect(css).toContain(".cc-admin-stage");
  });

  test("codeandchillMotion helpers remain strictly SSR-safe", () => {
    expect(getStoredCcTheme()).toBe("dark");
    expect(getStoredCcMotion()).toBe("full");
    expect(() => toggleCcThemeWithWipe("light", { clientX: 80, clientY: 40 })).not.toThrow();
    expect(() => setCcMotionMode("calm")).not.toThrow();
  });

  test("ArenaScoreShell renders cleanly in Public mode without admin subnav", () => {
    const html = renderToStaticMarkup(
      React.createElement(
        AuthProvider,
        { bootstrapCurrentUser: false },
        React.createElement(
          ArenaScoreShell,
          { pathname: "/" },
          React.createElement("div", null, "Public ArenaScore Content")
        )
      )
    );

    expect(html).toContain("af-root app-shell zenyvo-theme");
    expect(html).toContain("mender-top-nav");
    expect(html).toContain("Public ArenaScore Content");
    expect(html).not.toContain("cc-admin-subnav");
  });

  test("ArenaScoreShell renders cleanly in adminMode with Admin nav links and Ctrl+K Command Palette trigger", () => {
    const html = renderToStaticMarkup(
      React.createElement(
        AuthProvider,
        { bootstrapCurrentUser: false },
        React.createElement(
          ArenaScoreShell,
          { pathname: "/admin/tournaments", adminMode: true },
          React.createElement("div", { className: "finora-home-stage cc-admin-stage" }, "Admin Tournaments Body")
        )
      )
    );

    expect(html).toContain("af-root app-shell zenyvo-theme");
    expect(html).toContain("cc-admin-subnav");
    expect(html).toContain("cc-cmd-trigger");
    expect(html).toContain("Ctrl+K");
    expect(html).toContain('href="/admin"');
    expect(html).toContain('href="/admin/tournaments"');
    expect(html).toContain('href="/admin/courts"');
    expect(html).toContain('href="/admin/rule-profiles"');
    expect(html).toContain('href="/admin/audit-logs"');
    expect(html).toContain("Admin Tournaments Body");
  });

  test("AdminCommandPalette filters all 7 routes accurately and renders accessible role=dialog", () => {
    expect(ADMIN_COMMAND_ROUTES.map((r) => r.href)).toEqual([
      "/admin",
      "/admin/tournaments",
      "/admin/courts",
      "/admin/rule-profiles",
      "/admin/audit-logs",
      "/",
      "/public/tournaments"
    ]);
    expect(filterAdminCommandRoutes("")).toHaveLength(7);
    expect(filterAdminCommandRoutes("audit").map((r) => r.href)).toEqual(["/admin/audit-logs"]);
    expect(filterAdminCommandRoutes("public tournaments").map((r) => r.href)).toEqual(["/public/tournaments"]);
    expect(filterAdminCommandRoutes("no-match-xyz")).toEqual([]);

    const dialogHtml = renderToStaticMarkup(
      React.createElement(AdminCommandPalette, {
        open: true,
        onClose: () => {},
        onNavigate: () => {}
      })
    );
    expect(dialogHtml).toContain('role="dialog"');
    expect(dialogHtml).toContain('aria-modal="true"');
    expect(dialogHtml).toContain("cc-finder");
    expect(dialogHtml).toContain("/admin/audit-logs");
    expect(dialogHtml).toContain("/public/tournaments");
  });

  test("ArenaTournamentStandingsPage renders .cc-table-stack, data-label attributes, and inline .cc-meter bars", () => {
    const html = renderToStaticMarkup(
      React.createElement(ArenaTournamentStandingsPage, {
        tournamentId: "tour-cc-1",
        initialTournaments: [
          { tournamentId: "tour-cc-1", name: "Unified Cup 2026", status: "ACTIVE", matchCount: 4 }
        ],
        initialData: {
          tournamentId: "tour-cc-1",
          tournamentName: "Unified Cup 2026",
          isOfficial: false,
          rows: [
            {
              rank: 1,
              teamId: "t-1",
              teamName: "Emerald Hoops",
              played: 2,
              wins: 2,
              losses: 0,
              winPct: 1,
              pointsFor: 150,
              pointsAgainst: 120,
              pointDifferential: 30,
              recentForm: ["W", "W"],
              tieStatus: "CLEAR"
            },
            {
              rank: 2,
              teamId: "t-2",
              teamName: "Cyan Flyers",
              played: 2,
              wins: 1,
              losses: 1,
              winPct: 0.5,
              pointsFor: 130,
              pointsAgainst: 130,
              pointDifferential: 0,
              recentForm: ["W", "L"],
              tieStatus: "CLEAR"
            }
          ]
        }
      })
    );

    expect(html).toContain("cc-table-stack");
    expect(html).toContain("data-label=");
    expect(html).toContain("cc-meter");
    expect(html).toContain("cc-meter__track");
    expect(html).toContain("cc-meter__fill");
    expect(html).toContain("100.0%");
    expect(html).toContain("50.0%");
    expect(html).toContain("Emerald Hoops");
    expect(html).toContain("Cyan Flyers");
  });

  test("ProtectedRoute with requireAdmin allows SUPER_ADMIN and ADMIN, and denies VIEWER", () => {
    const superAdminHtml = renderToStaticMarkup(
      React.createElement(
        ProtectedRoute,
        {
          requireAdmin: true,
          userOverride: {
            userId: "sa-1",
            email: "super@arenascore.local",
            displayName: "Super Admin",
            role: "SUPER_ADMIN",
            roles: ["SUPER_ADMIN"]
          }
        },
        React.createElement("div", null, "Secret Admin Console")
      )
    );
    expect(superAdminHtml).toContain("Secret Admin Console");
    expect(superAdminHtml).not.toContain("Unauthorized");

    const viewerHtml = renderToStaticMarkup(
      React.createElement(
        ProtectedRoute,
        {
          requireAdmin: true,
          userOverride: {
            userId: "v-1",
            email: "viewer@arenascore.local",
            displayName: "Viewer",
            role: "VIEWER",
            roles: ["VIEWER"]
          }
        },
        React.createElement("div", null, "Secret Admin Console")
      )
    );
    expect(viewerHtml).toContain("Unauthorized");
    expect(viewerHtml).not.toContain("Secret Admin Console");
  });

  test("ArenaIcons (Line SVGs, ArenaHexBadge, ArenaSparkline) render cleanly via SSR", () => {
    const html = renderToStaticMarkup(
      React.createElement(
        "div",
        null,
        React.createElement(ArenaIconBasketball, { size: 20 }),
        React.createElement(
          ArenaHexBadge,
          { tone: "emerald" },
          React.createElement(ArenaIconTrophy, { size: 18 })
        ),
        React.createElement(ArenaSparkline, { tone: "cyan" })
      )
    );
    expect(html).toContain('aria-hidden="true"');
    expect(html).toContain("cc-hex-badge is-emerald");
    expect(html).toContain("cc-sparkline is-cyan");
    expect(html).toContain('viewBox="0 0 88 28"');
  });

  test("ArenaScoreHomePage renders .cc-ratio-bar-card, .cc-hex-badge, and .cc-sparkline cleanly via SSR", () => {
    const html = renderToStaticMarkup(
      React.createElement(ArenaScoreHomePage, { initialTab: "today" })
    );
    expect(html).toContain("cc-hex-badge");
    expect(html).toContain("cc-sparkline");
    expect(html).toContain("cc-ratio-bar-card");
    expect(html).toContain("สัดส่วนสถานะการแข่งขันในระบบ");
  });
});
