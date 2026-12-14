import React, { useCallback, useEffect, useState, type FormEvent } from "react";
import { useCurrentUser } from "../auth/AuthProvider";
import { getDefaultApiBaseUrl } from "../lib/apiClient";
import { useArenaUi } from "./ArenaScoreShell";

type DashboardData = {
  profile: {
    displayName: string;
    username: string | null;
    email: string | null;
    profileImage: string | null;
  };
  profileEditable: boolean;
  roles: string[];
  teams: Array<{
    tournamentId: string;
    teamId: string;
    teamName: string;
    tournamentName: string;
    jerseyNumber: string | null;
  }>;
  matches: Array<{
    matchId: string;
    scheduledAt: string | null;
    status: string;
    tournamentName: string;
    homeName: string | null;
    awayName: string | null;
  }>;
  personalStats: {
    overall: {
      totalMatches: number;
      matchesPlayed: number;
      totalPoints: number;
      totalFouls: number;
      ppg: number;
    };
  };
  requests: Array<{
    requestId: string;
    requesterName?: string | null;
    moduleCode: string;
    reason: string;
    durationHours: number;
    status: string;
    createdAt: string;
  }>;
  systemSummary?: {
    totalTournaments: number;
    totalTeams: number;
    activeMatches: number;
    totalUsers: number;
  };
};

export function ArenaUserProfilePage() {
  const { currentUser, state } = useCurrentUser();
  const csrfToken = state.csrfToken ?? currentUser?.csrfToken;
  const { lang } = useArenaUi();
  const [dashboard, setDashboard] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [displayName, setDisplayName] = useState("");
  const [profileMsg, setProfileMsg] = useState<string | null>(null);

  const [moduleCode, setModuleCode] = useState("finance.manage");
  const [reason, setReason] = useState("");
  const [durationHours, setDurationHours] = useState("24");
  const [reqMsg, setReqMsg] = useState<string | null>(null);

  const t = (th: string, en: string) => (lang === "th" ? th : en);

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`${getDefaultApiBaseUrl()}/user/dashboard`, {
        credentials: "include"
      });
      if (!res.ok) {
        setError(t("ไม่สามารถโหลดข้อมูลโปรไฟล์ได้", "Failed to load profile dashboard."));
        return;
      }
      const json = (await res.json()) as { data?: DashboardData };
      if (json.data) {
        setDashboard(json.data);
        setDisplayName(json.data.profile.displayName);
      }
    } catch {
      setError(t("เชื่อมต่อเซิร์ฟเวอร์ไม่สำเร็จ", "Network error loading dashboard."));
    } finally {
      setLoading(false);
    }
  }, [lang]);

  useEffect(() => {
    void loadDashboard();
  }, [loadDashboard]);

  async function onSaveName(event: FormEvent) {
    event.preventDefault();
    setProfileMsg(null);
    const headers: Record<string, string> = { "content-type": "application/json" };
    if (csrfToken) headers["x-csrf-token"] = csrfToken;

    const res = await fetch(`${getDefaultApiBaseUrl()}/user/profile`, {
      method: "PUT",
      credentials: "include",
      headers,
      body: JSON.stringify({ displayName: displayName.trim() })
    });
    if (res.ok) {
      setProfileMsg(t("บันทึกชื่อที่แสดงเรียบร้อย", "Display name updated."));
      void loadDashboard();
    } else {
      setProfileMsg(t("ไม่สามารถอัปเดตชื่อได้", "Failed to update display name."));
    }
  }

  async function onRequestPermission(event: FormEvent) {
    event.preventDefault();
    setReqMsg(null);
    const headers: Record<string, string> = { "content-type": "application/json" };
    if (csrfToken) headers["x-csrf-token"] = csrfToken;

    const res = await fetch(`${getDefaultApiBaseUrl()}/auth/permission-requests`, {
      method: "POST",
      credentials: "include",
      headers,
      body: JSON.stringify({
        moduleCode,
        reason: reason.trim(),
        durationHours: Number(durationHours) || 24
      })
    });
    if (res.ok) {
      setReason("");
      setReqMsg(t("ส่งคำขอสิทธิ์เรียบร้อยแล้ว", "Permission request submitted."));
      void loadDashboard();
    } else {
      setReqMsg(t("ส่งคำขอสิทธิ์ไม่สำเร็จ", "Could not submit permission request."));
    }
  }

  async function onReviewRequest(requestId: string, status: "APPROVED" | "REJECTED") {
    const headers: Record<string, string> = { "content-type": "application/json" };
    if (csrfToken) headers["x-csrf-token"] = csrfToken;
    await fetch(
      `${getDefaultApiBaseUrl()}/auth/permission-requests/${encodeURIComponent(requestId)}/review`,
      {
        method: "POST",
        credentials: "include",
        headers,
        body: JSON.stringify({ status })
      }
    );
    void loadDashboard();
  }

  if (loading) {
    return (
      <div className="finora-home-stage">
        <section className="panel">
          <p className="finora-kpi-sub">
            {t("กำลังโหลดแดชบอร์ดส่วนตัว...", "Loading your ArenaScore dashboard...")}
          </p>
        </section>
      </div>
    );
  }

  if (error || !dashboard) {
    return (
      <div className="finora-home-stage">
        <section className="panel">
          <p className="error">{error ?? "Dashboard unavailable"}</p>
        </section>
      </div>
    );
  }

  const isSuperAdmin = currentUser?.role === "SUPER_ADMIN";

  return (
    <div className="finora-home-stage">
      <div className="zenyvo-home-container">
        <section className="finora-kpi-section">
          <div className="finora-kpi-header motion-stagger-enter">
            <div>
              <div className="finora-kpi-header-title-row">
                <h2 className="finora-kpi-header-title">
                  {dashboard.profile.displayName}
                </h2>
                <span className="finora-live-badge">
                  <span className="motion-live-dot" aria-hidden="true" />
                  <span>{dashboard.roles.join(" · ")}</span>
                </span>
              </div>
              <p className="finora-kpi-header-sub">
                {dashboard.profile.email ?? "—"} · {dashboard.profile.username ?? "—"}
              </p>
            </div>
            <div className="finora-kpi-header-actions">
              <a className="finora-header-cta is-secondary tactile-btn" href="/public/tournaments">
                <span>{t("ดูทัวร์นาเมนต์", "Tournaments")}</span>
              </a>
              {isSuperAdmin || dashboard.roles.includes("ADMIN") ? (
                <a className="finora-header-cta is-primary tactile-btn" href="/finance">
                  <span>{t("จัดการการเงิน", "Finance")}</span>
                </a>
              ) : null}
            </div>
          </div>

          <div className="finora-kpi-grid">
            <article className="finora-kpi-card motion-glass-interactive">
              <div className="finora-kpi-card-top">
                <span className="finora-kpi-label">{t("แมตช์ที่ลงเล่น", "Matches Played")}</span>
                <span className="finora-kpi-icon" aria-hidden="true">🏀</span>
              </div>
              <p className="finora-kpi-value tone-emerald">
                {dashboard.personalStats.overall.matchesPlayed}
              </p>
              <p className="finora-kpi-sub">
                {t(
                  `จากทั้งหมด ${dashboard.personalStats.overall.totalMatches} แมตช์`,
                  `of ${dashboard.personalStats.overall.totalMatches} total`
                )}
              </p>
            </article>

            <article className="finora-kpi-card motion-glass-interactive">
              <div className="finora-kpi-card-top">
                <span className="finora-kpi-label">{t("คะแนนรวม", "Total Points")}</span>
                <span className="finora-kpi-icon" aria-hidden="true">🔥</span>
              </div>
              <p className="finora-kpi-value tone-cyan">
                {dashboard.personalStats.overall.totalPoints}
              </p>
              <p className="finora-kpi-sub">PPG: {dashboard.personalStats.overall.ppg}</p>
            </article>

            <article className="finora-kpi-card motion-glass-interactive">
              <div className="finora-kpi-card-top">
                <span className="finora-kpi-label">{t("ฟาวล์รวม", "Total Fouls")}</span>
                <span className="finora-kpi-icon" aria-hidden="true">🟨</span>
              </div>
              <p className="finora-kpi-value">{dashboard.personalStats.overall.totalFouls}</p>
              <p className="finora-kpi-sub">{t("บันทึกจาก Event Store", "Event-sourced")}</p>
            </article>

            <article className="finora-kpi-card motion-glass-interactive">
              <div className="finora-kpi-card-top">
                <span className="finora-kpi-label">{t("ทีมที่สังกัด", "Teams")}</span>
                <span className="finora-kpi-icon" aria-hidden="true">🛡️</span>
              </div>
              <p className="finora-kpi-value tone-sky">{dashboard.teams.length}</p>
              <p className="finora-kpi-sub">{t("รายการที่ลงทะเบียน", "Registered squads")}</p>
            </article>
          </div>
        </section>

        {dashboard.systemSummary ? (
          <section className="panel">
            <h3>{t("ภาพรวมระบบ (Admin Summary)", "System Overview (Admin)")}</h3>
            <div className="finora-kpi-grid">
              <div className="finora-kpi-card">
                <span className="finora-kpi-label">{t("ทัวร์นาเมนต์", "Tournaments")}</span>
                <p className="finora-kpi-value tone-emerald">{dashboard.systemSummary.totalTournaments}</p>
              </div>
              <div className="finora-kpi-card">
                <span className="finora-kpi-label">{t("ทีมทั้งหมด", "Teams")}</span>
                <p className="finora-kpi-value">{dashboard.systemSummary.totalTeams}</p>
              </div>
              <div className="finora-kpi-card">
                <span className="finora-kpi-label">{t("แมตช์ที่รอ/กำลังแข่ง", "Active Matches")}</span>
                <p className="finora-kpi-value tone-cyan">{dashboard.systemSummary.activeMatches}</p>
              </div>
              <div className="finora-kpi-card">
                <span className="finora-kpi-label">{t("ผู้ใช้งาน Active", "Active Users")}</span>
                <p className="finora-kpi-value tone-sky">{dashboard.systemSummary.totalUsers}</p>
              </div>
            </div>
          </section>
        ) : null}

        <section className="panel">
          <h3>{t("แก้ไขข้อมูลบัญชีผู้ใช้", "Edit Account Profile")}</h3>
          <form onSubmit={onSaveName} className="form-grid" style={{ maxWidth: 460 }}>
            <label>
              <span className="finora-kpi-sub">{t("ชื่อที่แสดง", "Display Name")}</span>
              <input
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                disabled={!dashboard.profileEditable}
                required
              />
            </label>
            {dashboard.profileEditable ? (
              <button type="submit" className="finora-header-cta is-primary tactile-btn">
                {t("บันทึกชื่อ", "Save Profile")}
              </button>
            ) : null}
            {profileMsg ? <p className="finora-kpi-sub">{profileMsg}</p> : null}
          </form>
        </section>

        <section className="panel">
          <h3>
            {isSuperAdmin
              ? t("คำขอสิทธิ์ชั่วคราวที่รออนุมัติ (Super Admin)", "Pending Permission Requests")
              : t("ขอสิทธิ์เข้าถึงโมดูลพิเศษชั่วคราว", "Request Temporary Module Permission")}
          </h3>

          {!isSuperAdmin ? (
            <form onSubmit={onRequestPermission} className="form-grid" style={{ maxWidth: 480, marginBottom: 18 }}>
              <select value={moduleCode} onChange={(e) => setModuleCode(e.target.value)}>
                <option value="finance.manage">finance.manage — จัดการรายรับ-รายจ่าย</option>
                <option value="donation.manage">donation.manage — จัดการสปอนเซอร์ & บริจาค</option>
                <option value="match.override">match.override — ปรับแก้แมตช์ฉุกเฉิน</option>
                <option value="staff.manage">staff.manage — จัดการเจ้าหน้าที่สนาม</option>
              </select>
              <input
                placeholder={t("เหตุผลการขอสิทธิ์", "Reason for access")}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                required
              />
              <input
                type="number"
                min={1}
                max={720}
                value={durationHours}
                onChange={(e) => setDurationHours(e.target.value)}
              />
              <button type="submit" className="finora-header-cta is-primary tactile-btn">
                {t("ส่งคำขอสิทธิ์", "Submit Request")}
              </button>
              {reqMsg ? <p className="finora-kpi-sub">{reqMsg}</p> : null}
            </form>
          ) : null}

          {dashboard.requests.length === 0 ? (
            <p className="finora-kpi-sub">{t("ไม่มีรายการคำขอสิทธิ์", "No permission requests.")}</p>
          ) : (
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>Module</th>
                    <th>{t("เหตุผล", "Reason")}</th>
                    <th>{t("สถานะ", "Status")}</th>
                    {isSuperAdmin ? <th>{t("อนุมัติ", "Action")}</th> : null}
                  </tr>
                </thead>
                <tbody>
                  {dashboard.requests.map((r) => (
                    <tr key={r.requestId}>
                      <td><code>{r.moduleCode}</code></td>
                      <td>{r.reason}</td>
                      <td><span className="finora-live-badge">{r.status}</span></td>
                      {isSuperAdmin ? (
                        <td style={{ display: "flex", gap: 8 }}>
                          <button
                            type="button"
                            className="finora-header-cta is-primary tactile-btn"
                            onClick={() => void onReviewRequest(r.requestId, "APPROVED")}
                          >
                            Approve
                          </button>
                          <button
                            type="button"
                            className="finora-header-cta is-secondary tactile-btn"
                            onClick={() => void onReviewRequest(r.requestId, "REJECTED")}
                          >
                            Reject
                          </button>
                        </td>
                      ) : null}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
