import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { AuthProvider } from "../../apps/web/src/auth/AuthProvider";
import { AdminTournamentDashboardPanel } from "../../apps/web/src/components/AdminTournamentDashboardPanel";

describe("RM-13-P2 Admin Tournament Dashboard UI", () => {
  it("renders AdminTournamentDashboardPanel with module navigation links and guarded badge", () => {
    const html = renderToStaticMarkup(
      React.createElement(
        AuthProvider,
        { bootstrapCurrentUser: false },
        React.createElement(AdminTournamentDashboardPanel)
      )
    );

    expect(html).toContain("Admin Tournament Operations");
    expect(html).toContain("RM-13 GUARDED");
    expect(html).toContain("/admin/matches");
    expect(html).toContain("/admin/courts");
    expect(html).toContain("/admin/display-screens");
    expect(html).toContain("/finance");
  });
});
