import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { AdminGlobalAuditLogPage } from "../../apps/web/src/components/AdminGlobalAuditLogPage";

describe("RM-15-P2 Global Audit Log Dashboard UI", () => {
  it("renders read-only global audit search toolbar and CSV export link", () => {
    const html = renderToStaticMarkup(React.createElement(AdminGlobalAuditLogPage));

    expect(html).toContain("Global Audit Log &amp; Forensic Search");
    expect(html).toContain("RM-15 READ-ONLY");
    expect(html).toContain("Export Audit CSV");
    expect(html).toContain("/admin/audit-logs/export.csv");
  });
});
