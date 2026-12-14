import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { getDefaultApiBaseUrl } from "../lib/apiClient";
import { fetchPublicJsonCached, invalidatePublicApiCache } from "../lib/publicApiCache";
import {
  ArenaIconBasketball,
  ArenaIconCalendar,
  ArenaIconCheck,
  ArenaIconClock,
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
  formatConfig?: {
    gameType?: string;
  } | null;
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

function handleGlassPointerMove(e: React.PointerEvent<HTMLElement>) {
  const rect = e.currentTarget.getBoundingClientRect();
  e.currentTarget.style.setProperty("--mx", `${e.clientX - rect.left}px`);
  e.currentTarget.style.setProperty("--my", `${e.clientY - rect.top}px`);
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
    fetchPublicJsonCached<{ data?: { tournaments?: StandingsTournamentOption[] } }>(
      `${getDefaultApiBaseUrl()}/public/tournaments`,
      15_000
    )
      .then((json) => {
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

  const loadStandings = useCallback(async (forceRefresh = false) => {
    if (!selectedId) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    const url = `${getDefaultApiBaseUrl()}/public/tournaments/${encodeURIComponent(selectedId)}/standings`;
    if (forceRefresh) {
      invalidatePublicApiCache(url);
    }
    try {
      const json = await fetchPublicJsonCached<{ data?: PublicStandingsResponseData }>(url, 15_000);
      if (!json) {
        setError(t("ไม่สามารถโหลดตารางคะแนนได้", "Failed to load standings."));
        return;
      }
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
    { key: "all" as const, label: t("ทั้งหมด", "All"), count: counts.all, isLive: false },
    { key: "live" as const, label: t("กำลังแข่ง", "Live"), count: counts.live, isLive: true },
    { key: "finished" as const, label: t("จบแล้ว", "Finished"), count: counts.finished, isLive: false },
    { key: "upcoming" as const, label: t("รอแข่ง", "Upcoming"), count: counts.upcoming, isLive: false }
  ];
  const activeFilterIdx = Math.max(0, filterTabs.findIndex((x) => x.key === statusFilter));

  function scrollCarousel(dir: "left" | "right") {
    trackRef.current?.scrollBy({ left: dir === "left" ? -320 : 320, behavior: "smooth" });
  }

  const gameType = standings?.formatConfig?.gameType;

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
              {gameType ? (
                <span className={`mender-game-type-pill is-${gameType}`}>
                  {gameType === "1v1" ? "1v1 Solo" : gameType === "3x3" ? "3x3 FIBA" : "5v5 Standard"}
                </span>
              ) : null}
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
                  onClick={() => void loadStandings(true)}
                  disabled={loading}
                >
                  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M21 12a9 9 0 1 1-9-9c2.52 0 4.93 1 6.74 2.74L21 8" />
                    <path d="M21 3v5h-5" />
                  </svg>
                  <span>{loading ? t("กำลังรีเฟรช...", "Refreshing...") : t("รีเฟรช", "Refresh")}</span>
                </button>
                <a
                  className="finora-header-cta is-primary tactile-btn"
                  href={`/public/tournaments/${encodeURIComponent(selectedId)}/schedule`}
                >
                  <ArenaIconCalendar size={15} />
                  <span>{t("โปรแกรมการแข่งขัน", "Schedule")}</span>
                </a>
              </>
            ) : (
              <a className="finora-header-cta is-primary tactile-btn" href="/public/tournaments">
                <ArenaIconBasketball size={15} />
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
                <span className="finora-filter-bar__label">
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3" />
                  </svg>
                  <span>{t("กรองสถานะ:", "Status:")}</span>
                </span>
                <div
                  className="finora-segment-track is-4col no-print"
                  role="tablist"
                  aria-label={t("สถานะทัวร์นาเมนต์", "Tournament status filter")}
                >
                  <div
                    className="motion-segment-thumb"
                    aria-hidden="true"
                    style={{ transform: `translateX(${activeFilterIdx * 100}%)` }}
                  />
                  {filterTabs.map((tab) => {
                    const isActive = statusFilter === tab.key;
                    return (
                      <button
                        key={tab.key}
                        type="button"
                        role="tab"
                        aria-selected={isActive}
                        className={`finora-segment-btn tactile-btn${isActive ? " is-active" : ""}`}
                        onClick={() => setStatusFilter(tab.key)}
                      >
                        {tab.isLive ? <span className="zenyvo-pulse-dot" aria-hidden="true" /> : null}
                        <span>{tab.label}</span>
                        <span className="finora-segment-badge">{tab.count}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="mender-filter-bar-tools">
                <div className="finora-filter-bar__search" role="search">
                  <svg
                    aria-hidden="true"
                    width="14"
                    height="14"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <circle cx="11" cy="11" r="8" />
                    <path d="m21 21-4.3-4.3" />
                  </svg>
                  <input
                    id="standings-search-input"
                    name="standingsSearch"
                    type="search"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder={t("ค้นหาชื่อทัวร์นาเมนต์...", "Search tournament...")}
                    aria-label={t("ค้นหาทัวร์นาเมนต์", "Search tournament")}
                  />
                  {search ? (
                    <button
                      type="button"
                      className="mender-search-clear-btn"
                      onClick={() => setSearch("")}
                      aria-label={t("ล้างคำค้นหา", "Clear search")}
                    >
                      ✕
                    </button>
                  ) : null}
                </div>
                <span className="mender-filter-count-pill">
                  {t(
                    `แสดง ${filteredTournaments.length}/${tournaments.length}`,
                    `${filteredTournaments.length}/${tournaments.length}`
                  )}
                </span>
              </div>
            </div>

            <div className="zenyvo-standings-carousel-wrap">
              <button
                type="button"
                className="zenyvo-carousel-btn btn-prev tactile-btn"
                aria-label={t("เลื่อนซ้าย", "Scroll left")}
                onClick={() => scrollCarousel("left")}
              >
                ‹
              </button>
              <div ref={trackRef} className="zenyvo-carousel-track" role="tablist">
                {filteredTournaments.map((item) => {
                  const isSelected = item.tournamentId === selectedId;
                  const isLive = Number(item.liveMatchCount ?? 0) > 0;
                  return (
                    <button
                      key={item.tournamentId}
                      type="button"
                      role="tab"
                      aria-selected={isSelected}
                      className={`zenyvo-standings-mini-card mender-standings-mini-card motion-glass-interactive tactile-btn ${isSelected ? "active" : ""}`}
                      onPointerMove={handleGlassPointerMove}
                      onClick={() => setSelectedId(item.tournamentId)}
                    >
                      <div className="zenyvo-mini-card-header">
                        <span className="mender-mini-card-emblem" aria-hidden="true">
                          <ArenaIconTrophy size={14} />
                        </span>
                        {isLive ? (
                          <span className="zenyvo-status-tag status-live">
                            <span className="zenyvo-pulse-dot" aria-hidden="true" />
                            <span>LIVE</span>
                          </span>
                        ) : (
                          <span className="zenyvo-mini-card-status">
                            {item.matchCount ?? 0} {t("นัด", "Matches")}
                          </span>
                        )}
                      </div>
                      <h3 className="zenyvo-mini-card-title">{item.name}</h3>
                      <div className="zenyvo-mini-card-footer">
                        <span className="mender-mini-card-progress">
                          {t("จบแล้ว:", "Done:")} {item.finishedMatchCount ?? 0}/{item.matchCount ?? 0}
                        </span>
                        <span className={`mender-mini-card-action${isSelected ? " is-selected" : ""}`}>
                          {isSelected ? t("กำลังดู ✓", "Viewing ✓") : t("เลือกดู ›", "Select ›")}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
              <button
                type="button"
                className="zenyvo-carousel-btn btn-next tactile-btn"
                aria-label={t("เลื่อนขวา", "Scroll right")}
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
              <article className="finora-kpi-card motion-glass-interactive" onPointerMove={handleGlassPointerMove}>
                <div className="finora-kpi-card-top">
                  <span className="finora-kpi-label">{t("จำนวนทีม", "Teams")}</span>
                  <span className="finora-kpi-icon" aria-hidden="true"><ArenaIconBasketball size={16} /></span>
                </div>
                <p className="finora-kpi-value">{standings.summary.teamCount}</p>
              </article>
              <article className="finora-kpi-card motion-glass-interactive" onPointerMove={handleGlassPointerMove}>
                <div className="finora-kpi-card-top">
                  <span className="finora-kpi-label">{t("แมตช์ที่นับผลแล้ว", "Finalized Counted")}</span>
                  <span className="finora-kpi-icon" aria-hidden="true"><ArenaIconCheck size={16} /></span>
                </div>
                <p className="finora-kpi-value tone-emerald">{standings.summary.finishedMatchCount}</p>
              </article>
              <article className="finora-kpi-card motion-glass-interactive" onPointerMove={handleGlassPointerMove}>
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
          <>
            <p className="standings-scroll-hint">
              {t("เลื่อนตารางเพื่อดูข้อมูลทุกคอลัมน์", "Scroll to see all columns")}
            </p>
            <div
              className="table-wrap zenyvo-standings-table-wrap mender-standings-table-wrap motion-glass-interactive motion-stagger-enter"
              onPointerMove={handleGlassPointerMove}
              role="region"
              aria-label={t(
                "ตารางคะแนน เลื่อนแนวนอนเพื่อดูทุกคอลัมน์",
                "Standings table, scroll horizontally for all columns"
              )}
              tabIndex={0}
            >
              <table className="finora-standings-table mender-standings-table cc-table-stack">
                <thead>
                  <tr>
                    <th scope="col" className="is-num">{t("อันดับ", "Rank")}</th>
                    <th scope="col">{t("ทีม", "Team")}</th>
                    <th scope="col" className="is-num">{t("แข่ง", "P")}</th>
                    <th scope="col" className="is-num">{t("ชนะ", "W")}</th>
                    <th scope="col" className="is-num">{t("แพ้", "L")}</th>
                    <th scope="col" className="is-num">{t("อัตราชนะ", "Win %")}</th>
                    <th scope="col" className="is-num">{t("ได้", "PF")}</th>
                    <th scope="col" className="is-num">{t("เสีย", "PA")}</th>
                    <th scope="col" className="is-num">{t("ผลต่าง", "Diff")}</th>
                    <th scope="col">{t("ฟอร์ม", "Form")}</th>
                    <th scope="col">{t("สถานะ", "Status")}</th>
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
                    const diffClass =
                      row.pointDifferential > 0
                        ? "is-pos"
                        : row.pointDifferential < 0
                          ? "is-neg"
                          : "is-zero";
                    return (
                      <tr key={row.teamId} className={idx < 3 ? `zenyvo-top-rank rank-${idx + 1}` : ""}>
                        <td className="is-num" data-label="#">
                          <span className={`mender-rank-badge${idx < 3 ? ` is-top-${idx + 1}` : ""}`}>
                            {row.rank ?? idx + 1}
                          </span>
                        </td>
                        <td data-label={t("ทีม", "Team")}>
                          <div className="mender-standings-team-cell">
                            <span
                              className="cc-match-card__avatar"
                              style={{ width: 24, height: 24, fontSize: "0.65rem" }}
                              aria-hidden="true"
                            >
                              {row.teamName.slice(0, 2).toUpperCase()}
                            </span>
                            <strong>{row.teamName}</strong>
                          </div>
                        </td>
                        <td className="is-num" data-label={t("แข่ง", "P")}>{row.played}</td>
                        <td className="is-num mender-stat-win" data-label={t("ชนะ", "W")}>{row.wins}</td>
                        <td className="is-num mender-stat-loss" data-label={t("แพ้", "L")}>{row.losses}</td>
                        <td className="is-num" data-label={t("ชนะ%", "Win%")}>
                          <div className="finora-winrate-cell cc-meter">
                            <span className="finora-winrate-label">{formatStandingsWinPct(row)}</span>
                            <div className="finora-winrate-track cc-meter__track" aria-hidden="true">
                              <div
                                className="finora-winrate-fill-wrap cc-meter__fill"
                                style={{ width: `${Math.max(winPctRatio > 0 ? 6 : 0, winPctRatio).toFixed(1)}%` }}
                              >
                                <div className="finora-winrate-fill motion-progress-sweep motion-progress-sheen" />
                              </div>
                            </div>
                          </div>
                        </td>
                        <td className="is-num" data-label={t("ได้", "PF")}>{row.pointsFor}</td>
                        <td className="is-num" data-label={t("เสีย", "PA")}>{row.pointsAgainst}</td>
                        <td className={`is-num mender-stat-diff ${diffClass}`} data-label={t("ผลต่าง", "+/-")}>
                          {row.pointDifferential > 0 ? `+${row.pointDifferential}` : row.pointDifferential}
                        </td>
                        <td data-label={t("ฟอร์ม", "Form")}>
                          {row.recentForm && row.recentForm.length > 0
                            ? row.recentForm.join("-")
                            : "—"}
                        </td>
                        <td className="mender-stat-tie" data-label={t("สถานะ", "Status")}>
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
          </>
        )}
      </section>
    </div>
  );
}
