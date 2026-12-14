import React, { useCallback, useEffect, useMemo, useState } from "react";
import { getDefaultApiBaseUrl } from "../lib/apiClient";
import {
  ArenaIconCalendar,
  ArenaIconCheck,
  ArenaIconClock,
  ArenaIconGlobe,
  ArenaIconLive,
  ArenaIconTrophy
} from "./ArenaIcons";
import { useArenaUi } from "./ArenaScoreShell";

export type PublicScheduleMatchItem = {
  matchId: string;
  matchCode?: string | null;
  roundLabel?: string | null;
  stageName?: string | null;
  groupName?: string | null;
  status: string;
  scheduledAt?: string | null;
  homeTeamName?: string | null;
  awayTeamName?: string | null;
  homeScore?: number | null;
  awayScore?: number | null;
  periodNumber?: number | null;
  periodType?: string | null;
  courtLabel?: string | null;
  venueLabel?: string | null;
  courtName?: string | null;
  venueName?: string | null;
};

export type PublicScheduleResponseData = {
  tournament: {
    tournamentId: string;
    name: string;
    season?: string | null;
    status: string;
  };
  matches: PublicScheduleMatchItem[];
  publicScheduleMeta?: {
    totalMatches: number;
    filteredMatches: number;
    availableCourts: string[];
  };
};

export function classifyPublicScheduleStatus(status: string): "live" | "finished" | "scheduled" {
  const s = status.trim().toUpperCase();
  if (s === "LIVE" || s === "IN_PROGRESS" || s === "PAUSED" || s === "PERIOD_BREAK" || s === "TIMEOUT" || s === "OVERTIME") {
    return "live";
  }
  if (s === "FINISHED" || s === "FINAL" || s === "COMPLETED") {
    return "finished";
  }
  return "scheduled";
}

export function shouldDisplayPublicScore(status: string): boolean {
  const bucket = classifyPublicScheduleStatus(status);
  return bucket === "live" || bucket === "finished";
}

export function formatPublicScheduleVenue(match: PublicScheduleMatchItem, lang: "th" | "en"): string {
  const court = match.courtLabel?.trim() || match.courtName?.trim() || "";
  const venue = match.venueLabel?.trim() || match.venueName?.trim() || "";
  if (court && venue && court.toLowerCase() !== venue.toLowerCase()) {
    return `${venue} • ${court}`;
  }
  if (court) return court;
  if (venue) return venue;
  return lang === "th" ? "รอระบุสนาม (Venue TBD)" : "Venue TBD";
}

export function formatPublicScheduleTime(scheduledAt: string | null | undefined, lang: "th" | "en"): string {
  if (!scheduledAt) {
    return lang === "th" ? "รอระบุเวลา (Time TBD)" : "Time TBD";
  }
  const parsed = new Date(scheduledAt);
  if (Number.isNaN(parsed.getTime())) {
    return lang === "th" ? "รอระบุเวลา (Time TBD)" : "Time TBD";
  }
  return parsed.toLocaleString(lang === "th" ? "th-TH" : "en-US", {
    dateStyle: "medium",
    timeStyle: "short"
  });
}

export function formatPublicPeriodBadge(match: PublicScheduleMatchItem): string | null {
  if (classifyPublicScheduleStatus(match.status) !== "live") return null;
  if (typeof match.periodNumber !== "number" || match.periodNumber < 1) return null;
  const isOt = match.periodType?.toUpperCase() === "OVERTIME" || match.periodNumber > 4;
  return isOt ? `OT${Math.max(1, match.periodNumber - 4)}` : `Q${match.periodNumber}`;
}

function teamInitials(name?: string | null, fallback = "TM"): string {
  const parts = (name ?? "").trim().split(/\s+/).filter(Boolean);
  const first = parts[0];
  const second = parts[1];
  if (!first) return fallback;
  if (!second) return first.slice(0, 2).toUpperCase();
  return `${first.charAt(0)}${second.charAt(0)}`.toUpperCase();
}

function handleGlassPointerMove(e: React.PointerEvent<HTMLElement>) {
  const rect = e.currentTarget.getBoundingClientRect();
  e.currentTarget.style.setProperty("--mx", `${e.clientX - rect.left}px`);
  e.currentTarget.style.setProperty("--my", `${e.clientY - rect.top}px`);
}

export function ArenaTournamentSchedulePage({
  tournamentId,
  initialData
}: {
  tournamentId: string;
  initialData?: PublicScheduleResponseData | null;
}) {
  const { lang } = useArenaUi();
  const [data, setData] = useState<PublicScheduleResponseData | null>(initialData ?? null);
  const [statusFilter, setStatusFilter] = useState<"all" | "live" | "scheduled" | "finished">("all");
  const [courtFilter, setCourtFilter] = useState<string>("ALL");
  const [searchQuery, setSearchQuery] = useState("");
  const [loading, setLoading] = useState(!initialData);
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
      const json = (await res.json()) as { data?: PublicScheduleResponseData };
      if (json.data) setData(json.data);
    } catch {
      setError(t("เชื่อมต่อเซิร์ฟเวอร์ไม่สำเร็จ", "Network error loading schedule."));
    } finally {
      setLoading(false);
    }
  }, [tournamentId, lang]);

  useEffect(() => {
    if (initialData) return;
    void loadSchedule();
  }, [loadSchedule, initialData]);

  const matches = data?.matches ?? [];

  const availableCourts = useMemo(() => {
    if (data?.publicScheduleMeta?.availableCourts && data.publicScheduleMeta.availableCourts.length > 0) {
      return data.publicScheduleMeta.availableCourts;
    }
    const set = new Set<string>();
    for (const m of matches) {
      const label = m.courtLabel?.trim() || m.venueLabel?.trim() || m.courtName?.trim() || m.venueName?.trim();
      if (label) set.add(label);
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [data, matches]);

  const counts = useMemo(() => {
    let live = 0;
    let scheduled = 0;
    let finished = 0;
    for (const m of matches) {
      const c = classifyPublicScheduleStatus(m.status);
      if (c === "live") live++;
      else if (c === "finished") finished++;
      else scheduled++;
    }
    return { total: matches.length, live, scheduled, finished };
  }, [matches]);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return matches.filter((m) => {
      if (statusFilter !== "all" && classifyPublicScheduleStatus(m.status) !== statusFilter) {
        return false;
      }
      if (courtFilter !== "ALL") {
        const court = (m.courtLabel ?? m.courtName ?? "").trim();
        const venue = (m.venueLabel ?? m.venueName ?? "").trim();
        if (court !== courtFilter && venue !== courtFilter) {
          return false;
        }
      }
      if (q) {
        const haystack = [
          m.homeTeamName ?? "",
          m.awayTeamName ?? "",
          m.roundLabel ?? m.matchCode ?? "",
          m.courtLabel ?? m.courtName ?? "",
          m.venueLabel ?? m.venueName ?? "",
          m.stageName ?? "",
          m.groupName ?? ""
        ]
          .join(" ")
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });
  }, [matches, statusFilter, courtFilter, searchQuery]);

  const hasActiveFilter = statusFilter !== "all" || courtFilter !== "ALL" || searchQuery.trim().length > 0;

  function resetFilters() {
    setStatusFilter("all");
    setCourtFilter("ALL");
    setSearchQuery("");
  }

  const filterOptions: Array<{
    value: "all" | "live" | "scheduled" | "finished";
    th: string;
    en: string;
    count: number;
  }> = [
    { value: "all", th: "ทั้งหมด", en: "All", count: counts.total },
    { value: "live", th: "กำลังแข่ง", en: "Live", count: counts.live },
    { value: "scheduled", th: "รอแข่งขัน", en: "Scheduled", count: counts.scheduled },
    { value: "finished", th: "แข่งจบแล้ว", en: "Finished", count: counts.finished }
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
            <h1>
              <ArenaIconCalendar size={22} />
              <span>{t("โปรแกรมการแข่งขัน", "Public Schedule")}</span>
            </h1>
            <p className="muted">
              {data?.tournament?.name ?? `Tournament ID: ${tournamentId}`} • {counts.total}{" "}
              {t("นัดการแข่งขันทั้งหมด", "Total matches")}
            </p>
          </div>
          <div className="button-row">
            <a
              className="button-link current tactile-btn"
              aria-current="page"
              href={`/public/tournaments/${encodeURIComponent(tournamentId)}/schedule`}
            >
              <ArenaIconCalendar size={15} />
              <span>{t("โปรแกรมการแข่งขัน", "Schedule")}</span>
            </a>
            <a
              className="button-link secondary tactile-btn"
              href={`/public/tournaments/${encodeURIComponent(tournamentId)}/standings`}
            >
              <ArenaIconTrophy size={15} />
              <span>{t("ดูตารางคะแนน", "Open Standings")}</span>
            </a>
            <button
              type="button"
              className="tactile-btn"
              onClick={() => void loadSchedule()}
              disabled={loading}
            >
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M21 12a9 9 0 1 1-9-9c2.52 0 4.93 1 6.74 2.74L21 8" />
                <path d="M21 3v5h-5" />
              </svg>
              <span>{loading ? t("กำลังรีเฟรช...", "Refreshing...") : t("รีเฟรช", "Refresh")}</span>
            </button>
          </div>
        </div>

        {error ? <p className="error" role="alert">{error}</p> : null}

        <section className="finora-kpi-section" aria-label={t("สถิติโปรแกรมการแข่งขัน", "Schedule Overview KPIs")}>
          <div className="finora-kpi-grid">
            <article
              data-kpi-card="true"
              className="finora-kpi-card motion-glass-interactive motion-stagger-enter"
              onPointerMove={handleGlassPointerMove}
            >
              <div className="finora-kpi-card-top">
                <span className="finora-kpi-label">{t("แมตช์ทั้งหมด", "Total Fixtures")}</span>
                <span className="finora-kpi-icon" aria-hidden="true"><ArenaIconCalendar size={16} /></span>
              </div>
              <p data-kpi-value="true" className="finora-kpi-value">{counts.total}</p>
              <p className="finora-kpi-sub">{t("รายการในโปรแกรมนี้", "Fixtures in schedule")}</p>
            </article>

            <article
              data-kpi-card="true"
              className="finora-kpi-card motion-glass-interactive motion-stagger-enter"
              onPointerMove={handleGlassPointerMove}
            >
              <div className="finora-kpi-card-top">
                <span className="finora-kpi-label">{t("กำลังแข่งสด", "Live Now")}</span>
                <span className="finora-kpi-icon" aria-hidden="true"><ArenaIconLive size={16} /></span>
              </div>
              <p data-kpi-value="true" className="finora-kpi-value tone-cyan">{counts.live}</p>
              <p className="finora-kpi-sub">{t("กำลังถ่ายทอดคะแนนสด", "Currently in play")}</p>
            </article>

            <article
              data-kpi-card="true"
              className="finora-kpi-card motion-glass-interactive motion-stagger-enter"
              onPointerMove={handleGlassPointerMove}
            >
              <div className="finora-kpi-card-top">
                <span className="finora-kpi-label">{t("รอแข่งขัน", "Scheduled")}</span>
                <span className="finora-kpi-icon" aria-hidden="true"><ArenaIconClock size={16} /></span>
              </div>
              <p data-kpi-value="true" className="finora-kpi-value tone-emerald">{counts.scheduled}</p>
              <p className="finora-kpi-sub">{t("แมตช์ที่รอลงสนาม", "Upcoming tip-offs")}</p>
            </article>

            <article
              data-kpi-card="true"
              className="finora-kpi-card motion-glass-interactive motion-stagger-enter"
              onPointerMove={handleGlassPointerMove}
            >
              <div className="finora-kpi-card-top">
                <span className="finora-kpi-label">{t("แข่งจบแล้ว", "Completed")}</span>
                <span className="finora-kpi-icon" aria-hidden="true"><ArenaIconCheck size={16} /></span>
              </div>
              <p data-kpi-value="true" className="finora-kpi-value tone-sky">{counts.finished}</p>
              <p className="finora-kpi-sub">{t("บันทึกผลอย่างเป็นทางการ", "Finalized results")}</p>
            </article>
          </div>

          <div
            className="finora-allocation-card motion-glass-interactive motion-stagger-enter"
            onPointerMove={handleGlassPointerMove}
          >
            <div className="finora-allocation-head">
              <p className="finora-allocation-title">
                {t("ความคืบหน้าการแข่งขันในทัวร์นาเมนต์", "Schedule Match Progress")}
              </p>
              <div className="finora-allocation-legend">
                <span className="finora-alloc-pill">
                  <span className="finora-alloc-dot is-live" aria-hidden="true" />
                  {t("กำลังแข่ง", "Live")} ({counts.live})
                </span>
                <span className="finora-alloc-pill">
                  <span className="finora-alloc-dot is-finished" aria-hidden="true" />
                  {t("จบแล้ว", "Finished")} ({counts.finished})
                </span>
                <span className="finora-alloc-pill">
                  <span className="finora-alloc-dot is-upcoming" aria-hidden="true" />
                  {t("รอแข่ง", "Scheduled")} ({counts.scheduled})
                </span>
              </div>
            </div>
            <div className="finora-allocation-track" aria-hidden="true">
              {counts.total === 0 ? (
                <div
                  className="finora-allocation-seg is-empty motion-progress-sweep motion-progress-sheen"
                  style={{ width: "100%" }}
                />
              ) : (
                <>
                  {counts.live > 0 ? (
                    <div
                      className="finora-allocation-seg is-live motion-progress-sweep motion-progress-sheen"
                      style={{ width: `${Math.max(4, (counts.live / counts.total) * 100)}%` }}
                    />
                  ) : null}
                  {counts.finished > 0 ? (
                    <div
                      className="finora-allocation-seg is-finished motion-progress-sweep motion-progress-sheen"
                      style={{ width: `${Math.max(4, (counts.finished / counts.total) * 100)}%` }}
                    />
                  ) : null}
                  {counts.scheduled > 0 ? (
                    <div
                      className="finora-allocation-seg is-upcoming motion-progress-sweep motion-progress-sheen"
                      style={{ width: `${Math.max(4, (counts.scheduled / counts.total) * 100)}%` }}
                    />
                  ) : null}
                </>
              )}
            </div>
          </div>
        </section>

        <div className="finora-filter-bar no-print" role="region" aria-label={t("กรองสถานะการแข่งขัน", "Match status")}>
          <div className="finora-filter-bar__left">
            <span className="finora-filter-bar__label">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3" />
              </svg>
              <span>{t("กรองสถานะการแข่งขัน", "Match status")}</span>
            </span>
            <div className="finora-segment-track is-4col" role="tablist" aria-label="Schedule filter">
              <div
                className="motion-segment-thumb"
                aria-hidden="true"
                style={{ transform: `translateX(${filterIdx * 100}%)` }}
              />
              {filterOptions.map((opt) => {
                const isActive = statusFilter === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    className={`finora-segment-btn tactile-btn${isActive ? " is-active" : ""}`}
                    onClick={() => setStatusFilter(opt.value)}
                  >
                    <span className="finora-segment-icon" aria-hidden="true">
                      {opt.value === "live" ? (
                        <span className="zenyvo-pulse-dot" />
                      ) : opt.value === "scheduled" ? (
                        <ArenaIconClock size={13} />
                      ) : opt.value === "finished" ? (
                        <ArenaIconCheck size={13} />
                      ) : (
                        <ArenaIconGlobe size={13} />
                      )}
                    </span>
                    <span>{t(opt.th, opt.en)}</span>
                    <span className="finora-segment-badge">{opt.count}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="mender-filter-bar-tools">
            {availableCourts.length > 0 ? (
              <select
                aria-label={t("กรองตามสนาม", "Filter by court or venue")}
                className="finora-filter-bar__search"
                value={courtFilter}
                onChange={(e) => setCourtFilter(e.target.value)}
                style={{ minWidth: 140 }}
              >
                <option value="ALL">{t("ทุกสนาม", "All Courts")}</option>
                {availableCourts.map((court) => (
                  <option key={court} value={court}>
                    {court}
                  </option>
                ))}
              </select>
            ) : null}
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
                type="search"
                aria-label={t("ค้นหาทีมหรือรอบการแข่งขัน", "Search teams or round")}
                placeholder={t("ค้นหาทีม / รอบแข่ง...", "Search team or round...")}
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
              {searchQuery ? (
                <button
                  type="button"
                  className="mender-search-clear-btn"
                  onClick={() => setSearchQuery("")}
                  aria-label={t("ล้างคำค้นหา", "Clear search")}
                >
                  ✕
                </button>
              ) : null}
            </div>
            <span className="mender-filter-count-pill">
              {filtered.length} / {matches.length}
            </span>
          </div>
        </div>

        {loading && !data ? (
          <p className="finora-kpi-sub">{t("กำลังโหลดโปรแกรมการแข่งขัน...", "Loading fixtures...")}</p>
        ) : filtered.length === 0 ? (
          <section className="empty-state" role="status">
            <h2>
              {matches.length === 0
                ? t("ยังไม่มีโปรแกรมการแข่งขันที่เผยแพร่สำหรับทัวร์นาเมนต์นี้", "No published fixtures are available for this tournament yet.")
                : t("ไม่พบแมตช์ที่ตรงกับตัวกรองที่เลือก", "No matches match the selected filters.")}
            </h2>
            <p>
              {matches.length === 0
                ? t("โปรดตรวจสอบอีกครั้งเมื่อผู้จัดเผยแพร่ตารางการแข่งขัน", "Check back once the organizer publishes the match schedule.")
                : t("ลองเปลี่ยนตัวกรองสถานะ สนาม หรือคำค้นหาอื่น", "Try another schedule status, court, or search query.")}
            </p>
            {hasActiveFilter ? (
              <button
                type="button"
                className="finora-header-cta is-secondary tactile-btn"
                onClick={resetFilters}
              >
                {t("ล้างตัวกรอง", "Reset filters")}
              </button>
            ) : null}
          </section>
        ) : (
          <div
            className="motion-glass-interactive motion-stagger-enter"
            style={{ borderRadius: "18px" }}
            onPointerMove={handleGlassPointerMove}
          >
            <div className="finora-kpi-grid">
              {filtered.map((m) => {
                const showScore = shouldDisplayPublicScore(m.status);
                const periodBadge = formatPublicPeriodBadge(m);
                const venueText = formatPublicScheduleVenue(m, lang);
                const timeText = formatPublicScheduleTime(m.scheduledAt, lang);
                const roundText = m.roundLabel?.trim() || m.matchCode?.trim() || null;

                const homeName = m.homeTeamName || "Home";
                const awayName = m.awayTeamName || "Away";
                const summaryLine = showScore
                  ? `${homeName} ${m.homeScore ?? 0} — ${m.awayScore ?? 0} ${awayName}`
                  : `${homeName} vs ${awayName}`;

                return (
                  <article key={m.matchId} className="cc-match-card">
                    <div className="cc-match-card__meta">
                      <span className="finora-kpi-sub">
                        {venueText}
                        {roundText ? ` • ${roundText}` : ""}
                      </span>
                      <span className="finora-live-badge">
                        {periodBadge ? `${m.status} • ${periodBadge}` : m.status}
                      </span>
                    </div>
                    <span style={{ position: "absolute", width: 1, height: 1, overflow: "hidden", clipPath: "inset(50%)" }}>
                      {summaryLine}
                    </span>
                    <div className="cc-match-card__body">
                      <div className="cc-match-card__team">
                        <span className="cc-match-card__avatar" aria-hidden="true">
                          {teamInitials(homeName, "HM")}
                        </span>
                        <span className="cc-match-card__name">{homeName}</span>
                      </div>
                      <div className={`cc-match-card__score${showScore ? "" : " is-vs"}`}>
                        {showScore ? `${m.homeScore ?? 0} — ${m.awayScore ?? 0}` : "VS"}
                      </div>
                      <div className="cc-match-card__team is-away">
                        <span className="cc-match-card__name">{awayName}</span>
                        <span className="cc-match-card__avatar" aria-hidden="true">
                          {teamInitials(awayName, "AW")}
                        </span>
                      </div>
                    </div>
                    <p className="finora-kpi-sub" style={{ margin: 0 }}>{timeText}</p>
                    <div className="cc-match-card__foot">
                      <a className="finora-header-cta is-secondary tactile-btn" href={`/public/scoreboard/${encodeURIComponent(m.matchId)}`}>
                        {t("จอคะแนน", "Scoreboard")}
                      </a>
                      <a className="finora-header-cta is-secondary tactile-btn" href={`/public/display/${encodeURIComponent(m.matchId)}`}>
                        16:9
                      </a>
                      {classifyPublicScheduleStatus(m.status) === "finished" ? (
                        <a className="finora-header-cta is-primary tactile-btn" href={`/public/match-summary/${encodeURIComponent(m.matchId)}`}>
                          {t("สรุปผล", "Summary")}
                        </a>
                      ) : null}
                    </div>
                  </article>
                );
              })}
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
