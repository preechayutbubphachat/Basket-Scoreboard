import { readFileSync } from "node:fs";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, test } from "vitest";
import { ScoreControlWorkspace } from "../../apps/web/src/components/ScoreControlWorkspace";
import { AthleteSilhouetteSvg, SmartMedia } from "../../apps/web/src/components/SmartMedia";
import { IMAGE_PRESETS, resolveMediaPresetUrl } from "../../apps/web/src/lib/smartMedia";

describe("Tasks 1 & 2: SmartMedia, Adaptive Image Presets, Zero-Shift Score Center & Fullscreen z-index", () => {
  test("IMAGE_PRESETS and resolveMediaPresetUrl rewrite media URLs accurately and preserve DataURLs/SVGs/external URLs", () => {
    expect(IMAGE_PRESETS.xs).toEqual({ size: 48, quality: 0.8 });
    expect(IMAGE_PRESETS.sm).toEqual({ size: 96, quality: 0.84 });
    expect(IMAGE_PRESETS.md).toEqual({ size: 256, quality: 0.85 });
    expect(IMAGE_PRESETS.lg).toEqual({ size: 512, quality: 0.86 });

    expect(
      resolveMediaPresetUrl("/api/v1/media/athletes/11111111-2222-4333-8444-555555555555/lg.webp", "xs")
    ).toBe("/api/v1/media/athletes/11111111-2222-4333-8444-555555555555/xs.webp");
    expect(
      resolveMediaPresetUrl("/api/v1/media/teams/abc-123/md.png", "sm")
    ).toBe("/api/v1/media/teams/abc-123/sm.png");
    expect(resolveMediaPresetUrl("data:image/webp;base64,AAA", "sm")).toBe("data:image/webp;base64,AAA");
    expect(resolveMediaPresetUrl("/assets/logo.svg", "sm")).toBe("/assets/logo.svg");
    expect(resolveMediaPresetUrl("https://cdn.example.com/photo.jpg", "md")).toBe("https://cdn.example.com/photo.jpg");
    expect(resolveMediaPresetUrl(null, "sm")).toBeNull();
  });

  test("SmartMedia renders resolved preset img and falls back cleanly to AthleteSilhouetteSvg when src is missing", () => {
    const imgHtml = renderToStaticMarkup(
      React.createElement(SmartMedia, {
        src: "/api/v1/media/athletes/u-1/lg.webp",
        preset: "sm",
        fit: "cover",
        alt: "Player One",
        fallback: React.createElement(AthleteSilhouetteSvg, { size: 22 })
      })
    );
    expect(imgHtml).toContain("<img");
    expect(imgHtml).toContain("/api/v1/media/athletes/u-1/sm.webp");
    expect(imgHtml).toContain('alt="Player One"');

    const fallbackHtml = renderToStaticMarkup(
      React.createElement(SmartMedia, {
        src: null,
        preset: "sm",
        fit: "cover",
        alt: "No Photo Player",
        fallback: React.createElement(AthleteSilhouetteSvg, { size: 22 })
      })
    );
    expect(fallbackHtml).not.toContain("<img");
    expect(fallbackHtml).toContain("<svg");
  });

  test("ScoreControlWorkspace renders inline center syncMessage inside .cc-sync-pill and circular avatar tokens", () => {
    const html = renderToStaticMarkup(
      React.createElement(ScoreControlWorkspace, {
        homeTeamName: "Bangkok Titans",
        awayTeamName: "Chiang Mai Hawks",
        homeScore: 52,
        awayScore: 49,
        periodLabel: "Q4",
        matchStatus: "LIVE",
        connectionLabel: "Connected",
        controlsEnabled: true,
        syncMessage: "กำลังบันทึก...",
        homePlayers: [
          { playerId: "p-1", displayName: "Somchai", jerseyNumber: "7", isStarter: true, avatarUrl: null },
          { playerId: "p-2", displayName: "Arthit", jerseyNumber: "12", isStarter: false, avatarUrl: null }
        ],
        awayPlayers: [
          { playerId: "p-3", displayName: "Niran", jerseyNumber: "23", isStarter: true, avatarUrl: null }
        ],
        onScore: () => {}
      })
    );

    expect(html).toContain("cc-sync-pill");
    expect(html).toContain("กำลังบันทึก...");
    expect(html).toContain("cc-avatar-circle");
    expect(html).toContain("score-lineup-picker__player-pill");
  });

  test("arenascore-codeandchill.css enforces fullscreen z-index: 9999 and circular avatar / zero-shift rules", () => {
    const css = readFileSync("apps/web/src/styles/arenascore-codeandchill.css", "utf8");
    expect(css).toContain(".live-match-shell--fullscreen");
    expect(css).toContain("z-index: 9999");
    expect(css).toContain(".cc-avatar-circle");
    expect(css).toContain(".cc-sync-pill");
    expect(css).toContain(".score-lineup-picker__player-pill");
  });
});
