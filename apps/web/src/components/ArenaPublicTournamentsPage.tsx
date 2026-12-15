import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useCurrentUser } from "../auth/AuthProvider";
import { getDefaultApiBaseUrl } from "../lib/apiClient";
import { fetchPublicJsonCached, invalidatePublicApiCache } from "../lib/publicApiCache";
import {
  ArenaIconBasketball,
  ArenaIconBolt,
  ArenaIconCalendar,
  ArenaIconChart,
  ArenaIconCheck,
  ArenaIconLive,
  ArenaIconSpark,
  ArenaIconTrophy,
  ArenaSparkline
} from "./ArenaIcons";
import { useArenaUi } from "./ArenaScoreShell";

export type PublicTournamentDirectoryItem = {
  tournamentId: string;
  name: string;
  season?: string | null;
  status: string;
  matchCount?: number;
  liveMatchCount?: number;
  finishedMatchCount?: number;
};

export type PublicTournamentSpotlightMatch = {
  matchId: string;
  tournamentId?: string;
  status: string;
  scheduledAt?: string | null;
  homeTeamName?: string | null;
  awayTeamName?: string | null;
  homeScore?: number | null;
  awayScore?: number | null;
  courtLabel?: string | null;
  venueLabel?: string | null;
};

function getOptionalAuth() {
  try {
    return useCurrentUser();
  } catch {
    return { currentUser: null };
  }
}

function teamInitials(name?: string | null, fallback = "TM"): string {
  const parts = (name ?? "").trim().split(/\s+/).filter(Boolean);
  const first = parts[0];
  const second = parts[1];
  if (!first) return fallback;
  if (!second) return first.slice(0, 2).toUpperCase();
  return `${first.charAt(0)}${second.charAt(0)}`.toUpperCase();
}

function classifyStatus(status: string): "live" | "finished" | "upcoming" {
  const s = status.trim().toUpperCase();
  if (s === "LIVE" || s === "IN_PROGRESS" || s === "PAUSED" || s === "OVERTIME") return "live";
  if (s === "COMPLETED" || s === "FINISHED" || s === "FINAL") return "finished";
  return "upcoming";
}

export function ArenaPublicTournamentsPage({
  initialTournaments,
  initialMatches,
  initialIsStaff
}: {
  initialTournaments?: PublicTournamentDirectoryItem[];
  initialMatches?: Record<string, PublicTournamentSpotlightMatch | null>;
  initialIsStaff?: boolean;
} = {}) {
  const { currentUser } = getOptionalAuth();
  const { lang } = useArenaUi();
  const t = (th: string, en: string) => (lang === "th" ? th : en);

  const [tournaments, setTournaments] = useState<PublicTournamentDirectoryItem[]>(initialTournaments ?? []);
  const [spotlights, setSpotlights] = useState<Record<string, PublicTournamentSpotlightMatch | null>>(
    initialMatches ?? {}
  );
  const [loading, setLoading] = useState(!initialTournaments);
  const [refreshing, setRefreshing] = useState(false);
  const [filter, setFilter] = useState<"all" | "live" | "finished" | "upcoming">("all");
  const [sortBy, setSortBy] = useState<"default" | "matches" | "name">("default");
  const [query, setQuery] = useState(() => {
    try {
      return new URLSearchParams(window.location.search).get("q") ?? "";
    } catch {
      return "";
    }
  });

  const isStaff =
    initialIsStaff !== undefined
      ? initialIsStaff
      : Boolean(
          currentUser &&
            [currentUser.role, ...(currentUser.roles ?? [])].some((r) =>
              ["SUPER_ADMIN", "ADMIN", "OPERATOR", "REFEREE", "SCORER"].includes(r)
            )
        );

  const loadTournaments = useCallback(async (force = false) => {
    const base = getDefaultApiBaseUrl();
    const url = `${base}/public/tournaments`;
    if (force) {
      setRefreshing(true);
      invalidatePublicApiCache(url);
    } else {
      setLoading(true);
    }
    try {
      const json = await fetchPublicJsonCached<{ data?: { tournaments?: PublicTournamentDirectoryItem[] } }>(
        url,
        15_000
      );
      if (json?.data?.tournaments) {
        setTournaments(json.data.tournaments);
      }
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    if (initialTournaments) return;
    void loadTournaments(false);
  }, [initialTournaments, loadTournaments]);

  const counts = useMemo(() => {
    let live = 0;
    let finished = 0;
    let upcoming = 0;
    let totalMatches = 0;
    let liveMatches = 0;
    let finishedMatches = 0;

    for (const item of tournaments) {
      const m = Number(item.matchCount ?? 0);
      const l = Number(item.liveMatchCount ?? 0);
      const f = Number(item.finishedMatchCount ?? 0);
      totalMatches += m;
      liveMatches += l;
      finishedMatches += f;

      const isDone =
        item.status.toUpperCase() === "COMPLETED" ||
        item.status.toUpperCase() === "FINISHED" ||
        (m > 0 && f >= m);
      if (l > 0) live++;
      else if (isDone) finished++;
      else upcoming++;
    }

    const upcomingMatches = Math.max(0, totalMatches - liveMatches - finishedMatches);
    return {
      all: tournaments.length,
      live,
      finished,
      upcoming,
      totalMatches,
      liveMatches,
      finishedMatches,
      upcomingMatches
    };
  }, [tournaments]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = tournaments.filter((item) => {
      const m = Number(item.matchCount ?? 0);
      const l = Number(item.liveMatchCount ?? 0);
      const f = Number(item.finishedMatchCount ?? 0);
      const isDone =
        item.status.toUpperCase() === "COMPLETED" ||
        item.status.toUpperCase() === "FINISHED" ||
        (m > 0 && f >= m);

      if (filter === "live" && l <= 0) return false;
      if (filter === "finished" && !(l === 0 && isDone)) return false;
      if (filter === "upcoming" && (l > 0 || isDone)) return false;
      if (q && !item.name.toLowerCase().includes(q) && !(item.season ?? "").toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });

    if (sortBy === "matches") {
      return [...list].sort((a, b) => Number(b.matchCount ?? 0) - Number(a.matchCount ?? 0));
    }
    if (sortBy === "name") {
      return [...list].sort((a, b) => a.name.localeCompare(b.name));
    }
    return list;
  }, [tournaments, filter, query, sortBy]);

  useEffect(() => {
    if (initialMatches || filtered.length === 0) return;
    let active = true;
    const base = getDefaultApiBaseUrl();
    const missing = filtered.slice(0, 12).filter((item) => !(item.tournamentId in spotlights));
    if (missing.length === 0) return;

    void Promise.allSettled(
      missing.map(async (item) => {
        const json = await fetchPublicJsonCached<{ data?: { matches?: PublicTournamentSpotlightMatch[] } }>(
          `${base}/public/tournaments/${encodeURIComponent(item.tournamentId)}/schedule`,
          15_000
        );
        const matches = json?.data?.matches ?? [];
        const liveMatch = matches.find((m) => classifyStatus(m.status) === "live");
        return { id: item.tournamentId, match: liveMatch ?? matches[0] ?? null };
      })
    ).then((results) => {
      if (!active) return;
      setSpotlights((prev) => {
        const next = { ...prev };
        for (const res of results) {
          if (res.status === "fulfilled" && res.value) {
            next[res.value.id] = res.value.match;
          }
        }
        return next;
      });
    });

    return () => {
      active = false;
    };
  }, [filtered, initialMatches, spotlights]);

  const filterTabs = [
    { key: "all" as const, label: t("ทั้งหมด", "All"), count: counts.all, isLive: false },
    { key: "live" as const, label: t("กำลังแข่ง", "Live"), count: counts.live, isLive: true },
    { key: "finished" as const, label: t("จบแล้ว", "Finished"), count: counts.finished, isLive: false },
    { key: "upcoming" as const, label: t("รอแข่ง", "Upcoming"), count: counts.upcoming, isLive: false }
  ];
  const activeFilterIdx = Math.max(0, filterTabs.findIndex((tab) => tab.key === filter));

  return (
    <div className="finora-home-stage mender-tournaments-stage">
      {/* Header, Breadcrumb & Level Badge */}
      <div className="af-pagehead" style={{ marginBottom: 14 }}>
        <h1 style={{ margin: "0 0 8px" }}>{t("ทัวร์นาเมนต์", "Tournaments")}</h1>
        <div className="af-guide">
          <a className="af-back" href="/">
            <span>‹ {t("กลับไป หน้าแรก", "Back to Home")}</span>
          </a>
          <nav className="af-crumbs" aria-label={t("ตำแหน่งปัจจุบัน", "Breadcrumb")}>
            <ol>
              <li>
                <a href="/">{t("หน้าแรก", "Home")}</a>
              </li>
              <li>
                <span aria-current="page">{t("ทัวร์นาเมนต์", "Tournaments")}</span>
              </li>
            </ol>
          </nav>
          <span className="af-level">{t("ระดับ 1", "Level 1")}</span>
        </div>
      </div>

      <section className="panel public-portal public-tournament-list mender-seamless-portal">
        <section className="finora-kpi-section" aria-label={t("สถิติภาพรวมทัวร์นาเมนต์", "Tournament Overview KPIs")}>
          {/* Overview Card Header */}
          <div className="finora-kpi-header mender-tourney-toolbar motion-stagger-enter">
            <div>
              <div className="finora-kpi-header-title-row">
                <h2 className="finora-kpi-header-title">
                  {t("ศูนย์รายการแข่งขันและทัวร์นาเมนต์", "Tournament Directory & Live Courts")}
                </h2>
                <span className="finora-live-badge" data-pill="true">
                  <span className="finora-live-badge-dot" aria-hidden="true" />
                  <span>{t("ซิงก์ผลสดอัตโนมัติ", "Live Sync")}</span>
                </span>
              </div>
              <p className="finora-kpi-header-sub">
                {t(
                  "ดูรายชื่อทัวร์นาเมนต์ทั้งหมดเพื่อเปิดโปรแกรม ตารางคะแนน หรือจอแสดงผล 16:9",
                  "Browse all tournaments to inspect schedules & standings, or launch 16:9 display screens."
                )}
              </p>
            </div>
            <div className="finora-kpi-header-actions mender-tourney-toolbar-actions">
              <button
                type="button"
                className="finora-header-cta is-secondary tactile-btn"
                disabled={refreshing}
                onClick={() => void loadTournaments(true)}
              >
                <ArenaIconSpark size={15} />
                <span>{refreshing ? t("กำลังรีเฟรช...", "Refreshing...") : t("รีเฟรช", "Refresh")}</span>
              </button>
              <a className="finora-header-cta is-primary tactile-btn" href="/public/standings">
                <ArenaIconChart size={15} />
                <span>{t("ตารางคะแนนรวม", "All Standings")}</span>
              </a>
            </div>
          </div>

          {/* 4 KPI Cards with Line SVG Icons + Sparklines + Progress Bars */}
          <div className="finora-kpi-grid">
            <article data-kpi-card="true" data-lift="" className="finora-kpi-card motion-glass-interactive motion-stagger-enter">
              <div className="finora-kpi-card-top">
                <span className="finora-kpi-label">{t("ทัวร์นาเมนต์", "Tournaments")}</span>
                <span className="finora-kpi-icon" aria-hidden="true">
                  <ArenaIconTrophy size={16} />
                </span>
              </div>
              <div className="finora-kpi-value-row cc-kpi-body">
                <p data-kpi-value="true" className="finora-kpi-value tone-emerald">
                  {counts.all}
                </p>
                <ArenaSparkline tone="emerald" />
              </div>
              <p className="finora-kpi-sub">{t("รายการที่เปิดให้บริการ", "Active championships")}</p>
              <div className="motion-meter-track" aria-hidden="true">
                <div className="motion-meter-bar tone-emerald" style={{ "--meter-scale": 0.86 } as React.CSSProperties} />
              </div>
            </article>

            <article data-kpi-card="true" data-lift="" className="finora-kpi-card motion-glass-interactive motion-stagger-enter">
              <div className="finora-kpi-card-top">
                <span className="finora-kpi-label">{t("กำลังแข่งสด", "Live Arenas")}</span>
                <span className="finora-kpi-icon" aria-hidden="true">
                  <ArenaIconLive size={16} />
                </span>
              </div>
              <div className="finora-kpi-value-row cc-kpi-body">
                <p data-kpi-value="true" className="finora-kpi-value tone-cyan">
                  {counts.live}
                </p>
                <ArenaSparkline tone="cyan" />
              </div>
              <p className="finora-kpi-sub">{t("รายการที่มีแมตช์ถ่ายทอดสด", "With active live courts")}</p>
              <div className="motion-meter-track" aria-hidden="true">
                <div
                  className="motion-meter-bar tone-cyan"
                  style={
                    {
                      "--meter-scale": counts.totalMatches > 0 ? Math.max(0.24, Math.min(1, counts.liveMatches / counts.totalMatches)) : 0.35
                    } as React.CSSProperties
                  }
                />
              </div>
            </article>

            <article data-kpi-card="true" data-lift="" className="finora-kpi-card motion-glass-interactive motion-stagger-enter">
              <div className="finora-kpi-card-top">
                <span className="finora-kpi-label">{t("แมตช์ทั้งหมด", "Total Fixtures")}</span>
                <span className="finora-kpi-icon" aria-hidden="true">
                  <ArenaIconCalendar size={16} />
                </span>
              </div>
              <div className="finora-kpi-value-row cc-kpi-body">
                <p data-kpi-value="true" className="finora-kpi-value">
                  {counts.totalMatches}
                </p>
                <ArenaSparkline tone="amber" />
              </div>
              <p className="finora-kpi-sub">{t("โปรแกรมแข่งขันรวมทุกรายการ", "Scheduled across tournaments")}</p>
              <div className="motion-meter-track" aria-hidden="true">
                <div className="motion-meter-bar tone-emerald" style={{ "--meter-scale": 0.9 } as React.CSSProperties} />
              </div>
            </article>

            <article data-kpi-card="true" data-lift="" className="finora-kpi-card motion-glass-interactive motion-stagger-enter">
              <div className="finora-kpi-card-top">
                <span className="finora-kpi-label">{t("แข่งจบแล้ว", "Completed")}</span>
                <span className="finora-kpi-icon" aria-hidden="true">
                  <ArenaIconCheck size={16} />
                </span>
              </div>
              <div className="finora-kpi-value-row cc-kpi-body">
                <p data-kpi-value="true" className="finora-kpi-value tone-sky">
                  {counts.finishedMatches}
                </p>
                <ArenaSparkline tone="sky" />
              </div>
              <p className="finora-kpi-sub">{t("แมตช์ที่บันทึกผลสมบูรณ์", "Officially finalized")}</p>
              <div className="motion-meter-track" aria-hidden="true">
                <div
                  className="motion-meter-bar tone-sky"
                  style={
                    {
                      "--meter-scale": counts.totalMatches > 0 ? Math.max(0.22, counts.finishedMatches / counts.totalMatches) : 0.78
                    } as React.CSSProperties
                  }
                />
              </div>
            </article>
          </div>

          {/* Full-width Allocation Ratio Bar */}
          <div className="finora-allocation-card motion-glass-interactive motion-stagger-enter">
            <div className="finora-allocation-head">
              <p className="finora-allocation-title">
                {t("สัดส่วนสถานะการแข่งขันทั้งหมด", "Tournament Match Status Allocation")}
              </p>
              <div className="finora-allocation-legend">
                <span className="finora-alloc-pill">
                  <span className="finora-alloc-dot is-live" aria-hidden="true" />
                  <span>
                    {t("กำลังแข่ง", "Live")} ({counts.liveMatches})
                  </span>
                </span>
                <span className="finora-alloc-pill">
                  <span className="finora-alloc-dot is-finished" aria-hidden="true" />
                  <span>
                    {t("จบแล้ว", "Finished")} ({counts.finishedMatches})
                  </span>
                </span>
                <span className="finora-alloc-pill">
                  <span className="finora-alloc-dot is-upcoming" aria-hidden="true" />
                  <span>
                    {t("รอแข่ง", "Upcoming")} ({counts.upcomingMatches})
                  </span>
                </span>
              </div>
            </div>
            <div className="finora-allocation-track" aria-hidden="true">
              {counts.totalMatches === 0 ? (
                <div className="finora-allocation-seg is-empty motion-progress-sweep motion-progress-sheen" style={{ width: "100%" }} />
              ) : (
                <>
                  {counts.liveMatches > 0 ? (
                    <div
                      className="finora-allocation-seg is-live motion-progress-sweep motion-progress-sheen"
                      style={{ width: `${Math.max(4, (counts.liveMatches / counts.totalMatches) * 100)}%` }}
                    />
                  ) : null}
                  {counts.finishedMatches > 0 ? (
                    <div
                      className="finora-allocation-seg is-finished motion-progress-sweep motion-progress-sheen"
                      style={{ width: `${Math.max(4, (counts.finishedMatches / counts.totalMatches) * 100)}%` }}
                    />
                  ) : null}
                  {counts.upcomingMatches > 0 ? (
                    <div
                      className="finora-allocation-seg is-upcoming motion-progress-sweep motion-progress-sheen"
                      style={{ width: `${Math.max(4, (counts.upcomingMatches / counts.totalMatches) * 100)}%` }}
                    />
                  ) : null}
                </>
              )}
            </div>
          </div>
        </section>

        {/* Filter & Sort Toolbar */}
        <div
          className="finora-filter-bar mender-tourney-filter-bar no-print"
          role="region"
          aria-label={t("ตัวกรองทัวร์นาเมนต์", "Tournament filters")}
        >
          <div className="finora-filter-bar__left">
            <span className="finora-filter-bar__label">{t("กรองสถานะ:", "Status:")}</span>
            <div className="finora-segment-track is-4col" role="tablist" aria-label={t("ตัวเลือกสถานะการแข่งขัน", "Status options")}>
              <div
                className="motion-segment-thumb"
                aria-hidden="true"
                style={{ transform: `translateX(${activeFilterIdx * 100}%)` }}
              />
              {filterTabs.map((tab) => {
                const active = filter === tab.key;
                return (
                  <button
                    key={tab.key}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    className={`finora-segment-btn tactile-btn${active ? " is-active" : ""}`}
                    onClick={() => setFilter(tab.key)}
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
              <input
                id="tournament-search-input"
                name="tournamentSearch"
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={t("ค้นหาชื่อทัวร์นาเมนต์...", "Search tournament...")}
                aria-label={t("ค้นหาทัวร์นาเมนต์", "Search tournament")}
              />
              {query ? (
                <button
                  type="button"
                  className="mender-search-clear-btn"
                  aria-label={t("ล้างคำค้นหา", "Clear search")}
                  onClick={() => setQuery("")}
                >
                  ✕
                </button>
              ) : null}
            </div>

            <select
              id="tournament-sort-select"
              name="tournamentSort"
              className="mender-sort-select"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as "default" | "matches" | "name")}
              aria-label={t("เรียงลำดับทัวร์นาเมนต์", "Sort tournaments")}
            >
              <option value="default">{t("เรียงตามสถานะ", "Sort: Status")}</option>
              <option value="matches">{t("จำนวนแมตช์มากสุด", "Sort: Most matches")}</option>
              <option value="name">{t("ชื่อทัวร์นาเมนต์ A–Z", "Sort: Name A–Z")}</option>
            </select>

            <span className="mender-filter-count-pill">
              {t(`แสดง ${filtered.length}/${tournaments.length}`, `${filtered.length}/${tournaments.length}`)}
            </span>
          </div>
        </div>

        {/* Tournament Directory Cards */}
        {loading ? (
          <p className="finora-kpi-sub">{t("กำลังโหลดรายชื่อทัวร์นาเมนต์...", "Loading tournaments...")}</p>
        ) : tournaments.length === 0 ? (
          <section className="empty-state">
            <h2>{t("ยังไม่มีทัวร์นาเมนต์", "No public tournaments")}</h2>
            <p>{t("ยังไม่มีโปรแกรมการแข่งขันที่เผยแพร่", "No active tournament schedule is available yet.")}</p>
          </section>
        ) : filtered.length === 0 ? (
          <section className="zenyvo-filter-empty">
            <span className="zenyvo-empty-icon" aria-hidden="true">
              <ArenaIconBasketball size={28} />
            </span>
            <h3>{t("ไม่พบทัวร์นาเมนต์ตามสถานะที่เลือก", "No tournaments match this filter")}</h3>
            <p>{t("ลองเลือกหมวดหมู่อื่น หรือกดปุ่มด้านล่างเพื่อดูรายการทั้งหมด", "Try another status filter or reset.")}</p>
            <button
              type="button"
              className="zenyvo-tournament-filter-btn active"
              onClick={() => {
                setFilter("all");
                setQuery("");
                setSortBy("default");
              }}
            >
              <span>{t("แสดงทัวร์นาเมนต์ทั้งหมด", "Show All Tournaments")}</span>
            </button>
          </section>
        ) : (
          <div className="match-grid mender-tourney-grid mender-directory-grid">
            {filtered.map((item) => {
              const matchCount = Number(item.matchCount ?? 0);
              const liveCount = Number(item.liveMatchCount ?? 0);
              const finishedCount = Number(item.finishedMatchCount ?? 0);
              const statusTag = liveCount > 0 ? "LIVE" : item.status.toUpperCase();
              const isCompleted =
                statusTag === "COMPLETED" ||
                statusTag === "FINISHED" ||
                (matchCount > 0 && finishedCount >= matchCount && liveCount === 0);
              const statusLabel =
                statusTag === "LIVE"
                  ? t("กำลังแข่ง", "LIVE")
                  : isCompleted
                    ? t("เสร็จสิ้น", "COMPLETED")
                    : statusTag === "DRAFT"
                      ? t("ฉบับร่าง", "DRAFT")
                      : t("เปิดใช้งาน", statusTag);
              const pct = matchCount > 0 ? Math.round((finishedCount / matchCount) * 100) : 0;
              const scheduleHref = `/public/tournaments/${encodeURIComponent(item.tournamentId)}/schedule`;
              const standingsHref = `/public/tournaments/${encodeURIComponent(item.tournamentId)}/standings`;

              const spotlight = spotlights[item.tournamentId];
              const homeName = spotlight?.homeTeamName || `${item.name.split(" ")[0] ?? "Arena"} Home`;
              const awayName = spotlight?.awayTeamName || `${item.name.split(" ")[0] ?? "Arena"} Away`;
              const spotlightBucket = classifyStatus(spotlight?.status || statusTag);
              const hasScore =
                spotlight &&
                typeof spotlight.homeScore === "number" &&
                typeof spotlight.awayScore === "number" &&
                (spotlightBucket === "live" || spotlightBucket === "finished");

              return (
                <article
                  key={item.tournamentId}
                  data-lift=""
                  className="match-card zenyvo-tournament-card mender-tourney-card is-directory motion-glass-interactive motion-stagger-enter"
                  data-status={statusTag}
                >
                  <div className="mender-tourney-head">
                    <div className="mender-tourney-identity">
                      <span className="mender-tourney-emblem" aria-hidden="true">
                        <ArenaIconBasketball size={20} />
                      </span>
                      <div className="mender-tourney-titles">
                        <h2 title={item.name}>{item.name}</h2>
                        <span className="mender-tourney-sub">
                          {t(`FIBA 5v5 • ${matchCount} นัดในโปรแกรม`, `FIBA 5v5 • ${matchCount} Scheduled Fixtures`)}
                        </span>
                      </div>
                    </div>
                    <span className={`zenyvo-status-tag status-${statusTag.toLowerCase()}`} data-status={statusTag}>
                      {statusTag === "LIVE" ? <span className="zenyvo-pulse-dot" aria-hidden="true" /> : null}
                      <span>{statusLabel}</span>
                    </span>
                  </div>

                  {/* Embedded Featured Matchup */}
                  <div className="mender-match-spotlight" aria-label={t("คู่เด่นประจำทัวร์นาเมนต์", "Featured matchup")}>
                    <div className="mender-spotlight-team is-home">
                      <div className="mender-spotlight-crest" aria-hidden="true">
                        <span className="cc-match-card__avatar">{teamInitials(homeName, "HM")}</span>
                      </div>
                      <span className="mender-spotlight-name" title={homeName}>
                        {homeName}
                      </span>
                    </div>
                    <div className="mender-spotlight-center">
                      <span className={`mender-spotlight-status is-${spotlightBucket}`}>
                        {spotlightBucket === "live" ? (
                          <>
                            <span className="zenyvo-pulse-dot" aria-hidden="true" />
                            <span>{t("กำลังแข่ง", "LIVE")}</span>
                          </>
                        ) : spotlightBucket === "finished" ? (
                          t("จบการแข่ง", "FINAL")
                        ) : (
                          t("รอแข่ง", "NEXT")
                        )}
                      </span>
                      <strong className="mender-spotlight-score">
                        {hasScore ? `${spotlight.homeScore} - ${spotlight.awayScore}` : "VS"}
                      </strong>
                    </div>
                    <div className="mender-spotlight-team is-away">
                      <span className="mender-spotlight-name" title={awayName}>
                        {awayName}
                      </span>
                      <div className="mender-spotlight-crest" aria-hidden="true">
                        <span className="cc-match-card__avatar">{teamInitials(awayName, "AW")}</span>
                      </div>
                    </div>
                  </div>

                  {/* 4-column Progress Telemetry */}
                  <div className="mender-tourney-telemetry">
                    <dl className="mender-tourney-stats">
                      <div className="mender-tourney-stat">
                        <dt>{t("นัดทั้งหมด", "Total")}</dt>
                        <dd>{matchCount}</dd>
                      </div>
                      <div className="mender-tourney-stat is-live">
                        <dt>{t("กำลังแข่ง", "Live")}</dt>
                        <dd>
                          {liveCount > 0 ? <span className="zenyvo-live-counter-pill">{liveCount}</span> : liveCount}
                        </dd>
                      </div>
                      <div className="mender-tourney-stat">
                        <dt>{t("จบแล้ว", "Done")}</dt>
                        <dd>{finishedCount}</dd>
                      </div>
                      <div className="mender-tourney-stat is-pct">
                        <dt>{t("ความคืบหน้า", "Progress")}</dt>
                        <dd>{pct}%</dd>
                      </div>
                    </dl>
                    <div className="mender-tourney-progress-track" aria-hidden="true">
                      <div
                        className={`mender-tourney-progress-fill${statusTag === "LIVE" ? " is-live" : ""}`}
                        style={{ width: `${Math.max(pct, liveCount > 0 ? 12 : 4)}%` }}
                      />
                    </div>
                  </div>

                  {/* 5 Action Buttons */}
                  <div className="button-row mender-tourney-actions">
                    <a className="button-link mender-tourney-btn is-primary tactile-btn" href={scheduleHref}>
                      <ArenaIconLive size={14} />
                      <span>{t("จอสด 16:9", "Display 16:9")}</span>
                    </a>
                    <a className="button-link secondary mender-tourney-btn tactile-btn" href={scheduleHref}>
                      <ArenaIconCalendar size={14} />
                      <span>{t("โปรแกรม", "Schedule")}</span>
                    </a>
                    <a className="button-link secondary mender-tourney-btn tactile-btn" href={standingsHref}>
                      <ArenaIconChart size={14} />
                      <span>{t("ตารางคะแนน", "Standings")}</span>
                    </a>
                    <a className="button-link secondary mender-tourney-btn finora-quick-inspect-btn tactile-btn" href={scheduleHref}>
                      <ArenaIconBolt size={14} />
                      <span>{t("ข้อมูลย่อ", "Inspect")}</span>
                    </a>
                  </div>

                  <a
                    className="button-link mender-tourney-champions-btn tactile-btn"
                    href={`${standingsHref}?tab=champions`}
                  >
                    <ArenaIconTrophy size={14} />
                    <span>{t("สรุปผลแชมป์ & MVP", "Champions & MVP")}</span>
                  </a>

                  {/* Embedded Staff Operator Control Bar */}
                  {isStaff ? (
                    <div
                      className="zenyvo-card-staff-strip"
                      aria-label={t("เครื่องมือเจ้าหน้าที่สำหรับทัวร์นาเมนต์นี้", "Staff Quick Controls")}
                    >
                      <div className="zenyvo-card-staff-header">
                        <span className="zenyvo-staff-tag">
                          <ArenaIconBolt size={13} />
                          <span>{t("โหมดเจ้าหน้าที่และผู้ดูแล", "Staff Operator")}</span>
                        </span>
                        <span className="zenyvo-staff-sub">{t("ปุ่มควบคุมการแข่งขัน", "Direct match access")}</span>
                      </div>
                      <div className="button-row zenyvo-card-actions staff-actions">
                        <a className="button-link zenyvo-btn-operator-direct tactile-btn" href="/operator/matches">
                          <ArenaIconLive size={14} />
                          <span>{t("ควบคุมการแข่งขัน (Live Control)", "Live Match Operator")}</span>
                        </a>
                        <a className="button-link secondary zenyvo-btn-staff-secondary tactile-btn" href="/admin/matches">
                          <ArenaIconBasketball size={14} />
                          <span>{t("จัดการแมตช์ (Admin)", "Match Admin")}</span>
                        </a>
                        <a className="button-link secondary zenyvo-btn-staff-secondary tactile-btn" href="/admin">
                          <ArenaIconCheck size={14} />
                          <span>{t("เช็คอินรายชื่อ", "Check-in")}</span>
                        </a>
                      </div>
                    </div>
                  ) : null}
                </article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
