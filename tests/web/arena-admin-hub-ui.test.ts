import { readFileSync } from "node:fs";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, test } from "vitest";
import {
  ArenaAdminHubPage,
  ModuleRequestModal,
  PermissionApprovalModal
} from "../../apps/web/src/components/ArenaAdminHubPage";

describe("Chunk A: ArenaAdminHubPage (/admin 6-Department Hub & RBAC Modals)", () => {
  test("renders hero header, 4 KPI cards with sparklines, all 6 departments, Match ID quick-search, RBAC buttons, and zero duplicate Admin Dashboard header", () => {
    const html = renderToStaticMarkup(
      React.createElement(ArenaAdminHubPage, {
        initialData: {
          roleOverride: "SUPER_ADMIN",
          financeEntriesCount: 14,
          sponsorsCount: 5,
          athletesCount: 42,
          permissionRequests: [
            {
              requestId: "req-1",
              requesterUserId: "u-admin",
              requesterName: "Admin Ops",
              requesterEmail: "ops@arenascore.local",
              moduleCode: "finance.manage",
              reason: "Verify finals tournament ledger",
              durationHours: 24,
              status: "PENDING",
              createdAt: "2026-12-14T08:00:00Z"
            }
          ]
        }
      })
    );

    // Hero header + role badge
    expect(html).toContain("จัดการการแข่งขันและระบบสิทธิ์");
    expect(html).toContain("SUPER_ADMIN");
    expect(html).toContain("ศูนย์อนุมัติสิทธิ์");
    expect(html).toContain("ขออนุมัติโมดูลพิเศษ");
    expect(html).toContain("รีเฟรช");

    // 4 KPI cards with sparklines
    expect(html).toContain("ส่วนงานปฏิบัติการ");
    expect(html).toContain("คำขอรอพิจารณา");
    expect(html).toContain("รายการบัญชี &amp; งบดุล");
    expect(html).toContain("ผู้สนับสนุน &amp; นักกีฬา");
    expect(html).toContain("cc-sparkline");
    expect(html).toContain("motion-sparkline");

    // All 6 departments
    expect(html).toContain("การแข่งขัน");
    expect(html).toContain("การเงิน &amp; งบดุล");
    expect(html).toContain("ผู้สนับสนุน");
    expect(html).toContain("ผู้ฝึกสอน");
    expect(html).toContain("กรรมการ");
    expect(html).toContain("นักกีฬา");

    // Match ID quick-search
    expect(html).toContain("cc-admin-match-search");

    // No duplicate nested legacy "Admin Dashboard" header
    expect(html).not.toContain("Admin Dashboard");
  });

  test("renders PermissionApprovalModal and ModuleRequestModal cleanly with accessible dialog roles", () => {
    const approvalHtml = renderToStaticMarkup(
      React.createElement(PermissionApprovalModal, {
        open: true,
        onClose: () => {},
        requests: [
          {
            requestId: "req-1",
            requesterUserId: "u-1",
            requesterName: "Staff One",
            moduleCode: "finance.manage",
            reason: "Audit balance",
            durationHours: 24,
            status: "PENDING",
            createdAt: "2026-12-14T08:00:00Z"
          }
        ],
        onReview: async () => {},
        submittingId: null
      })
    );
    expect(approvalHtml).toContain('role="dialog"');
    expect(approvalHtml).toContain('aria-modal="true"');
    expect(approvalHtml).toContain("ศูนย์อนุมัติสิทธิ์");
    expect(approvalHtml).toContain("finance.manage");

    const requestHtml = renderToStaticMarkup(
      React.createElement(ModuleRequestModal, {
        open: true,
        onClose: () => {},
        onSubmit: async () => {},
        submitting: false
      })
    );
    expect(requestHtml).toContain('role="dialog"');
    expect(requestHtml).toContain('aria-modal="true"');
    expect(requestHtml).toContain("ขออนุมัติโมดูลพิเศษ");
    expect(requestHtml).toContain("finance.manage");
    expect(requestHtml).toContain("donation.manage");
  });

  test("arenascore-codeandchill.css includes desktop sidebar overlap fix and Chunk A modal/department classes", () => {
    const css = readFileSync("apps/web/src/styles/arenascore-codeandchill.css", "utf8");
    expect(css).toContain(".af-root .af-sidebar");
    expect(css).toContain("margin-left: 0 !important");
    expect(css).toContain(".cc-rbac-modal-backdrop");
    expect(css).toContain(".cc-rbac-modal");
    expect(css).toContain(".cc-dept-pills");
    expect(css).toContain(".cc-admin-match-search");
  });
});
