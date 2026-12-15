import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, test } from "vitest";
import { LiveMatchShell } from "../../apps/web/src/components/LiveMatchShell";
import {
  AUTO_SCORE_HOLD_MS,
  ScoreControlWorkspace,
  resolveScoreRuleOptions
} from "../../apps/web/src/components/ScoreControlWorkspace";

describe("Full Score Control Module Port (ScoreControlWorkspace + LiveMatchShell Fullscreen)", () => {
  test("resolveScoreRuleOptions maps 1V1, 3X3, and 5V5/default accurately", () => {
    expect(AUTO_SCORE_HOLD_MS).toBe(1000);
    expect(resolveScoreRuleOptions("1V1")).toEqual({ scoreOptions: [1, 2], starterCount: 1 });
    expect(resolveScoreRuleOptions("3X3")).toEqual({ scoreOptions: [1, 2], starterCount: 3 });
    expect(resolveScoreRuleOptions("5V5")).toEqual({ scoreOptions: [1, 2, 3], starterCount: 5 });
    expect(resolveScoreRuleOptions(null)).toEqual({ scoreOptions: [1, 2, 3], starterCount: 5 });
  });

  test("ScoreControlWorkspace SSR renders 3 columns, half-court lineup picker, recent events edit/void controls, and armed auto-score state", () => {
    const html = renderToStaticMarkup(
      React.createElement(ScoreControlWorkspace, {
        homeTeamName: "Bangkok Titans",
        awayTeamName: "Chiang Mai Hawks",
        homeScore: 48,
        awayScore: 44,
        homeFouls: 3,
        awayFouls: 2,
        periodLabel: "Q3",
        matchStatus: "LIVE",
        connectionLabel: "Connected",
        gameType: "5V5",
        controlsEnabled: true,
        initialAutoScore: { HOME: 2 },
        homePlayers: [
          { playerId: "hp-1", displayName: "Somchai Guard", jerseyNumber: "7", isStarter: true },
          { playerId: "hp-2", displayName: "Arthit Bench", jerseyNumber: "12", isStarter: false }
        ],
        awayPlayers: [
          { playerId: "ap-1", displayName: "Niran Forward", jerseyNumber: "23", isStarter: true }
        ],
        recentEvents: [
          {
            eventId: "ev-1",
            seq: 18,
            teamSide: "HOME",
            points: 3,
            playerId: "hp-1",
            playerName: "Somchai Guard"
          },
          {
            eventId: "ev-2",
            seq: 19,
            teamSide: "AWAY",
            points: 2,
            playerId: null,
            playerName: null
          }
        ],
        onScore: () => {},
        onEditScoreEvent: () => {},
        onVoidScoreEvent: () => {},
        onToggleStarter: () => {},
        onReplaceStarter: () => {}
      })
    );

    // 3-column symmetrical layout
    expect(html).toContain("score-workspace__domains");
    expect(html).toContain("Bangkok Titans");
    expect(html).toContain("Chiang Mai Hawks");

    // Center column: live summary + recent events + edit/void controls
    expect(html).toContain("สรุปคะแนนสด");
    expect(html).toContain("อีเวนต์ล่าสุด");
    expect(html).toContain("Somchai Guard");
    expect(html).toContain("ไม่ระบุผู้ทำคะแนน");
    expect(html).toContain("แก้ไข");
    expect(html).toContain("ลบ");

    // Half-court lineup picker + bench
    expect(html).toContain("score-lineup-picker__court");
    expect(html).toContain("score-lineup-picker__slots");
    expect(html).toContain("score-lineup-picker__players");
    expect(html).toContain("Arthit Bench");

    // Armed 1s long-press auto-score state
    expect(html).toContain('data-auto-score-active="true"');
  });

  test("LiveMatchShell renders fullscreen toggle button (เต็มจอ)", () => {
    const html = renderToStaticMarkup(
      React.createElement(
        LiveMatchShell,
        {
          connection: { state: "connected" },
          match: {
            awayTeamName: "Chiang Mai Hawks",
            courtLabel: "Court A",
            homeTeamName: "Bangkok Titans",
            matchId: "match-1",
            periodLabel: "Q4",
            status: "LIVE",
            tournamentLabel: "Thailand Cup 2026"
          },
          navigation: [
            { current: true, href: "/operator/matches/match-1/score", id: "score", label: "Score" }
          ]
        },
        React.createElement("div", null, "Scoreboard Body")
      )
    );

    expect(html).toContain("live-match-shell__fullscreen-btn");
    expect(html).toContain("เต็มจอ");
  });
});
