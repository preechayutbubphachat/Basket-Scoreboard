import React, { useEffect, useMemo, useState } from "react";
import { getDefaultApiBaseUrl } from "../lib/apiClient";
import { useArenaUi } from "./ArenaScoreShell";

type TournamentRow = {
  tournamentId: string;
  name: string;
  season?: string | null;
  status: string;
  matchCount?: number;
  liveMatchCount?: number;
  finishedMatchCount?: number;
};

export function ArenaPublicTournamentsPage() {
  const { lang } = useArenaUi();
  const [tournaments, setTournaments] = useState<TournamentRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<"all" | "live" | "completed" | "draft">("all");
  const [query, setQuery] = useState(() => {
    try {
      return new URLSearchParams(window.location.search).get("q") ?? "";
    } catch {
      return "";
    }
  });

  const t = (th: string, en: string) => (lang === "th" ? th : en);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      setLoading(true);
      try {
        const res = await fetch(`${getDefaultApiBaseUrl()}/public/tournaments`);
        if (res.ok && !cancelled) {
          const json = (await res.json()) as { data?: { tournaments?: TournamentRow[] } };
          setTournaments(json.data?.tournaments ?? []);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    void load();
    return () => {
      cancelled = true;
    };
  }, []);

  const stats = useMemo(() => {
    let totalMatches = 0;
    let liveMatches = 0;
    let finishedMatches = 0;
    for (const item of tournaments) {
      totalMatches += Number(item.matchCount ?? 0);
      liveMatches += Number(item.liveMatchCount ?? 0);
      finishedMatches += Number(item.finishedMatchCount ?? 0);
    }
    return {
      totalTournaments: tournaments.length,
      totalMatches,
      liveMatches,
      finishedMatches
    };
  }, [tournaments]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return tournaments.filter((item) => {
      if (q && !item.name.toLowerCase().includes(q) && !(item.season ?? "").toLowerCase().includes(q)) {
        return false;
      }
      const st = item.status.toUpperCase();
      if (filter === "live") return Number(item.liveMatchCount ?? 0) > 0 || st === "ACTIVE";
      if (filter === "completed") return st === "COMPLETED" || st === "FINISHED";
      if (filter === "draft") return st === "DRAFT";
      return true;
    });
  }, [tournaments, filter, query]);

  return (
    <div className="finora-home-stage mender-tournaments-stage">
      <section className="panel public-portal public-tournament-list mender-seamless-portal">
        <div className="finora-kpi-section">
          <div className="finora-kpi-header mender-tourney-toolbar motion-stagger-enter">
            <div>
              <div className="finora-kpi-header-title-row">
                <h2 className="finora-kpi-header-title">
                  {t("ทัวร์นาเมนต์ทั้งหมด", "All Tournaments")}
                </h2>
                <span className="finora-live-badge" data-pill="true">
                  <span className="finora-live-badge-dot" aria-hidden="true" />
                  <span>{t("อัปเดตสด", "Live Feed")}</span>
                </span>
              </div>
              <p className="finora-kpi-header-sub">
                {t(
                  "เลือกทัวร์นาเมนต์เพื่อดูโปรแกรมการแข่งขัน ตารางคะแนน และจอแสดงผลสด 16:9",
                  "Select a tournament to view match schedules, standings, and 16:9 court displays."
                )}
              </p>
            </div>
            <div className="finora-kpi-header-actions mender-tourney-toolbar-actions">
              <a className="finora-header-cta is-secondary tactile-btn" href="/">
                <span>{t("กลับหน้าแรก", "Back Home")}</span>
              </a>
              <a className="finora-header-cta is-primary tactile-btn" href="/public/standings">
                <span>{t("ตารางคะแนนรวม", "All Standings")}</span>
              </a>
            </div>
          </div>

          <div className="finora-kpi-grid">
            <div className="finora-kpi-card motion-glass-interactive">
              <div className="finora-kpi-card-top">
                <span className="finora-kpi-label">{t("ทัวร์นาเมนต์", "Tournaments")}</span>
              </div>
              <div className="finora-kpi-value-row">
                <p className="finora-kpi-value tone-emerald">{stats.totalTournaments}</p>
              </div>
              <p className="finora-kpi-sub">{t("รายการทั้งหมดในระบบ", "Total competitions")}</p>
            </div>

            <div className="finora-kpi-card motion-glass-interactive">
              <div className="finora-kpi-card-top">
                <span className="finora-kpi-label">{t("กำลังแข่งสด", "Live Matches")}</span>
              </div>
              <div className="finora-kpi-value-row">
                <p className="finora-kpi-value tone-cyan">{stats.liveMatches}</p>
              </div>
              <p className="finora-kpi-sub">{t("คู่บนสนามขณะนี้", "In progress")}</p>
            </div>

            <div className="finora-kpi-card motion-glass-interactive">
              <div className="finora-kpi-card-top">
                <span className="finora-kpi-label">{t("แมตช์ทั้งหมด", "Total Matches")}</span>
              </div>
              <div className="finora-kpi-value-row">
                <p className="finora-kpi-value">{stats.totalMatches}</p>
              </div>
              <p className="finora-kpi-sub">{t("รวมทุกทัวร์นาเมนต์", "Across all tournaments")}</p>
            </div>

            <div className="finora-kpi-card motion-glass-interactive">
              <div className="finora-kpi-card-top">
                <span className="finora-kpi-label">{t("แข่งจบแล้ว", "Finished")}</span>
              </div>
              <div className="finora-kpi-value-row">
                <p className="finora-kpi-value tone-sky">{stats.finishedMatches}</p>
              </div>
              <p className="finora-kpi-sub">{t("สรุปผลเป็นทางการแล้ว", "Official finals")}</p>
            </div>
          </div>
        </div>

        {/* Filter & Search bar using original mender/finora filter classes */}
        <div className="zenyvo-standings-filter-row" style={{ marginBottom: 18 }}>
          <div className="finora-filter-bar__left">
            <div className="zenyvo-nerdytips-pill-strip" style={{ margin: 0 }}>
              {(
                [
                  { id: "all", th: "ทั้งหมด", en: "All" },
                  { id: "live", th: "กำลังแข่ง", en: "Active / Live" },
                  { id: "completed", th: "จบแล้ว", en: "Completed" },
                  { id: "draft", th: "ฉบับร่าง", en: "Draft" }
                ] as const
              ).map((f) => (
                <button
                  key={f.id}
                  type="button"
                  className={`zenyvo-nt-pill tactile-btn${filter === f.id ? " active" : ""}`}
                  onClick={() => setFilter(f.id)}
                >
                  {t(f.th, f.en)}
                </button>
              ))}
            </div>
          </div>
          <div className="mender-filter-bar-tools">
            <input
              type="search"
              className="finora-filter-bar__search"
              placeholder={t("ค้นหาชื่อทัวร์นาเมนต์...", "Search tournaments...")}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
            <span className="mender-filter-count-pill">
              {filtered.length} / {tournaments.length}
            </span>
          </div>
        </div>

        {loading ? (
          <p className="finora-kpi-sub">{t("กำลังโหลดรายชื่อทัวร์นาเมนต์...", "Loading tournaments...")}</p>
        ) : filtered.length === 0 ? (
          <p className="finora-kpi-sub">{t("ไม่พบทัวร์นาเมนต์ที่ตรงเงื่อนไข", "No matching tournaments found.")}</p>
        ) : (
          <div className="finora-kpi-grid">
            {filtered.map((item) => (
              <article key={item.tournamentId} className="finora-kpi-card motion-glass-interactive">
                <div className="finora-kpi-card-top">
                  <strong style={{ fontSize: "1.02rem" }}>{item.name}</strong>
                  <span className="finora-live-badge">{item.status}</span>
                </div>
                <p className="finora-kpi-sub" style={{ margin: "6px 0 12px" }}>
                  {t(
                    `แมตช์ ${item.matchCount ?? 0} · สด ${item.liveMatchCount ?? 0} · จบแล้ว ${item.finishedMatchCount ?? 0}`,
                    `Matches ${item.matchCount ?? 0} · Live ${item.liveMatchCount ?? 0} · Finished ${item.finishedMatchCount ?? 0}`
                  )}
                </p>
                <div className="button-row" style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                  <a
                    className="finora-header-cta is-primary tactile-btn"
                    href={`/public/tournaments/${encodeURIComponent(item.tournamentId)}/schedule`}
                  >
                    <span>{t("ดูโปรแกรม", "Open Schedule")}</span>
                  </a>
                  <a
                    className="finora-header-cta is-secondary tactile-btn"
                    href={`/public/tournaments/${encodeURIComponent(item.tournamentId)}/standings`}
                  >
                    <span>{t("ตารางคะแนน", "Open Standings")}</span>
                  </a>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
