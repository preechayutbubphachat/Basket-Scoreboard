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

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`${getDefaultApiBaseUrl()}/api/v1/user/dashboard`, {
        credentials: "include"
      });
      if (!res.ok) {
        setError(lang === "th" ? "ไม่สามารถโหลดข้อมูลโปรไฟล์ได้" : "Failed to load profile dashboard.");
        return;
      }
      const json = (await res.json()) as { data?: DashboardData };
      if (json.data) {
        setDashboard(json.data);
        setDisplayName(json.data.profile.displayName);
      }
    } catch {
      setError(lang === "th" ? "เชื่อมต่อเซิร์ฟเวอร์ไม่สำเร็จ" : "Network error loading dashboard.");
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

    const res = await fetch(`${getDefaultApiBaseUrl()}/api/v1/user/profile`, {
      method: "PUT",
      credentials: "include",
      headers,
      body: JSON.stringify({ displayName: displayName.trim() })
    });
    if (res.ok) {
      setProfileMsg(lang === "th" ? "บันทึกชื่อที่แสดงเรียบร้อย" : "Display name updated.");
      void loadDashboard();
    } else {
      setProfileMsg(lang === "th" ? "ไม่สามารถอัปเดตชื่อได้" : "Failed to update display name.");
    }
  }

  async function onRequestPermission(event: FormEvent) {
    event.preventDefault();
    setReqMsg(null);
    const headers: Record<string, string> = { "content-type": "application/json" };
    if (csrfToken) headers["x-csrf-token"] = csrfToken;

    const res = await fetch(`${getDefaultApiBaseUrl()}/api/v1/auth/permission-requests`, {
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
      setReqMsg(lang === "th" ? "ส่งคำขอสิทธิ์เรียบร้อยแล้ว" : "Permission request submitted.");
      void loadDashboard();
    } else {
      setReqMsg(lang === "th" ? "ส่งคำขอสิทธิ์ไม่สำเร็จ" : "Could not submit permission request.");
    }
  }

  async function onReviewRequest(requestId: string, status: "APPROVED" | "REJECTED") {
    const headers: Record<string, string> = { "content-type": "application/json" };
    if (csrfToken) headers["x-csrf-token"] = csrfToken;
    await fetch(
      `${getDefaultApiBaseUrl()}/api/v1/auth/permission-requests/${encodeURIComponent(requestId)}/review`,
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
      <section className="arena-section-card">
        <p className="arena-command-sub">
          {lang === "th" ? "กำลังโหลดแดชบอร์ดส่วนตัว..." : "Loading your ArenaScore dashboard..."}
        </p>
      </section>
    );
  }

  if (error || !dashboard) {
    return (
      <section className="arena-section-card">
        <p>{error ?? "Dashboard unavailable"}</p>
      </section>
    );
  }

  const isSuperAdmin = currentUser?.role === "SUPER_ADMIN";

  return (
    <>
      <h1 className="arena-page-title">
        {lang === "th" ? "โปรไฟล์และสถิติส่วนตัว" : "My Profile & Stats"}
      </h1>

      <section className="arena-kpi-grid">
        <article className="arena-kpi-card">
          <div className="arena-kpi-head">
            <span>{lang === "th" ? "แมตช์ที่ลงเล่น" : "Matches Played"}</span>
            <span>🏀</span>
          </div>
          <div className="arena-kpi-value arena-kpi-value--emerald">
            {dashboard.personalStats.overall.matchesPlayed}
          </div>
          <span className="arena-command-sub">
            {lang === "th"
              ? `จากทั้งหมด ${dashboard.personalStats.overall.totalMatches} แมตช์`
              : `of ${dashboard.personalStats.overall.totalMatches} total`}
          </span>
        </article>

        <article className="arena-kpi-card">
          <div className="arena-kpi-head">
            <span>{lang === "th" ? "คะแนนรวม" : "Total Points"}</span>
            <span>🔥</span>
          </div>
          <div className="arena-kpi-value arena-kpi-value--cyan">
            {dashboard.personalStats.overall.totalPoints}
          </div>
          <span className="arena-command-sub">
            PPG: {dashboard.personalStats.overall.ppg}
          </span>
        </article>

        <article className="arena-kpi-card">
          <div className="arena-kpi-head">
            <span>{lang === "th" ? "ฟาวล์รวม" : "Total Fouls"}</span>
            <span>🟨</span>
          </div>
          <div className="arena-kpi-value">{dashboard.personalStats.overall.totalFouls}</div>
          <span className="arena-command-sub">{lang === "th" ? "บันทึกจาก Event Store" : "Event-sourced"}</span>
        </article>

        <article className="arena-kpi-card">
          <div className="arena-kpi-head">
            <span>{lang === "th" ? "บทบาทในระบบ" : "Roles"}</span>
            <span>🛡️</span>
          </div>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginTop: 6 }}>
            {dashboard.roles.map((r) => (
              <span key={r} className="arena-badge">
                {r}
              </span>
            ))}
          </div>
        </article>
      </section>

      {dashboard.systemSummary ? (
        <section className="arena-section-card">
          <h3>{lang === "th" ? "ภาพรวมระบบ (Admin Summary)" : "System Overview (Admin)"}</h3>
          <div className="arena-kpi-grid">
            <div className="arena-item-card">
              <span className="arena-command-sub">{lang === "th" ? "ทัวร์นาเมนต์" : "Tournaments"}</span>
              <strong>{dashboard.systemSummary.totalTournaments}</strong>
            </div>
            <div className="arena-item-card">
              <span className="arena-command-sub">{lang === "th" ? "ทีมทั้งหมด" : "Teams"}</span>
              <strong>{dashboard.systemSummary.totalTeams}</strong>
            </div>
            <div className="arena-item-card">
              <span className="arena-command-sub">{lang === "th" ? "แมตช์ที่รอ/กำลังแข่ง" : "Active Matches"}</span>
              <strong>{dashboard.systemSummary.activeMatches}</strong>
            </div>
            <div className="arena-item-card">
              <span className="arena-command-sub">{lang === "th" ? "ผู้ใช้งาน Active" : "Active Users"}</span>
              <strong>{dashboard.systemSummary.totalUsers}</strong>
            </div>
          </div>
        </section>
      ) : null}

      <section className="arena-section-card">
        <h3>{lang === "th" ? "ข้อมูลบัญชีผู้ใช้" : "Account Details"}</h3>
        <form onSubmit={onSaveName} style={{ display: "grid", gap: 10, maxWidth: 460 }}>
          <label>
            <span className="arena-command-sub">{lang === "th" ? "ชื่อที่แสดง" : "Display Name"}</span>
            <input
              className="arena-input"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              disabled={!dashboard.profileEditable}
              required
            />
          </label>
          <div className="arena-command-sub">
            Email: {dashboard.profile.email ?? "—"} · Username: {dashboard.profile.username ?? "—"}
          </div>
          {dashboard.profileEditable ? (
            <div>
              <button type="submit" className="arena-cta-btn">
                {lang === "th" ? "บันทึกชื่อ" : "Save Profile"}
              </button>
            </div>
          ) : null}
          {profileMsg ? <p className="arena-command-sub">{profileMsg}</p> : null}
        </form>
      </section>

      <section className="arena-section-card">
        <h3>
          {isSuperAdmin
            ? lang === "th"
              ? "คำขอสิทธิ์ชั่วคราวที่รออนุมัติ (Super Admin)"
              : "Pending Permission Requests"
            : lang === "th"
              ? "ขอสิทธิ์เข้าถึงโมดูลพิเศษชั่วคราว"
              : "Request Temporary Module Permission"}
        </h3>

        {!isSuperAdmin ? (
          <form onSubmit={onRequestPermission} style={{ display: "grid", gap: 10, maxWidth: 460, marginBottom: 16 }}>
            <select
              className="arena-select"
              value={moduleCode}
              onChange={(e) => setModuleCode(e.target.value)}
            >
              <option value="finance.manage">finance.manage — จัดการรายรับ-รายจ่าย</option>
              <option value="donation.manage">donation.manage — จัดการสปอนเซอร์ & บริจาค</option>
              <option value="match.override">match.override — ปรับแก้แมตช์ฉุกเฉิน</option>
              <option value="staff.manage">staff.manage — จัดการเจ้าหน้าที่สนาม</option>
            </select>
            <input
              className="arena-input"
              placeholder={lang === "th" ? "เหตุผลการขอสิทธิ์" : "Reason for access"}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              required
            />
            <input
              className="arena-input"
              type="number"
              min={1}
              max={720}
              value={durationHours}
              onChange={(e) => setDurationHours(e.target.value)}
            />
            <div>
              <button type="submit" className="arena-cta-btn">
                {lang === "th" ? "ส่งคำขอสิทธิ์" : "Submit Request"}
              </button>
            </div>
            {reqMsg ? <p className="arena-command-sub">{reqMsg}</p> : null}
          </form>
        ) : null}

        {dashboard.requests.length === 0 ? (
          <p className="arena-command-sub">
            {lang === "th" ? "ไม่มีรายการคำขอสิทธิ์" : "No permission requests."}
          </p>
        ) : (
          <table className="arena-table">
            <thead>
              <tr>
                <th>Module</th>
                <th>{lang === "th" ? "เหตุผล" : "Reason"}</th>
                <th>{lang === "th" ? "สถานะ" : "Status"}</th>
                {isSuperAdmin ? <th>{lang === "th" ? "อนุมัติ" : "Action"}</th> : null}
              </tr>
            </thead>
            <tbody>
              {dashboard.requests.map((r) => (
                <tr key={r.requestId}>
                  <td><code>{r.moduleCode}</code></td>
                  <td>{r.reason}</td>
                  <td><span className="arena-badge">{r.status}</span></td>
                  {isSuperAdmin ? (
                    <td style={{ display: "flex", gap: 6 }}>
                      <button
                        type="button"
                        className="arena-cta-btn"
                        onClick={() => void onReviewRequest(r.requestId, "APPROVED")}
                      >
                        Approve
                      </button>
                      <button
                        type="button"
                        className="arena-ghost-btn"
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
        )}
      </section>
    </>
  );
}
