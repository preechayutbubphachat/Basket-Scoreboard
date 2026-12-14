import { readFileSync } from "node:fs";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, test } from "vitest";
import {
  ADMIN_COMMAND_ROUTES,
  AdminCommandPalette,
  filterAdminCommandRoutes
} from "../../apps/web/src/components/AdminCommandPalette";
import {
  ADMIN_WORKSPACE_NAV_ITEMS,
  AdminWorkspaceShell,
  resolveAdminSectionTitle
} from "../../apps/web/src/components/AdminWorkspaceShell";
import {
  getStoredCcMotion,
  getStoredCcTheme,
  setCcMotionMode,
  toggleCcThemeWithWipe
} from "../../apps/web/src/lib/codeandchillMotion";

describe("Phase 1 Cohora Admin Workspace Shell & Command Palette", () => {
  test("codeandchillMotion helpers are strictly SSR-safe when window/document are absent", () => {
    expect(getStoredCcTheme()).toBe("dark");
    expect(getStoredCcMotion()).toBe("full");
    expect(() => toggleCcThemeWithWipe("light", { clientX: 120, clientY: 64 })).not.toThrow();
    expect(() => setCcMotionMode("calm")).not.toThrow();
  });

  test("AdminWorkspaceShell SSR renders rail links, flyouts, topbar controls, mobile tabbar, and children", () => {
    const html = renderToStaticMarkup(
      React.createElement(
        AdminWorkspaceShell,
        {
          pathname: "/admin/tournaments",
          userLabel: "Coach Somchai",
          roleSummary: "SUPER_ADMIN"
        },
        React.createElement("section", { "data-testid": "phase1-child" }, "Tournament Panel Body")
      )
    );

    // Shell wrapper + default dark/full data attributes
    expect(html).toContain('class="cc-admin-shell"');
    expect(html).toContain('data-cc-theme="dark"');
    expect(html).toContain('data-cc-motion="full"');

    // Floating rail + all 6 workspace routes + bridged flyouts
    expect(html).toContain('class="cc-rail"');
    expect(html).toContain('class="cc-rail-flyout"');
    for (const item of ADMIN_WORKSPACE_NAV_ITEMS) {
      expect(html).toContain(`href="${item.href}"`);
      expect(html).toContain(item.label);
    }

    // Active route highlighting for /admin/tournaments
    expect(html).toContain('href="/admin/tournaments" class="cc-rail-item is-active"');
    expect(html).toContain('aria-current="page"');

    // Sticky topbar: resolved title, role pill, Ctrl+K trigger, theme wipe toggle, calm motion toggle, user badge
    expect(html).toContain('class="cc-topbar"');
    expect(html).toContain("Tournaments");
    expect(html).toContain("SUPER_ADMIN");
    expect(html).toContain("Ctrl+K");
    expect(html).toContain('aria-label="Open command palette"');
    expect(html).toContain('aria-label="Switch to light theme"');
    expect(html).toContain('aria-label="Enable calm motion"');
    expect(html).toContain("Coach Somchai");
    expect(html).toContain(">CS<");

    // Mobile 5-slot floating tabbar
    expect(html).toContain('class="cc-tabbar"');
    expect(html).toContain('aria-label="Mobile admin navigation"');
    const primaryNavItems = ADMIN_WORKSPACE_NAV_ITEMS.filter((item) => item.group === "primary");
    expect(primaryNavItems).toHaveLength(5);
    for (const item of primaryNavItems) {
      expect(html).toContain(`<span>${item.shortLabel}</span>`);
    }

    // Children inside .cc-main -> .cc-content
    expect(html).toContain('class="cc-main"');
    expect(html).toContain('class="cc-content"');
    expect(html).toContain("Tournament Panel Body");
  });

  test("resolveAdminSectionTitle maps all admin routes cleanly", () => {
    expect(resolveAdminSectionTitle("/admin")).toBe("Admin Overview");
    expect(resolveAdminSectionTitle("/admin/tournaments")).toBe("Tournaments");
    expect(resolveAdminSectionTitle("/admin/courts")).toBe("Court Operations");
    expect(resolveAdminSectionTitle("/admin/rule-profiles")).toBe("Rule Profiles");
    expect(resolveAdminSectionTitle("/admin/audit-logs")).toBe("Audit Logs");
    expect(resolveAdminSectionTitle("/admin/custom")).toBe("Admin Workspace");
  });

  test("AdminCommandPalette filters all 7 Admin and Public routes accurately", () => {
    const hrefs = ADMIN_COMMAND_ROUTES.map((r) => r.href);
    expect(hrefs).toEqual([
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
    expect(filterAdminCommandRoutes("fiba clock").map((r) => r.href)).toEqual(["/admin/rule-profiles"]);
    expect(filterAdminCommandRoutes("public tournaments").map((r) => r.href)).toEqual(["/public/tournaments"]);
    expect(filterAdminCommandRoutes("nonexistent-xyz-route")).toEqual([]);
  });

  test("AdminCommandPalette SSR renders closed, open dialog, and empty-search states cleanly", () => {
    const closedHtml = renderToStaticMarkup(
      React.createElement(AdminCommandPalette, {
        open: false,
        onClose: () => {},
        onNavigate: () => {}
      })
    );
    expect(closedHtml).toBe("");

    const openHtml = renderToStaticMarkup(
      React.createElement(AdminCommandPalette, {
        open: true,
        onClose: () => {},
        onNavigate: () => {},
        theme: "light",
        motion: "calm"
      })
    );
    expect(openHtml).toContain('class="cc-finder-backdrop"');
    expect(openHtml).toContain('data-cc-theme="light"');
    expect(openHtml).toContain('data-cc-motion="calm"');
    expect(openHtml).toContain('role="dialog"');
    expect(openHtml).toContain('aria-modal="true"');
    expect(openHtml).toContain("/admin/audit-logs");
    expect(openHtml).toContain("/public/tournaments");

    const emptyHtml = renderToStaticMarkup(
      React.createElement(AdminCommandPalette, {
        open: true,
        onClose: () => {},
        onNavigate: () => {},
        initialQuery: "zzz-no-match"
      })
    );
    expect(emptyHtml).toContain("cc-empty");
  });

  test("codeandchill-core.css is strictly scoped and never styles public ArenaScore classes", () => {
    const css = readFileSync("apps/web/src/styles/codeandchill-core.css", "utf8");
    expect(css).toContain(".cc-admin-shell");
    expect(css).toContain(".cc-rail");
    expect(css).toContain(".cc-topbar");
    expect(css).toContain(".cc-tabbar");
    expect(css).toContain(".cc-finder");
    expect(css).not.toMatch(/(^|\n)\s*(html|body|table)\s*\{/m);
    expect(css).not.toContain(".finora-");
    expect(css).not.toContain(".zenyvo-");
    expect(css).not.toContain(".mender-");
  });
});
