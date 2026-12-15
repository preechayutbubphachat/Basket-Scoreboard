import { readFileSync } from "node:fs";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, test } from "vitest";
import { canAccessOperatorMatches as apiCanAccessOperatorMatches } from "../../apps/api/src/operator/operatorMatchService";
import { LiveMatchShell } from "../../apps/web/src/components/LiveMatchShell";
import {
  canAccessOperatorMatches,
  canOperateFoul,
  canOperateGameClock,
  canOperateScore,
  canOperateTimeout
} from "../../apps/web/src/lib/operatorMatches";

describe("Operator Console Upgrade (SUPER_ADMIN access, anti-overlap CSS, compact LiveMatchShell)", () => {
  test("authorizes SUPER_ADMIN on Web & API operator match guards while keeping unassigned VIEWER denied", () => {
    const superAdmin = {
      userId: "sa-1",
      email: "super@arenascore.local",
      displayName: "Super Admin",
      role: "SUPER_ADMIN" as const,
      roles: ["SUPER_ADMIN" as const],
      permissions: []
    };
    const viewer = {
      userId: "v-1",
      email: "viewer@arenascore.local",
      displayName: "Viewer",
      role: "VIEWER" as const,
      roles: ["VIEWER" as const],
      permissions: []
    };

    // Web guards
    expect(canAccessOperatorMatches(superAdmin)).toBe(true);
    expect(canOperateScore(superAdmin, null)).toBe(true);
    expect(canOperateFoul(superAdmin, null)).toBe(true);
    expect(canOperateGameClock(superAdmin, null)).toBe(true);
    expect(canOperateTimeout(superAdmin, null)).toBe(true);

    expect(canAccessOperatorMatches(viewer)).toBe(false);
    expect(canOperateScore(viewer, null)).toBe(false);
    expect(canOperateFoul(viewer, null)).toBe(false);
    expect(canOperateGameClock(viewer, null)).toBe(false);
    expect(canOperateTimeout(viewer, null)).toBe(false);

    // API guard
    expect(apiCanAccessOperatorMatches({ role: "SUPER_ADMIN", roles: ["SUPER_ADMIN"] })).toBe(true);
    expect(apiCanAccessOperatorMatches({ role: "VIEWER", roles: ["VIEWER"] })).toBe(false);
  });

  test("arenascore-codeandchill.css includes anti-overlap score digit rules and compact .live-match-shell above-the-fold styles", () => {
    const css = readFileSync("apps/web/src/styles/arenascore-codeandchill.css", "utf8");
    expect(css).toContain(".score-workspace__score-block");
    expect(css).toContain("line-height: 1.05");
    expect(css).toContain("tabular-nums");
    expect(css).toContain(".live-match-shell");
    expect(css).toContain("min-height: 44px");
  });

  test("LiveMatchShell renders cleanly via SSR and formats 36-char UUIDs while preserving data-match-id", () => {
    const uuid = "12345678-1234-4234-8234-1234567890ab";
    const html = renderToStaticMarkup(
      React.createElement(LiveMatchShell, {
        connection: { state: "connected" },
        match: {
          awayTeamName: "Chiang Mai Hawks",
          courtLabel: "Court A",
          homeTeamName: "Bangkok Titans",
          matchId: uuid,
          periodLabel: "Q3",
          status: "LIVE",
          tournamentLabel: "Thailand Cup 2026"
        },
        navigation: [
          { current: true, href: `/operator/matches/${uuid}/score`, id: "score", label: "Score" },
          { current: false, href: `/operator/matches/${uuid}/clock`, id: "clock", label: "Clock" }
        ]
      }, React.createElement("div", null, "Live Score Controls"))
    );

    expect(html).toContain("Bangkok Titans");
    expect(html).toContain("Chiang Mai Hawks");
    expect(html).toContain("Live Score Controls");
    expect(html).toContain(`data-match-id="${uuid}"`);
    expect(html).toContain(`title="${uuid}">12345678</dd>`);
  });
});
