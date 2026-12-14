import React, { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import { useCurrentUser } from "../auth/AuthProvider";
import { getDefaultApiBaseUrl } from "../lib/apiClient";
import {
  ArenaIconBasketball,
  ArenaIconBolt,
  ArenaIconCalendar,
  ArenaIconChart,
  ArenaIconCheck,
  ArenaIconClock,
  ArenaIconTrophy,
  ArenaSparkline
} from "./ArenaIcons";
import { useArenaUi } from "./ArenaScoreShell";

export type AdminHubDepartmentId =
  | "matches"
  | "finance"
  | "sponsors"
  | "coach"
  | "referee"
  | "athlete";

export type AdminPermissionRequestItem = {
  requestId: string;
  requesterUserId: string;
  requesterName?: string | null;
  requesterEmail?: string | null;
  moduleCode: string;
  reason: string;
  durationHours: number;
  status: "PENDING" | "APPROVED" | "REJECTED" | string;
  createdAt: string;
  reviewedAt?: string | null;
  reviewNote?: string | null;
};

export type AdminHubInitialData = {
  permissionRequests?: AdminPermissionRequestItem[];
  financeEntriesCount?: number;
  sponsorsCount?: number;
  athletesCount?: number;
  roleOverride?: string;
};

const FIVE_TIER_ROLES = [
  { code: "SUPER_ADMIN", labelTh: "ซูเปอร์แอดมิน", labelEn: "Super Admin", scope: "Full governance, RBAC approvals, finance & audit" },
  { code: "ADMIN", labelTh: "ผู้ดูแลระบบ", labelEn: "Admin", scope: "Tournaments, courts, rule profiles, officials & displays" },
  { code: "OPERATOR", labelTh: "กรรมการ / เจ้าหน้าที่สนาม", labelEn: "Operator / Referee", scope: "Live scoring, game/shot clock, fouls & roster check-in" },
  { code: "COACH", labelTh: "ผู้ฝึกสอน", labelEn: "Coach", scope: "Team roster management & 5-starter lineup submission" },
  { code: "ATHLETE", labelTh: "นักกีฬา", labelEn: "Athlete", scope: "Digital player card, team join & career statistics" }
] as const;

const SPECIAL_MODULES = [
  {
    code: "finance.manage",
    labelTh: "การเงิน & งบดุลทัวร์นาเมนต์",
    labelEn: "Finance & Ledger",
    descTh: "บันทึกรายรับ-รายจ่าย ตรวจสอบสลิป และสรุปงบดุล 7 หมวดหมู่"
  },
  {
    code: "donation.manage",
    labelTh: "ผู้สนับสนุน & ทำเนียบผู้บริจาค",
    labelEn: "Sponsors & Donations",
    descTh: "อนุมัติคำขอร่วมบริจาคและจัดการร้านค้าพันธมิตรสนามแข่ง"
  }
] as const;

function getOptionalAuth() {
  try {
    return useCurrentUser();
  } catch {
    return {
      currentUser: null,
      api: { csrfToken: null as string | null }
    };
  }
}

export function PermissionApprovalModal({
  open,
  onClose,
  requests,
  onReview,
  submittingId
}: {
  open: boolean;
  onClose: () => void;
  requests: AdminPermissionRequestItem[];
  onReview: (requestId: string, status: "APPROVED" | "REJECTED", note: string, durationHours?: number) => Promise<void>;
  submittingId: string | null;
}) {
  const [tab, setTab] = useState<"pending" | "roles" | "history">("pending");
  const [notes, setNotes] = useState<Record<string, string>>({});

  if (!open) return null;

  const pending = requests.filter((r) => r.status === "PENDING");
  const history = requests.filter((r) => r.status !== "PENDING");

  return (
    <div
      className="cc-rbac-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="cc-approval-center-title"
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className="cc-rbac-modal">
        <div className="cc-rbac-modal__head">
          <div>
            <h2 id="cc-approval-center-title" className="cc-rbac-modal__title">
              ศูนย์อนุมัติสิทธิ์ (RBAC Approval Center)
            </h2>
            <p className="finora-kpi-sub" style={{ margin: "4px 0 0" }}>
              ควบคุมการเข้าถึงโมดูลสำคัญ การเงิน เงินบริจาค และสิทธิ์ผู้ใช้ 5 ระดับ
            </p>
          </div>
          <button
            type="button"
            className="finora-header-cta is-secondary"
            aria-label="ปิดหน้าต่าง"
            onClick={onClose}
          >
            ✕
          </button>
        </div>

        <div className="cc-dept-pills" role="tablist" aria-label="Approval center tabs">
          <button
            type="button"
            role="tab"
            aria-selected={tab === "pending"}
            className={tab === "pending" ? "is-active" : ""}
            onClick={() => setTab("pending")}
          >
            คำขอรออนุมัติ ({pending.length})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === "roles"}
            className={tab === "roles" ? "is-active" : ""}
            onClick={() => setTab("roles")}
          >
            ตารางสิทธิ์ 5 ระดับ (5-Tier RBAC)
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === "history"}
            className={tab === "history" ? "is-active" : ""}
            onClick={() => setTab("history")}
          >
            ประวัติการพิจารณา ({history.length})
          </button>
        </div>

        <div className="cc-rbac-modal__body">
          {tab === "pending" ? (
            pending.length === 0 ? (
              <div className="finora-kpi-card" style={{ textAlign: "center", padding: "24px 16px" }}>
                <p className="finora-kpi-sub" style={{ margin: 0 }}>
                  ไม่มีคำขอเข้าถึงสิทธิ์ที่รอการอนุมัติในขณะนี้
                </p>
              </div>
            ) : (
              pending.map((req) => (
                <article key={req.requestId} className="finora-kpi-card">
                  <div className="finora-kpi-card-top">
                    <strong>{req.requesterName || req.requesterEmail || req.requesterUserId}</strong>
                    <span className="cc-pill cc-pill--warn">{req.moduleCode}</span>
                  </div>
                  <p className="finora-kpi-sub" style={{ margin: "6px 0" }}>
                    {req.reason} • {req.durationHours} ชม.
                  </p>
                  <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center", marginTop: 8 }}>
                    <input
                      type="text"
                      className="finora-filter-bar__search"
                      style={{ flex: 1, minWidth: 180 }}
                      placeholder="บันทึกเพิ่มเติม (ตัวเลือก)..."
                      value={notes[req.requestId] ?? ""}
                      onChange={(e) => setNotes((prev) => ({ ...prev, [req.requestId]: e.target.value }))}
                    />
                    <button
                      type="button"
                      className="finora-header-cta is-secondary tactile-btn"
                      disabled={submittingId === req.requestId}
                      onClick={() =>
                        void onReview(req.requestId, "REJECTED", notes[req.requestId] || "ปฏิเสธคำขอเข้าถึงสิทธิ์")
                      }
                    >
                      ปฏิเสธคำขอ
                    </button>
                    <button
                      type="button"
                      className="finora-header-cta is-primary tactile-btn"
                      disabled={submittingId === req.requestId}
                      onClick={() =>
                        void onReview(
                          req.requestId,
                          "APPROVED",
                          notes[req.requestId] || "อนุมัติการใช้งานสิทธิ์ตามคำขอ",
                          req.durationHours
                        )
                      }
                    >
                      อนุมัติสิทธิ์ ({req.durationHours} ชม.)
                    </button>
                  </div>
                </article>
              ))
            )
          ) : tab === "roles" ? (
            <div style={{ display: "grid", gap: 10 }}>
              {FIVE_TIER_ROLES.map((tier) => (
                <div key={tier.code} className="finora-kpi-card">
                  <div className="finora-kpi-card-top">
                    <strong>
                      {tier.labelTh} ({tier.labelEn})
                    </strong>
                    <span className="cc-pill cc-pill--info">{tier.code}</span>
                  </div>
                  <p className="finora-kpi-sub" style={{ margin: "6px 0 0" }}>
                    {tier.scope}
                  </p>
                </div>
              ))}
            </div>
          ) : history.length === 0 ? (
            <p className="finora-kpi-sub" style={{ textAlign: "center" }}>
              ยังไม่มีประวัติการอนุมัติในรอบปัจจุบัน
            </p>
          ) : (
            history.map((req) => (
              <article key={req.requestId} className="finora-kpi-card">
                <div className="finora-kpi-card-top">
                  <strong>{req.requesterName || req.requesterUserId}</strong>
                  <span className={`cc-pill ${req.status === "APPROVED" ? "cc-pill--good" : "cc-pill--bad"}`}>
                    {req.status}
                  </span>
                </div>
                <p className="finora-kpi-sub" style={{ margin: "6px 0 0" }}>
                  {req.moduleCode} — {req.reviewNote || req.reason}
                </p>
              </article>
            ))
          )}
        </div>
      </div>
    </div>
  );
}

export function ModuleRequestModal({
  open,
  onClose,
  onSubmit
}: {
  open: boolean;
  onClose: () => void;
  onSubmit: (payload: { moduleCode: string; reason: string; durationHours: number }) => Promise<void>;
}) {
  const [moduleCode, setModuleCode] = useState<string>("finance.manage");
  const [durationHours, setDurationHours] = useState<number>(24);
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  if (!open) return null;

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (!reason.trim()) {
      setError("กรุณาระบุเหตุผลความจำเป็นในการขอเข้าถึงโมดูลนี้");
      return;
    }
    setError(null);
    setSubmitting(true);
    try {
      await onSubmit({ moduleCode, reason: reason.trim(), durationHours });
      setReason("");
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "เกิดข้อผิดพลาดในการส่งคำขอ");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      className="cc-rbac-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="cc-request-module-title"
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className="cc-rbac-modal">
        <div className="cc-rbac-modal__head">
          <div>
            <h2 id="cc-request-module-title" className="cc-rbac-modal__title">
              ขออนุมัติโมดูลพิเศษ (Module Access Request)
            </h2>
            <p className="finora-kpi-sub" style={{ margin: "4px 0 0" }}>
              ระบบจะส่งคำขอไปยังซูเปอร์แอดมิน (Super Admin) เพื่อพิจารณาอนุมัติ
            </p>
          </div>
          <button
            type="button"
            className="finora-header-cta is-secondary"
            aria-label="ปิดหน้าต่าง"
            onClick={onClose}
          >
            ✕
          </button>
        </div>

        <form onSubmit={handleSubmit} className="cc-rbac-modal__body">
          {error ? (
            <p className="error" role="alert" style={{ margin: 0 }}>
              {error}
            </p>
          ) : null}

          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: 10 }}>
            {SPECIAL_MODULES.map((mod) => {
              const selected = moduleCode === mod.code;
              return (
                <button
                  key={mod.code}
                  type="button"
                  className="finora-kpi-card tactile-btn"
                  aria-pressed={selected}
                  style={{
                    textAlign: "left",
                    cursor: "pointer",
                    borderColor: selected ? "rgba(16, 185, 129, 0.7)" : undefined
                  }}
                  onClick={() => setModuleCode(mod.code)}
                >
                  <strong>{mod.labelTh}</strong>
                  <p className="finora-kpi-sub" style={{ margin: "4px 0 0" }}>
                    <code>{mod.code}</code> — {mod.descTh}
                  </p>
                </button>
              );
            })}
          </div>

          <div className="cc-dept-pills" role="group" aria-label="Access duration">
            {[
              { hours: 12, label: "12 ชั่วโมง" },
              { hours: 24, label: "24 ชั่วโมง (1 วัน)" },
              { hours: 48, label: "48 ชั่วโมง (2 วัน)" },
              { hours: 168, label: "7 วัน (1 สัปดาห์)" }
            ].map((opt) => (
              <button
                key={opt.hours}
                type="button"
                className={durationHours === opt.hours ? "is-active" : ""}
                onClick={() => setDurationHours(opt.hours)}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <label htmlFor="cc-module-request-reason" style={{ display: "grid", gap: 6 }}>
            <span className="finora-kpi-label">เหตุผลความจำเป็น</span>
            <textarea
              id="cc-module-request-reason"
              rows={3}
              className="finora-filter-bar__search"
              placeholder="ระบุวัตถุประสงค์ในการขอเข้าถึงโมดูล..."
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              required
            />
          </label>

          <div className="cc-rbac-modal__foot">
            <button type="button" className="finora-header-cta is-secondary" onClick={onClose}>
              ยกเลิก
            </button>
            <button type="submit" className="finora-header-cta is-primary tactile-btn" disabled={submitting}>
              {submitting ? "กำลังส่งคำขอ..." : "ส่งคำขออนุมัติสิทธิ์"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export function ArenaAdminHubPage({
  initialData,
  onNavigate
}: {
  initialData?: AdminHubInitialData;
  onNavigate?: (href: string) => void;
}) {
  const { currentUser, api } = getOptionalAuth();
  const { lang } = useArenaUi();
  const t = (th: string, en: string) => (lang === "th" ? th : en);

  const [activeDept, setActiveDept] = useState<AdminHubDepartmentId>("matches");
  const [matchSearchId, setMatchSearchId] = useState("");
  const [approvalOpen, setApprovalOpen] = useState(false);
  const [requestOpen, setRequestOpen] = useState(false);
  const [submittingId, setSubmittingId] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const [permissionRequests, setPermissionRequests] = useState<AdminPermissionRequestItem[]>(
    initialData?.permissionRequests ?? []
  );
  const [financeCount, setFinanceCount] = useState<number>(initialData?.financeEntriesCount ?? 0);
  const [sponsorsCount, setSponsorsCount] = useState<number>(initialData?.sponsorsCount ?? 0);
  const [athletesCount, setAthletesCount] = useState<number>(initialData?.athletesCount ?? 7);

  const resolvedRole = initialData?.roleOverride ?? currentUser?.role ?? "SUPER_ADMIN";
  const pendingCount = useMemo(
    () => permissionRequests.filter((r) => r.status === "PENDING").length,
    [permissionRequests]
  );

  const navigateTo = useCallback(
    (href: string) => {
      if (onNavigate) {
        onNavigate(href);
        return;
      }
      if (typeof window !== "undefined") {
        window.history.pushState({}, "", href);
        window.dispatchEvent(new PopStateEvent("popstate"));
      }
    },
    [onNavigate]
  );

  const loadHubMetrics = useCallback(async () => {
    if (typeof fetch !== "function") return;
    setLoading(true);
    const base = getDefaultApiBaseUrl();
    try {
      const [reqRes, finRes, spRes, athRes] = await Promise.all([
        fetch(`${base}/auth/permission-requests`, { credentials: "include" }).catch(() => null),
        fetch(`${base}/finance/entries`, { credentials: "include" }).catch(() => null),
        fetch(`${base}/sponsors`, { credentials: "include" }).catch(() => null),
        fetch(`${base}/athletes`, { credentials: "include" }).catch(() => null)
      ]);

      if (reqRes?.ok) {
        const json = (await reqRes.json()) as { data?: { requests?: AdminPermissionRequestItem[] } };
        if (Array.isArray(json.data?.requests)) {
          setPermissionRequests(json.data.requests);
        }
      }
      if (finRes?.ok) {
        const json = (await finRes.json()) as { data?: { entries?: unknown[] } };
        if (Array.isArray(json.data?.entries)) {
          setFinanceCount(json.data.entries.length);
        }
      }
      if (spRes?.ok) {
        const json = (await spRes.json()) as { data?: { sponsors?: unknown[] } };
        if (Array.isArray(json.data?.sponsors)) {
          setSponsorsCount(json.data.sponsors.length);
        }
      }
      if (athRes?.ok) {
        const json = (await athRes.json()) as { data?: { athletes?: unknown[] } };
        if (Array.isArray(json.data?.athletes)) {
          setAthletesCount(json.data.athletes.length);
        }
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (initialData) return;
    void loadHubMetrics();
  }, [initialData, loadHubMetrics]);

  async function handleReviewRequest(
    requestId: string,
    status: "APPROVED" | "REJECTED",
    note: string,
    durationHours?: number
  ) {
    setSubmittingId(requestId);
    setNotice(null);
    try {
      const headers: Record<string, string> = { "content-type": "application/json" };
      if (api?.csrfToken) headers["x-csrf-token"] = api.csrfToken;
      const res = await fetch(
        `${getDefaultApiBaseUrl()}/auth/permission-requests/${encodeURIComponent(requestId)}/review`,
        {
          method: "POST",
          credentials: "include",
          headers,
          body: JSON.stringify({ status, note, durationHours })
        }
      );
      if (res.ok) {
        setNotice(status === "APPROVED" ? "อนุมัติคำขอสิทธิ์เรียบร้อยแล้ว" : "ปฏิเสธคำขอสิทธิ์เรียบร้อยแล้ว");
        await loadHubMetrics();
      }
    } finally {
      setSubmittingId(null);
    }
  }

  async function handleSubmitModuleRequest(payload: {
    moduleCode: string;
    reason: string;
    durationHours: number;
  }) {
    const headers: Record<string, string> = { "content-type": "application/json" };
    if (api?.csrfToken) headers["x-csrf-token"] = api.csrfToken;
    const res = await fetch(`${getDefaultApiBaseUrl()}/auth/permission-requests`, {
      method: "POST",
      credentials: "include",
      headers,
      body: JSON.stringify(payload)
    });
    if (!res.ok) {
      throw new Error("ไม่สามารถส่งคำขอสิทธิ์ได้ในขณะนี้");
    }
    setNotice("ส่งคำขออนุมัติโมดูลพิเศษเรียบร้อยแล้ว");
    await loadHubMetrics();
  }

  function handleMatchSearchSubmit(event: FormEvent) {
    event.preventDefault();
    const id = matchSearchId.trim();
    if (!id) return;
    navigateTo(`/admin/matches/${encodeURIComponent(id)}/officials`);
  }

  function handleAnchor(event: React.MouseEvent<HTMLAnchorElement>, href: string) {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return;
    event.preventDefault();
    navigateTo(href);
  }

  const departments = useMemo(
    () => [
      {
        id: "matches" as const,
        labelTh: "การแข่งขัน",
        labelEn: "Matches",
        count: 5,
        badge: t("5 ส่วนงาน", "5 Modules"),
        title: t("การแข่งขัน & ทัวร์นาเมนต์", "Matches & Tournaments"),
        doneLabel: t("พร้อมใช้งาน: 5/5", "Ready: 5/5")
      },
      {
        id: "finance" as const,
        labelTh: "การเงิน & งบดุล",
        labelEn: "Finance",
        count: financeCount,
        badge: t(`${financeCount} รายการ`, `${financeCount} Entries`),
        title: t("การเงิน & งบดุล", "Finance Ledger"),
        doneLabel: t("งบดุล 7 หมวดหมู่", "7-Category Ledger")
      },
      {
        id: "sponsors" as const,
        labelTh: "ผู้สนับสนุน",
        labelEn: "Sponsors",
        count: sponsorsCount,
        badge: t(`${sponsorsCount} ราย`, `${sponsorsCount} Sponsors`),
        title: t("ผู้สนับสนุน & เงินบริจาค", "Sponsors & Donors"),
        doneLabel: t("พันธมิตรสนามแข่ง", "Arena Partners")
      },
      {
        id: "coach" as const,
        labelTh: "ผู้ฝึกสอน",
        labelEn: "Coach",
        count: athletesCount,
        badge: t(`${athletesCount} ผู้เล่น`, `${athletesCount} Players`),
        title: t("ผู้ฝึกสอน & จัดตัวผู้เล่น", "Coach Workspace"),
        doneLabel: t("จัดตัวจริง 5 คน", "5-Starter Lineup")
      },
      {
        id: "referee" as const,
        labelTh: "กรรมการ",
        labelEn: "Referee",
        count: 2,
        badge: "FIBA 2026",
        title: t("กรรมการตรวจรับรองรายชื่อ", "Referee Check-in"),
        doneLabel: t("โต๊ะผู้ตัดสินพร้อม", "Table Officials Ready")
      },
      {
        id: "athlete" as const,
        labelTh: "นักกีฬา",
        labelEn: "Athlete",
        count: athletesCount,
        badge: "PRO CARD",
        title: t("บัตรนักกีฬา & สถิติ", "Athlete Portal"),
        doneLabel: t("สถานะ: ยืนยันตัวตน", "Status: Verified")
      }
    ],
    [lang, financeCount, sponsorsCount, athletesCount]
  );

  return (
    <section className="panel public-standings admin-overview mender-seamless-admin">
      {/* Hero Header */}
      <div className="finora-kpi-header mender-admin-toolbar motion-stagger-enter">
        <div>
          <div className="finora-kpi-header-title-row">
            <h2 className="finora-kpi-header-title">
              {t("จัดการการแข่งขันและระบบสิทธิ์", "Match Administration & Access Control")}
            </h2>
            <span className="finora-live-badge">
              <span className="finora-live-badge-dot" aria-hidden="true" />
              <span>{resolvedRole}</span>
            </span>
          </div>
          <p className="finora-kpi-header-sub">
            {t(
              "ศูนย์ปฏิบัติการจัดการทัวร์นาเมนต์ เจ้าหน้าที่สนาม และการควบคุมสิทธิ์ 5 ระดับผู้ใช้ตามมาตรฐาน FIBA",
              "Tournament operations, court official assignments, and 5-tier role-based access control."
            )}
          </p>
        </div>

        <div className="finora-kpi-header-actions mender-admin-toolbar-actions">
          <button
            type="button"
            className="finora-header-cta is-secondary tactile-btn"
            disabled={loading}
            onClick={() => void loadHubMetrics()}
          >
            <span>{loading ? t("กำลังรีเฟรช...", "Refreshing...") : t("รีเฟรช", "Refresh")}</span>
          </button>
          <button
            type="button"
            className="finora-header-cta is-secondary tactile-btn"
            onClick={() => setRequestOpen(true)}
          >
            <span>{t("ขออนุมัติโมดูลพิเศษ", "Request Access")}</span>
          </button>
          <button
            type="button"
            className="finora-header-cta is-primary tactile-btn"
            onClick={() => setApprovalOpen(true)}
          >
            <span>
              {t("ศูนย์อนุมัติสิทธิ์", "Approvals")}
              {pendingCount > 0 ? ` (${pendingCount})` : ""}
            </span>
          </button>
        </div>
      </div>

      {notice ? (
        <p className="finora-kpi-sub" role="status" style={{ marginBottom: 12 }}>
          {notice}
        </p>
      ) : null}

      {/* 4 KPI Cards with Sparklines */}
      <section className="finora-kpi-section" aria-label={t("สรุปภาพรวมศูนย์ผู้ดูแล", "Admin Overview KPIs")}>
        <div className="finora-kpi-grid">
          <article data-kpi-card="true" className="finora-kpi-card motion-glass-interactive motion-stagger-enter">
            <div className="finora-kpi-card-top">
              <span className="finora-kpi-label">{t("ส่วนงานปฏิบัติการ", "Active Modules")}</span>
              <span className="finora-kpi-icon" aria-hidden="true">
                <ArenaIconTrophy size={16} />
              </span>
            </div>
            <div className="finora-kpi-value-row cc-kpi-body">
              <p data-kpi-value="true" className="finora-kpi-value tone-emerald">
                6
              </p>
              <ArenaSparkline tone="emerald" />
            </div>
            <p className="finora-kpi-sub">{t("พร้อมใช้งานครบทุกฝ่าย", "All operational workspaces ready")}</p>
          </article>

          <article data-kpi-card="true" className="finora-kpi-card motion-glass-interactive motion-stagger-enter">
            <div className="finora-kpi-card-top">
              <span className="finora-kpi-label">{t("คำขอรอพิจารณา", "Pending Requests")}</span>
              <span className="finora-kpi-icon" aria-hidden="true">
                <ArenaIconClock size={16} />
              </span>
            </div>
            <div className="finora-kpi-value-row cc-kpi-body">
              <p data-kpi-value="true" className="finora-kpi-value tone-amber">
                {pendingCount}
              </p>
              <ArenaSparkline tone="amber" />
            </div>
            <p className="finora-kpi-sub">{t("รายการคำขอสิทธิ์ 5 ระดับ", "5-tier RBAC approval queue")}</p>
          </article>

          <article data-kpi-card="true" className="finora-kpi-card motion-glass-interactive motion-stagger-enter">
            <div className="finora-kpi-card-top">
              <span className="finora-kpi-label">{t("รายการบัญชี & งบดุล", "Finance Entries")}</span>
              <span className="finora-kpi-icon" aria-hidden="true">
                <ArenaIconChart size={16} />
              </span>
            </div>
            <div className="finora-kpi-value-row cc-kpi-body">
              <p data-kpi-value="true" className="finora-kpi-value tone-cyan">
                {financeCount}
              </p>
              <ArenaSparkline tone="cyan" />
            </div>
            <p className="finora-kpi-sub">{t("ระบบบัญชีและตรวจสอบสลิป", "Ledger & slip verification")}</p>
          </article>

          <article data-kpi-card="true" className="finora-kpi-card motion-glass-interactive motion-stagger-enter">
            <div className="finora-kpi-card-top">
              <span className="finora-kpi-label">{t("ผู้สนับสนุน & นักกีฬา", "Sponsors & Roster")}</span>
              <span className="finora-kpi-icon" aria-hidden="true">
                <ArenaIconBasketball size={16} />
              </span>
            </div>
            <div className="finora-kpi-value-row cc-kpi-body">
              <p data-kpi-value="true" className="finora-kpi-value tone-sky">
                {sponsorsCount + athletesCount}
              </p>
              <ArenaSparkline tone="sky" />
            </div>
            <p className="finora-kpi-sub">
              {t(`สปอนเซอร์ ${sponsorsCount} • นักกีฬา ${athletesCount}`, `${sponsorsCount} sponsors • ${athletesCount} athletes`)}
            </p>
          </article>
        </div>
      </section>

      {/* 6 Department Filter Pills + Match ID Search */}
      <div
        className="zenyvo-standings-picker-container mender-admin-picker motion-stagger-enter"
        role="region"
        aria-label={t("เลือกโมดูลระบบผู้ดูแลและตัวกรอง", "Admin module selector and filters")}
      >
        <div className="zenyvo-standings-filter-row">
          <div className="zenyvo-tournament-filter-left">
            <span className="finora-filter-bar__label">
              <ArenaIconBolt size={14} />
              <span>{t("กรองส่วนงาน:", "Workspace:")}</span>
            </span>
            <div className="cc-dept-pills mender-admin-tab-pills" role="tablist">
              {departments.map((dept) => {
                const selected = activeDept === dept.id;
                return (
                  <button
                    key={dept.id}
                    type="button"
                    role="tab"
                    aria-selected={selected}
                    className={`mender-admin-pill tactile-btn${selected ? " is-active" : ""}`}
                    onClick={() => setActiveDept(dept.id)}
                  >
                    <span>{t(dept.labelTh, dept.labelEn)}</span>
                    <span className="mender-admin-pill__count">{dept.count}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <form className="cc-admin-match-search" onSubmit={handleMatchSearchSubmit} role="search">
            <input
              id="admin-match-search-input"
              name="adminMatchId"
              type="search"
              value={matchSearchId}
              onChange={(e) => setMatchSearchId(e.target.value)}
              placeholder={t("ค้นหารหัสนัดแข่งขัน (Match ID)...", "Search Match ID...")}
              aria-label={t("รหัสนัด", "Match ID")}
            />
            <button type="submit" className="finora-header-cta is-primary tactile-btn">
              {t("เปิดเจ้าหน้าที่", "Open Officials")}
            </button>
          </form>
        </div>
      </div>

      {/* Department Workspace Body */}
      <div className="zenyvo-standings-layer-wrap mender-admin-workspace" style={{ marginTop: 14 }}>
        {activeDept === "matches" ? (
          <div className="table-scroll">
            <table className="cc-table-stack">
              <thead>
                <tr>
                  <th>#</th>
                  <th>{t("ส่วนงานปฏิบัติการ", "Operations Module")}</th>
                  <th>{t("ขอบเขตหน้าที่", "Scope")}</th>
                  <th>{t("สิทธิ์ขั้นต่ำ", "Role")}</th>
                  <th>{t("สถานะ", "Status")}</th>
                  <th>{t("การดำเนินการ", "Action")}</th>
                </tr>
              </thead>
              <tbody>
                {[
                  {
                    no: 1,
                    title: t("จัดการทัวร์นาเมนต์ (Tournaments)", "Tournament Setup"),
                    scope: t("ตั้งค่าทัวร์นาเมนต์ สนาม ทีม และโปรแกรมแข่งขัน", "Configure tournaments, teams, and pairings"),
                    role: "ADMIN",
                    href: "/admin/tournaments",
                    cta: t("เปิดทัวร์นาเมนต์ ›", "Open Tournaments ›")
                  },
                  {
                    no: 2,
                    title: t("ปฏิบัติการสนามแข่งขัน (Court Operations)", "Court Operations"),
                    scope: t("ตรวจสอบสถานะสนาม ตรวจจับเวลาทับซ้อน และจัดสรรคู่แข่ง", "Monitor live courts, resolve conflicts & assign matches"),
                    role: "ADMIN",
                    href: "/admin/courts",
                    cta: t("เปิดสนามแข่งขัน ›", "Open Courts ›")
                  },
                  {
                    no: 3,
                    title: t("โปรไฟล์กติกา (Rule Profiles)", "Rule Profiles"),
                    scope: t("จัดการกติกา FIBA 5v5 / 3x3 เวลาควอเตอร์ Shot Clock และฟาวล์", "Manage FIBA 5v5 / 3x3 period, shot clock & foul rules"),
                    role: "ADMIN",
                    href: "/admin/rule-profiles",
                    cta: t("เปิดโปรไฟล์กติกา ›", "Open Rule Profiles ›")
                  },
                  {
                    no: 4,
                    title: t("บันทึกตรวจสอบระบบ (Global Audit Logs)", "Global Audit Logs"),
                    scope: t("ตรวจสอบประวัติคำสั่ง แก้ไขคะแนน และส่งออกรายงาน CSV", "Inspect global event history, corrections & CSV export"),
                    role: "ADMIN",
                    href: "/admin/audit-logs",
                    cta: t("เปิดบันทึกตรวจสอบ ›", "Open Audit Logs ›")
                  },
                  {
                    no: 5,
                    title: t("จัดการหน้าจอแสดงผล (Arena Display Screens)", "Arena Display Screens"),
                    scope: t("ควบคุมหน้าจอ LED 16:9 สลับซีนคะแนนสด ตารางแข่ง และสรุปผล", "Control 16:9 LED display scenes & live scoreboards"),
                    role: "ADMIN",
                    href: "/admin/display-screens",
                    cta: t("จัดการจอแสดงผล ›", "Manage Screens ›")
                  }
                ].map((row) => (
                  <tr key={row.href}>
                    <td data-label="#"><strong>{row.no}</strong></td>
                    <td data-label={t("ส่วนงานปฏิบัติการ", "Module")}><strong>{row.title}</strong></td>
                    <td data-label={t("ขอบเขตหน้าที่", "Scope")}>{row.scope}</td>
                    <td data-label={t("สิทธิ์ขั้นต่ำ", "Role")}><span className="cc-pill cc-pill--info">{row.role}</span></td>
                    <td data-label={t("สถานะ", "Status")}><span className="cc-pill cc-pill--good">{t("พร้อมใช้งาน", "Active")}</span></td>
                    <td data-label={t("การดำเนินการ", "Action")}>
                      <a
                        className="finora-header-cta is-secondary tactile-btn"
                        href={row.href}
                        onClick={(e) => handleAnchor(e, row.href)}
                      >
                        {row.cta}
                      </a>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : activeDept === "finance" ? (
          <div className="finora-kpi-grid">
            <article className="finora-kpi-card">
              <div className="finora-kpi-card-top">
                <strong>{t("สมุดบัญชีและงบดุลทัวร์นาเมนต์", "Tournament Finance Ledger")}</strong>
                <span className="cc-pill cc-pill--good">{financeCount} {t("รายการ", "entries")}</span>
              </div>
              <p className="finora-kpi-sub">
                {t("จัดการรายรับค่าสมัครทีม เงินสนับสนุน ค่าเช่าสนาม และค่าตอบแทนกรรมการ", "Manage team fees, sponsor funds, venue rentals, and referee payouts.")}
              </p>
              <div className="button-row" style={{ marginTop: 10 }}>
                <a className="finora-header-cta is-primary tactile-btn" href="/finance" onClick={(e) => handleAnchor(e, "/finance")}>
                  {t("เปิดสมุดบัญชีการเงิน", "Open Finance Ledger")}
                </a>
                <button type="button" className="finora-header-cta is-secondary tactile-btn" onClick={() => setRequestOpen(true)}>
                  {t("ขอสิทธิ์ finance.manage", "Request finance.manage")}
                </button>
              </div>
            </article>
          </div>
        ) : activeDept === "sponsors" ? (
          <div className="finora-kpi-grid">
            <article className="finora-kpi-card">
              <div className="finora-kpi-card-top">
                <strong>{t("ผู้สนับสนุน & ทำเนียบผู้บริจาค", "Sponsors & Donors Hall")}</strong>
                <span className="cc-pill cc-pill--info">{sponsorsCount} {t("ผู้สนับสนุน", "sponsors")}</span>
              </div>
              <p className="finora-kpi-sub">
                {t("บริหารจัดการร้านค้าพันธมิตรและอนุมัติรายการร่วมบริจาคกองทุนนักกีฬา", "Manage arena partner shops and approve youth athlete fund pledges.")}
              </p>
              <div className="button-row" style={{ marginTop: 10 }}>
                <a className="finora-header-cta is-primary tactile-btn" href="/sponsors" onClick={(e) => handleAnchor(e, "/sponsors")}>
                  {t("เปิดหน้าผู้สนับสนุน", "View Sponsors")}
                </a>
                <a className="finora-header-cta is-secondary tactile-btn" href="/donations" onClick={(e) => handleAnchor(e, "/donations")}>
                  {t("ทำเนียบผู้บริจาค", "Donor Hall")}
                </a>
              </div>
            </article>
          </div>
        ) : activeDept === "coach" ? (
          <div className="finora-kpi-grid">
            <article className="finora-kpi-card">
              <div className="finora-kpi-card-top">
                <strong>{t("พื้นที่ทำงานผู้ฝึกสอน & จัดตัว 5 ตัวจริง", "Coach Roster & Lineup Builder")}</strong>
                <span className="cc-pill cc-pill--info">{athletesCount} {t("นักกีฬา", "athletes")}</span>
              </div>
              <p className="finora-kpi-sub">
                {t("เลือกแมตช์เพื่อจัดการรายชื่อนักกีฬา กัปตันทีม และ 5 ผู้เล่นตัวจริงก่อนลงสนาม", "Open match rosters to confirm players, captains, and starting five lineups.")}
              </p>
              <div className="button-row" style={{ marginTop: 10 }}>
                <a className="finora-header-cta is-primary tactile-btn" href="/admin/matches" onClick={(e) => handleAnchor(e, "/admin/matches")}>
                  {t("จัดการรายชื่อตามแมตช์", "Manage Match Rosters")}
                </a>
              </div>
            </article>
          </div>
        ) : activeDept === "referee" ? (
          <div className="finora-kpi-grid">
            <article className="finora-kpi-card">
              <div className="finora-kpi-card-top">
                <strong>{t("โต๊ะผู้ตัดสินและเจ้าหน้าที่ควบคุมสนาม", "Referee & Table Officials Console")}</strong>
                <span className="cc-pill cc-pill--good">FIBA 2026</span>
              </div>
              <p className="finora-kpi-sub">
                {t("เข้าสู่ห้องควบคุมคะแนนสด นาฬิกา 24 วินาที ฟาวล์ทีม และยืนยันผลการแข่งขัน", "Launch live scoring, 24s shot clock, team fouls, and official match sign-off.")}
              </p>
              <div className="button-row" style={{ marginTop: 10 }}>
                <a className="finora-header-cta is-primary tactile-btn" href="/operator/matches" onClick={(e) => handleAnchor(e, "/operator/matches")}>
                  <ArenaIconCalendar size={15} />
                  <span>{t("เปิดห้องควบคุมสนาม (Operator Room)", "Open Operator Room")}</span>
                </a>
              </div>
            </article>
          </div>
        ) : (
          <div className="finora-kpi-grid">
            <article className="finora-kpi-card">
              <div className="finora-kpi-card-top">
                <strong>{t("พอร์ทัลนักกีฬาดิจิทัล & สถิติอาชีพ", "Digital Athlete Portal & Career Stats")}</strong>
                <span className="cc-pill cc-pill--good">
                  <ArenaIconCheck size={13} /> PRO CARD
                </span>
              </div>
              <p className="finora-kpi-sub">
                {t("ตรวจสอบบัตรนักกีฬา หมายเลขเสื้อ ประวัติการลงสนาม และสถิติแต้มเฉลี่ย", "Inspect athlete digital ID cards, jersey numbers, and career box scores.")}
              </p>
              <div className="button-row" style={{ marginTop: 10 }}>
                <a className="finora-header-cta is-primary tactile-btn" href="/profile" onClick={(e) => handleAnchor(e, "/profile")}>
                  {t("เปิดโปรไฟล์และสถิตินักกีฬา", "Open Athlete Profile")}
                </a>
              </div>
            </article>
          </div>
        )}
      </div>

      <PermissionApprovalModal
        open={approvalOpen}
        onClose={() => setApprovalOpen(false)}
        requests={permissionRequests}
        onReview={handleReviewRequest}
        submittingId={submittingId}
      />

      <ModuleRequestModal
        open={requestOpen}
        onClose={() => setRequestOpen(false)}
        onSubmit={handleSubmitModuleRequest}
      />
    </section>
  );
}
