import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { getDefaultApiBaseUrl } from "../lib/apiClient";
import {
  ArenaIconBasketball,
  ArenaIconCheck,
  ArenaIconClock,
  ArenaIconGlobe,
  ArenaIconLive,
  ArenaIconTrophy
} from "./ArenaIcons";
import { useArenaUi } from "./ArenaScoreShell";

export type StandingsTournamentOption = {
  tournamentId: string;
  name: string;
  status: string;
  matchCount?: number;
  liveMatchCount?: number;
  finishedMatchCount?: number;
};

export type PublicStandingRow = {
  rank?: number;
  teamId: string;
  teamName: string;
  played: number;
  wins: number;
  losses: number;
  pointsFor: number;
  pointsAgainst: number;
  pointDifferential: number;
  winPct?: number | null;
  recentForm?: Array<"W" | "L" | "T">;
  tieStatus?: "CLEAR" | "TIE_UNRESOLVED";
};

export type PublicStandingsResponseData = {
  tournamentId: string;
  tournamentName: string;
  isOfficial?: boolean;
  rulesNotice?: string;
  rows: PublicStandingRow[];
  summary?: {
    teamCount: number;
    finishedMatchCount: number;
    excludedMatchCount: number;
  };
};

export function formatStandingsWinPct(row: PublicStandingRow): string {
  if (typeof row.winPct === "number" && Number.isFinite(row.winPct)) {
    return `${(row.winPct * 100).toFixed(1)}%`;
  }
  if (row.played > 0) {
    return `${((row.wins / row.played) * 100).toFixed(1)}%`;
  }
  return "—";
}

export function ArenaTournamentStandingsPage({
  tournamentId,
  initialData,
  initialTournaments
}: {
  tournamentId?: string;
  initialData?: PublicStandingsResponseData | null;
  initialTournaments?: StandingsTournamentOption[];
}) {
  const { lang } = useArenaUi();
  const [tournaments, setTournaments] = useState<StandingsTournamentOption[]>(initialTournaments ?? []);
  const [statusFilter, setStatusFilter] = useState<"all" | "live" | "finished" | "upcoming">("all");
  const [search, setSearch] = useState("");
  const [selectedId, setSelectedId] = useState(tournamentId ?? initialData?.tournamentId ?? "");
  const [standings, setStandings] = useState<PublicStandingsResponseData | null>(initialData ?? null);
  const [loading, setLoading] = useState(!initialData);
  const [error, setError] = useState<string | null>(null);
  const trackRef = useRef<HTMLDivElement | null>(null);

  const t = (th: string, en: string) => (lang === "th" ? th : en);

  useEffect(() => {
    if (initialTournaments) return;
    let cancelled = false;
    fetch(`${getDefaultApiBaseUrl()}/public/tournaments`)
      .then((res) => (res.ok ? res.json() : null))
      .then((json: { data?: { tournaments?: StandingsTournamentOption[] } } | null) => {
        if (cancelled) return;
        const list = json?.data?.tournaments ?? [];
        setTournaments(list);
        if (!tournamentId && list.length > 0 && list[0]) {
          setSelectedId((prev) => prev || list[0]!.tournamentId);
        }
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [tournamentId, initialTournaments]);

  useEffect(() => {
    if (tournamentId) setSelectedId(tournamentId);
  }, [tournamentId]);

  const loadStandings = useCallback(async () => {
    if (!selectedId) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(
        `${getDefaultApiBaseUrl()}/public/tournaments/${encodeURIComponent(selectedId)}/standings`
      );
      if (!res.ok) {
        setError(t("ไม่สามารถโหลดตารางคะแนนได้", "Failed to load standings."));
        return;
      }
      const json = (await res.json()) as { data?: PublicStandingsResponseData };
      setStandings(json.data ?? null);
    } catch {
      setError(t("เชื่อมต่อเซิร์ฟเวอร์ไม่สำเร็จ", "Network error loading standings."));
    } finally {
      setLoading(false);
    }
  }, [selectedId, lang]);

  useEffect(() => {
    if (initialData && selectedId === initialData.tournamentId) return;
    void loadStandings();
  }, [loadStandings, initialData, selectedId]);

  const counts = useMemo(() => {
    let live = 0;
    let finished = 0;
    let upcoming = 0;
    for (const item of tournaments) {
      const l = Number(item.liveMatchCount ?? 0);
      const m = Number(item.matchCount ?? 0);
      const f = Number(item.finishedMatchCount ?? 0);
      if (l > 0) live++;
      else if (item.status === "COMPLETED" || item.status === "FINISHED" || (m > 0 && f >= m)) finished++;
      else upcoming++;
    }
    return { all: tournaments.length, live, finished, upcoming };
  }, [tournaments]);

  const filteredTournaments = useMemo(() => {
    const q = search.trim().toLowerCase();
    return tournaments.filter((item) => {
      const l = Number(item.liveMatchCount ?? 0);
      const m = Number(item.matchCount ?? 0);
      const f = Number(item.finishedMatchCount ?? 0);
      const isDone = item.status === "COMPLETED" || item.status === "FINISHED" || (m > 0 && f >= m);
      if (statusFilter === "live" && l <= 0) return false;
      if (statusFilter === "finished" && !(l === 0 && isDone)) return false;
      if (statusFilter === "upcoming" && (l > 0 || isDone)) return false;
      if (q && !item.name.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [tournaments, statusFilter, search]);

  const filterTabs = [
    { key: "all" as const, icon: <ArenaIconGlobe size={14} />, label: t("ทั้งหมด", "All"), count: counts.all },
    { key: "live" as const, icon: <ArenaIconLive size={14} />, label: t("กำลังแข่ง", "Live"), count: counts.live },
    { key: "finished" as const, icon: <ArenaIconCheck size={14} />, label: t("จบแล้ว", "Finished"), count: counts.finished },
    { key: "upcoming" as const, icon: <ArenaIconClock size={14} />, label: t("รอแข่ง", "Upcoming"), count: counts.upcoming }
  ];
  const activeFilterIdx = Math.max(0, filterTabs.findIndex((x) => x.key === statusFilter));

  function scrollCarousel(dir: "left" | "right") {
    trackRef.current?.scrollBy({ left: dir === "left" ? -320 : 320, behavior: "smooth" });
  }

  return (
    <div className="finora-home-stage mender-standings-stage">
      <section className="panel public-standings mender-seamless-standings">
        <div className="finora-kpi-header mender-standings-toolbar motion-stagger-enter">
          <div>
            <div className="finora-kpi-header-title-row">
              <h2 className="finora-kpi-header-title">
                {standings?.tournamentName || t("ตารางคะแนนและอันดับการแข่งขัน", "Standings & Official Rankings")}
              </h2>
              <span className="finora-live-badge">
                <span className="finora-live-badge-dot" aria-hidden="true" />
                <span>
                  {standings?.isOfficial
                    ? t("รับรองผลทางการ", "Official")
                    : t("ตารางคะแนนชั่วคราว (Provisional)", "Provisional Standings")}
                </span>
              </span>
            </div>
            <p className="finora-kpi-header-sub">
              {t(
                "เลือกทัวร์นาเมนต์เพื่อดูตารางคะแนน อัตราชนะ ฟอร์มล่าสุด และผลต่างแต้มจากแมตช์ที่จบแล้ว",
                "Select a tournament to inspect standings, win rate, recent form, and point differentials from finalized matches."
              )}
            </p>
          </div>

          <div className="finora-kpi-header-actions mender-standings-toolbar-actions">
            {selectedId ? (
              <>
                <button
                  type="button"
                  className="finora-header-cta is-secondary tactile-btn"
                  onClick={() => void loadStandings()}
                  disabled={loading}
                >
                  <span>{loading ? t("กำลังรีเฟรช...", "Refreshing...") : t("รีเฟรช", "Refresh")}</span>
                </button>
                <a
                  className="finora-header-cta is-primary tactile-btn"
                  href={`/public/tournaments/${encodeURIComponent(selectedId)}/schedule`}
                >
                  <span>{t("โปรแกรมการแข่งขัน", "Schedule")}</span>
                </a>
              </>
            ) : (
              <a className="finora-header-cta is-primary tactile-btn" href="/public/tournaments">
                <span>{t("ทัวร์นาเมนต์ทั้งหมด", "Tournaments")}</span>
              </a>
            )}
          </div>
        </div>

        {tournaments.length > 0 ? (
          <div
            className="zenyvo-standings-picker-container mender-standings-picker motion-stagger-enter"
            role="region"
            aria-label={t("เลือกทัวร์นาเมนต์และตัวกรอง", "Tournament selector and filters")}
          >
            <div className="zenyvo-standings-filter-row">
              <div className="finora-filter-bar__left">
                <span className="finora-filter-bar__label">{t("กรองสถานะ:", "Status:")}</span>
                <div className="finora-segment-track is-4col no-print" role="tablist">
                  <div
                    className="motion-segment-thumb"
                    aria-hidden="true"
                    style={{ transform: `translateX(${activeFilterIdx * 100}%)` }}
                  />
                  {filterTabs.map((tab) => (
                    <button
                      key={tab.key}
                      type="button"
                      role="tab"
                      aria-selected={statusFilter === tab.key}
                      className={`finora-segment-btn${statusFilter === tab.key ? " is-active" : ""}`}
                      onClick={() => setStatusFilter(tab.key)}
                    >
                      <span>{tab.icon} {tab.label}</span>
                      <span className="finora-segment-badge">{tab.count}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div className="mender-filter-bar-tools">
                <input
                  type="search"
                  className="finora-filter-bar__search"
                  placeholder={t("ค้นหาทัวร์นาเมนต์...", "Search tournament...")}
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
                <span className="mender-filter-count-pill">
                  {filteredTournaments.length} / {tournaments.length}
                </span>
              </div>
            </div>

            <div className="zenyvo-standings-carousel-wrap">
              <button
                type="button"
                className="zenyvo-carousel-btn btn-prev"
                aria-label="Previous"
                onClick={() => scrollCarousel("left")}
              >
                ‹
              </button>
              <div ref={trackRef} className="zenyvo-carousel-track">
                {filteredTournaments.map((item) => {
                  const isSelected = item.tournamentId === selectedId;
                  return (
                    <button
                      key={item.tournamentId}
                      type="button"
                      className={`zenyvo-standings-mini-card tactile-btn${isSelected ? " is-selected" : ""}`}
                      onClick={() => setSelectedId(item.tournamentId)}
                    >
                      <div className="zenyvo-mini-card-header">
                        <span className="mender-mini-card-emblem"><ArenaIconTrophy size={15} /></span>
                        <strong>{item.name}</strong>
                      </div>
                      <span className="finora-kpi-sub">
                        {item.status} · {item.matchCount ?? 0} {t("แมตช์", "matches")}
                      </span>
                    </button>
                  );
                })}
              </div>
              <button
                type="button"
                className="zenyvo-carousel-btn btn-next"
                aria-label="Next"
                onClick={() => scrollCarousel("right")}
              >
                ›
              </button>
            </div>
          </div>
        ) : null}

        {standings?.summary ? (
          <section className="finora-kpi-section" aria-label={t("สรุปตารางคะแนน", "Standings Summary")}>
            <div className="finora-kpi-grid">
              <article className="finora-kpi-card">
                <div className="finora-kpi-card-top">
                  <span className="finora-kpi-label">{t("จำนวนทีม", "Teams")}</span>
                  <span className="finora-kpi-icon" aria-hidden="true"><ArenaIconBasketball size={16} /></span>
                </div>
                <p className="finora-kpi-value">{standings.summary.teamCount}</p>
              </article>
              <article className="finora-kpi-card">
                <div className="finora-kpi-card-top">
                  <span className="finora-kpi-label">{t("แมตช์ที่นับผลแล้ว", "Finalized Counted")}</span>
                  <span className="finora-kpi-icon" aria-hidden="true"><ArenaIconCheck size={16} /></span>
                </div>
                <p className="finora-kpi-value tone-emerald">{standings.summary.finishedMatchCount}</p>
              </article>
              <article className="finora-kpi-card">
                <div className="finora-kpi-card-top">
                  <span className="finora-kpi-label">{t("รอแข่ง / กำลังแข่ง (ยังไม่นับ)", "Excluded (Live/Scheduled)")}</span>
                  <span className="finora-kpi-icon" aria-hidden="true"><ArenaIconClock size={16} /></span>
                </div>
                <p className="finora-kpi-value tone-cyan">{standings.summary.excludedMatchCount}</p>
              </article>
            </div>
          </section>
        ) : null}

        {standings && !standings.isOfficial && standings.rulesNotice ? (
          <div
            role="note"
            className="finora-kpi-card"
            style={{ marginBottom: 14, borderColor: "rgba(251, 191, 36, 0.35)" }}
          >
            <p className="finora-kpi-sub" style={{ margin: 0 }}>
              <strong>{t("หมายเหตุการจัดอันดับ:", "Standings Notice:")}</strong> {standings.rulesNotice}
            </p>
          </div>
        ) : null}

        {error ? <p className="error" role="alert">{error}</p> : null}

        {loading && !standings ? (
          <p className="finora-kpi-sub">{t("กำลังโหลดตารางคะแนน...", "Loading standings...")}</p>
        ) : !standings || standings.rows.length === 0 ? (
          <div className="finora-kpi-card" role="status" style={{ textAlign: "center", padding: "24px 16px" }}>
            <p className="finora-kpi-sub" style={{ marginBottom: 12 }}>
              {t("ยังไม่มีข้อมูลตารางคะแนนสำหรับทัวร์นาเมนต์นี้", "No standings rows available for this tournament yet.")}
            </p>
            <a className="finora-header-cta is-secondary tactile-btn" href="/public/tournaments">
              {t("กลับไปหน้ารายการทัวร์นาเมนต์", "Browse all tournaments")}
            </a>
          </div>
        ) : (
          <div className="table-scroll">
            <table className="cc-table-stack">
              <thead>
                <tr>
                  <th>#</th>
                  <th>{t("ทีม", "Team")}</th>
                  <th>{t("แข่ง", "P")}</th>
                  <th>{t("ชนะ", "W")}</th>
                  <th>{t("แพ้", "L")}</th>
                  <th>{t("ชนะ%", "Win%")}</th>
                  <th>{t("ได้", "PF")}</th>
                  <th>{t("เสีย", "PA")}</th>
                  <th>{t("ผลต่าง", "+/-")}</th>
                  <th>{t("ฟอร์ม", "Form")}</th>
                  <th>{t("สถานะ", "Status")}</th>
                </tr>
              </thead>
              <tbody>
                {standings.rows.map((row, idx) => {
                  const winPctRatio =
                    typeof row.winPct === "number" && Number.isFinite(row.winPct)
                      ? Math.max(0, Math.min(100, row.winPct * 100))
                      : row.played > 0
                        ? Math.max(0, Math.min(100, (row.wins / row.played) * 100))
                        : 0;
                  return (
                    <tr key={row.teamId}>
                      <td data-label="#"><strong>{row.rank ?? idx + 1}</strong></td>
                      <td data-label={t("ทีม", "Team")}><strong>{row.teamName}</strong></td>
                      <td data-label={t("แข่ง", "P")}>{row.played}</td>
                      <td data-label={t("ชนะ", "W")}>{row.wins}</td>
                      <td data-label={t("แพ้", "L")}>{row.losses}</td>
                      <td data-label={t("ชนะ%", "Win%")}>
                        <div className="cc-meter">
                          <div className="cc-meter__track" aria-hidden="true">
                            <span className="cc-meter__fill" style={{ width: `${winPctRatio.toFixed(1)}%` }} />
                          </div>
                          <span>{formatStandingsWinPct(row)}</span>
                        </div>
                      </td>
                      <td data-label={t("ได้", "PF")}>{row.pointsFor}</td>
                      <td data-label={t("เสีย", "PA")}>{row.pointsAgainst}</td>
                      <td data-label={t("ผลต่าง", "+/-")}>{row.pointDifferential > 0 ? `+${row.pointDifferential}` : row.pointDifferential}</td>
                      <td data-label={t("ฟอร์ม", "Form")}>
                        {row.recentForm && row.recentForm.length > 0
                          ? row.recentForm.join("-")
                          : "—"}
                      </td>
                      <td data-label={t("สถานะ", "Status")}>
                        {row.tieStatus === "TIE_UNRESOLVED" ? (
                          <span className="finora-live-badge">{t("รอตัดสินแต้มเท่า", "TIE_UNRESOLVED")}</span>
                        ) : (
                          <span className="finora-kpi-sub">{t("ปกติ", "CLEAR")}</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
