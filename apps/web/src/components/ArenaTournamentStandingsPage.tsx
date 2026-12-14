import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { getDefaultApiBaseUrl } from "../lib/apiClient";
import { useArenaUi } from "./ArenaScoreShell";

type TournamentOption = {
  tournamentId: string;
  name: string;
  status: string;
  matchCount?: number;
  liveMatchCount?: number;
  finishedMatchCount?: number;
};

type StandingRow = {
  rank: number;
  teamId: string;
  teamName: string;
  played: number;
  wins: number;
  losses: number;
  pointsFor: number;
  pointsAgainst: number;
  pointDifferential: number;
  winPct?: number;
};

type StandingsResponse = {
  tournamentId: string;
  tournamentName: string;
  isOfficial?: boolean;
  rulesNotice?: string;
  rows: StandingRow[];
  summary?: {
    teamCount: number;
    finishedMatchCount: number;
    excludedMatchCount: number;
  };
};

export function ArenaTournamentStandingsPage({ tournamentId }: { tournamentId?: string }) {
  const { lang } = useArenaUi();
  const [tournaments, setTournaments] = useState<TournamentOption[]>([]);
  const [statusFilter, setStatusFilter] = useState<"all" | "live" | "finished" | "upcoming">("all");
  const [search, setSearch] = useState("");
  const [selectedId, setSelectedId] = useState(tournamentId ?? "");
  const [standings, setStandings] = useState<StandingsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const trackRef = useRef<HTMLDivElement | null>(null);

  const t = (th: string, en: string) => (lang === "th" ? th : en);

  useEffect(() => {
    let cancelled = false;
    fetch(`${getDefaultApiBaseUrl()}/public/tournaments`)
      .then((res) => (res.ok ? res.json() : null))
      .then((json: { data?: { tournaments?: TournamentOption[] } } | null) => {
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
  }, [tournamentId]);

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
      const json = (await res.json()) as { data?: StandingsResponse };
      setStandings(json.data ?? null);
    } catch {
      setError(t("เชื่อมต่อเซิร์ฟเวอร์ไม่สำเร็จ", "Network error loading standings."));
    } finally {
      setLoading(false);
    }
  }, [selectedId, lang]);

  useEffect(() => {
    void loadStandings();
  }, [loadStandings]);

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
    { key: "all" as const, icon: "🌐", label: t("ทั้งหมด", "All"), count: counts.all },
    { key: "live" as const, icon: "🔴", label: t("กำลังแข่ง", "Live"), count: counts.live },
    { key: "finished" as const, icon: "🏁", label: t("จบแล้ว", "Finished"), count: counts.finished },
    { key: "upcoming" as const, icon: "⏳", label: t("รอแข่ง", "Upcoming"), count: counts.upcoming }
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
                  {standings?.isOfficial ? t("รับรองผลทางการ", "Official") : t("ซิงก์ตารางอัตโนมัติ", "Live Sync")}
                </span>
              </span>
            </div>
            <p className="finora-kpi-header-sub">
              {t(
                "เลือกทัวร์นาเมนต์เพื่อดูตารางคะแนน อัตราชนะ และผลต่างแต้มแบบเรียลไทม์",
                "Select a tournament to inspect live rankings, win rates, and point differentials."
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
                        <span className="mender-mini-card-emblem">🏆</span>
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

        {error ? <p className="error">{error}</p> : null}

        {loading && !standings ? (
          <p className="finora-kpi-sub">{t("กำลังโหลดตารางคะแนน...", "Loading standings...")}</p>
        ) : !standings || standings.rows.length === 0 ? (
          <p className="finora-kpi-sub">
            {t("ยังไม่มีข้อมูลตารางคะแนนสำหรับทัวร์นาเมนต์นี้", "No standings rows available for this tournament yet.")}
          </p>
        ) : (
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>#</th>
                  <th>{t("ทีม", "Team")}</th>
                  <th>{t("แข่ง", "P")}</th>
                  <th>{t("ชนะ", "W")}</th>
                  <th>{t("แพ้", "L")}</th>
                  <th>{t("ได้", "PF")}</th>
                  <th>{t("เสีย", "PA")}</th>
                  <th>{t("ผลต่าง", "+/-")}</th>
                </tr>
              </thead>
              <tbody>
                {standings.rows.map((row, idx) => (
                  <tr key={row.teamId}>
                    <td><strong>{row.rank ?? idx + 1}</strong></td>
                    <td><strong>{row.teamName}</strong></td>
                    <td>{row.played}</td>
                    <td>{row.wins}</td>
                    <td>{row.losses}</td>
                    <td>{row.pointsFor}</td>
                    <td>{row.pointsAgainst}</td>
                    <td>{row.pointDifferential > 0 ? `+${row.pointDifferential}` : row.pointDifferential}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
