import React, { useCallback, useEffect, useMemo, useState } from "react";
import { getDefaultApiBaseUrl } from "../lib/apiClient";
import { useArenaUi } from "./ArenaScoreShell";

type ScheduleMatch = {
  matchId: string;
  matchCode?: string | null;
  status: string;
  scheduledAt?: string | null;
  homeTeamName?: string | null;
  awayTeamName?: string | null;
  homeScore?: number | null;
  awayScore?: number | null;
  courtName?: string | null;
  venueName?: string | null;
};

type ScheduleResponse = {
  tournament: {
    tournamentId: string;
    name: string;
    season?: string | null;
    status: string;
  };
  matches: ScheduleMatch[];
};

function classifyStatus(status: string): "live" | "finished" | "scheduled" {
  const s = status.toUpperCase();
  if (s === "LIVE" || s === "IN_PROGRESS" || s === "PAUSED") return "live";
  if (s === "FINISHED" || s === "FINAL" || s === "COMPLETED") return "finished";
  return "scheduled";
}

export function ArenaTournamentSchedulePage({ tournamentId }: { tournamentId: string }) {
  const { lang } = useArenaUi();
  const [data, setData] = useState<ScheduleResponse | null>(null);
  const [statusFilter, setStatusFilter] = useState<"all" | "live" | "scheduled" | "finished">("all");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const t = (th: string, en: string) => (lang === "th" ? th : en);

  const loadSchedule = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(
        `${getDefaultApiBaseUrl()}/public/tournaments/${encodeURIComponent(tournamentId)}/schedule`
      );
      if (!res.ok) {
        setError(t("ไม่สามารถโหลดโปรแกรมการแข่งขันได้", "Could not load tournament schedule."));
        return;
      }
      const json = (await res.json()) as { data?: ScheduleResponse };
      if (json.data) setData(json.data);
    } catch {
      setError(t("เชื่อมต่อเซิร์ฟเวอร์ไม่สำเร็จ", "Network error loading schedule."));
    } finally {
      setLoading(false);
    }
  }, [tournamentId, lang]);

  useEffect(() => {
    void loadSchedule();
  }, [loadSchedule]);

  const matches = data?.matches ?? [];
  const counts = useMemo(() => {
    let live = 0;
    let scheduled = 0;
    let finished = 0;
    for (const m of matches) {
      const c = classifyStatus(m.status);
      if (c === "live") live++;
      else if (c === "finished") finished++;
      else scheduled++;
    }
    return { total: matches.length, live, scheduled, finished };
  }, [matches]);

  const filtered = useMemo(
    () => matches.filter((m) => statusFilter === "all" || classifyStatus(m.status) === statusFilter),
    [matches, statusFilter]
  );

  const filterOptions: Array<{ value: "all" | "live" | "scheduled" | "finished"; th: string; en: string }> = [
    { value: "all", th: "ทั้งหมด", en: "All" },
    { value: "live", th: "กำลังแข่ง", en: "Live" },
    { value: "scheduled", th: "รอแข่งขัน", en: "Scheduled" },
    { value: "finished", th: "แข่งจบแล้ว", en: "Finished" }
  ];
  const filterIdx = Math.max(0, filterOptions.findIndex((o) => o.value === statusFilter));

  return (
    <div className="finora-home-stage">
      <div className="bg-grain finora-grain-layer" aria-hidden="true" />
      <div className="finora-ambient-orb finora-orb-emerald motion-ambient-orb" aria-hidden="true" />
      <div className="finora-ambient-orb finora-orb-cyan motion-ambient-orb-slow" aria-hidden="true" />

      <section className="panel public-portal public-schedule">
        <div className="page-header public-portal__hero zenyvo-schedule-hero motion-stagger-enter">
          <div>
            <div className="zenyvo-schedule-badge">
              <span className="zenyvo-pulse-dot" />
              <span>FIBA 2026 MATCH FIXTURES</span>
            </div>
            <h1>{t("โปรแกรมการแข่งขัน", "Public Schedule")}</h1>
            <p className="muted">
              {data?.tournament?.name ?? `Tournament ID: ${tournamentId}`} • {counts.total}{" "}
              {t("นัดการแข่งขันทั้งหมด", "Total matches")}
            </p>
          </div>
          <div className="button-row">
            <a
              className="finora-header-cta is-primary tactile-btn"
              aria-current="page"
              href={`/public/tournaments/${encodeURIComponent(tournamentId)}/schedule`}
            >
              <span>{t("โปรแกรมการแข่งขัน", "Schedule")}</span>
            </a>
            <a
              className="finora-header-cta is-secondary tactile-btn"
              href={`/public/tournaments/${encodeURIComponent(tournamentId)}/standings`}
            >
              <span>{t("ดูตารางคะแนน", "Open Standings")}</span>
            </a>
            <button
              type="button"
              className="finora-header-cta is-secondary tactile-btn"
              onClick={() => void loadSchedule()}
              disabled={loading}
            >
              <span>{loading ? t("กำลังรีเฟรช...", "Refreshing...") : t("รีเฟรช", "Refresh")}</span>
            </button>
          </div>
        </div>

        {error ? <p className="error">{error}</p> : null}

        <section className="finora-kpi-section" aria-label={t("สถิติโปรแกรมการแข่งขัน", "Schedule Overview KPIs")}>
          <div className="finora-kpi-grid">
            <article data-kpi-card="true" className="finora-kpi-card motion-glass-interactive">
              <div className="finora-kpi-card-top">
                <span className="finora-kpi-label">{t("แมตช์ทั้งหมด", "Total Fixtures")}</span>
                <span className="finora-kpi-icon" aria-hidden="true">📅</span>
              </div>
              <p data-kpi-value="true" className="finora-kpi-value">{counts.total}</p>
              <p className="finora-kpi-sub">{t("รายการในโปรแกรมนี้", "Fixtures in schedule")}</p>
            </article>

            <article data-kpi-card="true" className="finora-kpi-card motion-glass-interactive">
              <div className="finora-kpi-card-top">
                <span className="finora-kpi-label">{t("กำลังแข่งสด", "Live Now")}</span>
                <span className="finora-kpi-icon" aria-hidden="true">⚡</span>
              </div>
              <p data-kpi-value="true" className="finora-kpi-value tone-cyan">{counts.live}</p>
              <p className="finora-kpi-sub">{t("กำลังถ่ายทอดคะแนนสด", "Currently in play")}</p>
            </article>

            <article data-kpi-card="true" className="finora-kpi-card motion-glass-interactive">
              <div className="finora-kpi-card-top">
                <span className="finora-kpi-label">{t("รอแข่งขัน", "Scheduled")}</span>
                <span className="finora-kpi-icon" aria-hidden="true">⏳</span>
              </div>
              <p data-kpi-value="true" className="finora-kpi-value tone-emerald">{counts.scheduled}</p>
              <p className="finora-kpi-sub">{t("แมตช์ที่รอลงสนาม", "Upcoming tip-offs")}</p>
            </article>

            <article data-kpi-card="true" className="finora-kpi-card motion-glass-interactive">
              <div className="finora-kpi-card-top">
                <span className="finora-kpi-label">{t("แข่งจบแล้ว", "Completed")}</span>
                <span className="finora-kpi-icon" aria-hidden="true">🏁</span>
              </div>
              <p data-kpi-value="true" className="finora-kpi-value tone-sky">{counts.finished}</p>
              <p className="finora-kpi-sub">{t("บันทึกผลอย่างเป็นทางการ", "Official finals")}</p>
            </article>
          </div>
        </section>

        <div className="zenyvo-standings-filter-row" style={{ marginBottom: 16 }}>
          <div className="finora-segment-track is-4col no-print" role="tablist">
            <div
              className="motion-segment-thumb"
              aria-hidden="true"
              style={{ transform: `translateX(${filterIdx * 100}%)` }}
            />
            {filterOptions.map((opt) => (
              <button
                key={opt.value}
                type="button"
                role="tab"
                aria-selected={statusFilter === opt.value}
                className={`finora-segment-btn${statusFilter === opt.value ? " is-active" : ""}`}
                onClick={() => setStatusFilter(opt.value)}
              >
                <span>{t(opt.th, opt.en)}</span>
              </button>
            ))}
          </div>
        </div>

        {loading && !data ? (
          <p className="finora-kpi-sub">{t("กำลังโหลดโปรแกรมการแข่งขัน...", "Loading fixtures...")}</p>
        ) : filtered.length === 0 ? (
          <p className="finora-kpi-sub">{t("ยังไม่มีแมตช์ในหมวดนี้", "No matches in this filter.")}</p>
        ) : (
          <div className="finora-kpi-grid">
            {filtered.map((m) => (
              <article key={m.matchId} className="finora-kpi-card motion-glass-interactive">
                <div className="finora-kpi-card-top">
                  <span className="finora-kpi-sub">{m.courtName || m.matchCode || "Court"}</span>
                  <span className="finora-live-badge">{m.status}</span>
                </div>
                <strong style={{ fontSize: "1.02rem", margin: "6px 0" }}>
                  {m.homeTeamName || "Home"} {m.homeScore ?? 0} — {m.awayScore ?? 0} {m.awayTeamName || "Away"}
                </strong>
                {m.scheduledAt ? (
                  <p className="finora-kpi-sub">{new Date(m.scheduledAt).toLocaleString()}</p>
                ) : null}
                <div className="button-row" style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 10 }}>
                  <a className="finora-header-cta is-secondary tactile-btn" href={`/public/scoreboard/${m.matchId}`}>
                    {t("จอคะแนน", "Scoreboard")}
                  </a>
                  <a className="finora-header-cta is-secondary tactile-btn" href={`/public/display/${m.matchId}`}>
                    16:9
                  </a>
                  {classifyStatus(m.status) === "finished" ? (
                    <a className="finora-header-cta is-primary tactile-btn" href={`/public/match-summary/${m.matchId}`}>
                      {t("สรุปผล", "Summary")}
                    </a>
                  ) : null}
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
