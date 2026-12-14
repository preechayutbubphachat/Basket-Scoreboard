import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { AuthProvider } from "../../apps/web/src/auth/AuthProvider";
import { AdminRuleProfilesPage } from "../../apps/web/src/components/AdminRuleProfilesPage";

describe("RM-14-P2 Rule Profile Dashboard UI", () => {
  it("renders Rule Profile Registry with source-backed badge and creation form", () => {
    const html = renderToStaticMarkup(
      React.createElement(
        AuthProvider,
        { bootstrapCurrentUser: false },
        React.createElement(AdminRuleProfilesPage)
      )
    );

    expect(html).toContain("Rule Profile Registry");
    expect(html).toContain("RM-14 SOURCE-BACKED");
    expect(html).toContain("NEEDS_SOURCE");
    expect(html).toContain("Create Versioned Profile (Audited)");
  });
});
