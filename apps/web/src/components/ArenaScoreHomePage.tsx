import React, { useEffect, useMemo, useState, type FormEvent } from "react";
import { getDefaultApiBaseUrl } from "../lib/apiClient";
import { useArenaUi } from "./ArenaScoreShell";

export type ArenaHomeTab =
  | "finished"
  | "notices"
  | "today"
  | "schedule"
  | "standings"
  | "sponsors"
  | "donations";

type PublicTournament = {
  tournamentId: string;
  name: string;
  season?: string | null;
  status: string;
};

type PublicScheduleMatch = {
  matchId: string;
  matchCode?: string | null;
  tournamentId?: string;
  tournamentName?: string;
  status: string;
  scheduledAt?: string | null;
  homeTeamName?: string | null;
  awayTeamName?: string | null;
  homeScore?: number | null;
  awayScore?: number | null;
  courtName?: string | null;
};

type SponsorItem = {
  id: string;
  code: string;
  shortNameTh: string;
  shortNameEn: string;
  fullNameTh: string;
  fullNameEn: string;
  categoryTh: string;
  categoryEn: string;
  descTh: string;
  descEn: string;
  perkTh?: string;
  perkEn?: string;
  tier: string;
  icon: string;
};

type DonationItem = {
  id: string;
  donorNameTh: string;
  donorNameEn?: string;
  amount: number;
  purposeTh: string;
  purposeEn?: string;
  messageTh?: string;
  status: string;
};

function isFinished(status: string) {
  const s = status.toUpperCase();
  return s === "FINISHED" || s === "FINAL" || s === "COMPLETED";
}

function isLive(status: string) {
  const s = status.toUpperCase();
  return s === "LIVE" || s === "IN_PROGRESS" || s === "PAUSED";
}

export function ArenaScoreHomePage({ initialTab = "today" }: { initialTab?: ArenaHomeTab }) {
  const { lang, theme, toggleTheme } = useArenaUi();
  const [activeTab, setActiveTab] = useState<ArenaHomeTab>(initialTab);
  const [bannerOpen, setBannerOpen] = useState(true);
  const [tournaments, setTournaments] = useState<PublicTournament[]>([]);
  const [matches, setMatches] = useState<PublicScheduleMatch[]>([]);
  const [sponsors, setSponsors] = useState<SponsorItem[]>([]);
  const [donations, setDonations] = useState<DonationItem[]>([]);
  const [loading, setLoading] = useState(true);

  const [donorNameTh, setDonorNameTh] = useState("");
  const [donationAmount, setDonationAmount] = useState("1000");
  const [donationPurposeTh, setDonationPurposeTh] = useState("");
  const [donationNotice, setDonationNotice] = useState<string | null>(null);
  const [submittingDonation, setSubmittingDonation] = useState(false);

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);

  useEffect(() => {
    let cancelled = false;
    const base = getDefaultApiBaseUrl();

    async function loadHubData() {
      setLoading(true);
      try {
        const [tRes, sRes, dRes] = await Promise.all([
          fetch(`${base}/api/v1/public/tournaments`).catch(() => null),
          fetch(`${base}/api/v1/sponsors`).catch(() => null),
          fetch(`${base}/api/v1/donations`).catch(() => null)
        ]);

        let loadedTournaments: PublicTournament[] = [];
        if (tRes?.ok) {
          const json = (await tRes.json()) as { data?: { tournaments?: PublicTournament[] } };
          loadedTournaments = json.data?.tournaments ?? [];
        }

        if (sRes?.ok) {
          const json = (await sRes.json()) as { data?: { sponsors?: SponsorItem[] } };
          if (!cancelled) setSponsors(json.data?.sponsors ?? []);
        }

        if (dRes?.ok) {
          const json = (await dRes.json()) as { data?: { donations?: DonationItem[] } };
          if (!cancelled) setDonations(json.data?.donations ?? []);
        }

        if (!cancelled) setTournaments(loadedTournaments);

        // Fetch schedules for up to 8 tournaments to build real-time KPI & match lists
        const scheduleResults = await Promise.all(
          loadedTournaments.slice(0, 8).map(async (t) => {
            try {
              const r = await fetch(
                `${base}/api/v1/public/tournaments/${encodeURIComponent(t.tournamentId)}/schedule`
              );
              if (!r.ok) return [] as PublicScheduleMatch[];
              const json = (await r.json()) as { data?: { matches?: PublicScheduleMatch[] } };
              return (json.data?.matches ?? []).map((m) => ({
                ...m,
                tournamentId: t.tournamentId,
                tournamentName: t.name
              }));
            } catch {
              return [] as PublicScheduleMatch[];
            }
          })
        );

        if (!cancelled) {
          setMatches(scheduleResults.flat());
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    void loadHubData();
    const timer = window.setInterval(() => void loadHubData(), 20000);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, []);

  const kpis = useMemo(() => {
    const liveCount = matches.filter((m) => isLive(m.status)).length;
    const finishedCount = matches.filter((m) => isFinished(m.status)).length;
    return {
      tournaments: tournaments.length,
      live: liveCount,
      totalMatches: matches.length,
      finished: finishedCount
    };
  }, [matches, tournaments.length]);

  const filteredMatches = useMemo(() => {
    if (activeTab === "finished") return matches.filter((m) => isFinished(m.status));
    if (activeTab === "today") {
      const active = matches.filter((m) => isLive(m.status) || m.status === "SCHEDULED");
      return active.length > 0 ? active : matches;
    }
    return matches;
  }, [activeTab, matches]);

  async function onSubmitDonation(event: FormEvent) {
    event.preventDefault();
    setDonationNotice(null);
    const amountNum = Number(donationAmount);
    if (!donorNameTh.trim() || !donationPurposeTh.trim() || !Number.isFinite(amountNum) || amountNum <= 0) {
      setDonationNotice(
        lang === "th" ? "กรุณากรอกชื่อผู้บริจาค ยอดเงิน และวัตถุประสงค์ให้ครบถ้วน" : "Please fill all donation fields."
      );
      return;
    }

    setSubmittingDonation(true);
    try {
      const res = await fetch(`${getDefaultApiBaseUrl()}/api/v1/donations`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          donorNameTh: donorNameTh.trim(),
          amount: amountNum,
          purposeTh: donationPurposeTh.trim()
        })
      });
      if (!res.ok) {
        setDonationNotice(lang === "th" ? "ไม่สามารถส่งข้อมูลบริจาคได้ในขณะนี้" : "Could not submit donation.");
      } else {
        setDonorNameTh("");
        setDonationPurposeTh("");
        setDonationNotice(
          lang === "th"
            ? "บันทึกคำขอร่วมบริจาคเรียบร้อยแล้ว (รอผู้ดูแลระบบตรวจสอบและอนุมัติขึ้นทำเนียบ)"
            : "Donation submitted for Super Admin review."
        );
      }
    } finally {
      setSubmittingDonation(false);
    }
  }

  const tabs: Array<{ id: ArenaHomeTab; th: string; en: string }> = [
    { id: "finished", th: "แมตช์ที่จบแล้ว", en: "Finished" },
    { id: "notices", th: "ประกาศสนาม", en: "Court Notices" },
    { id: "today", th: "วันนี้ (Today)", en: "Today" },
    { id: "schedule", th: "โปรแกรมแข่งขัน", en: "Schedule" },
    { id: "standings", th: "ตารางคะแนน", en: "Standings" },
    { id: "sponsors", th: "ผู้สนับสนุน & ร้านค้า", en: "Sponsors & Shops" },
    { id: "donations", th: "ทำเนียบผู้บริจาค", en: "Donors" }
  ];

  const firstTournamentId = tournaments[0]?.tournamentId;

  return (
    <>
      <h1 className="arena-page-title">{lang === "th" ? "หน้าแรก" : "Home"}</h1>

      <div className="arena-filter-pills" role="tablist" aria-label="ArenaScore sections">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={activeTab === tab.id}
            className={`arena-filter-pill ${activeTab === tab.id ? "is-active" : ""}`}
            onClick={() => setActiveTab(tab.id)}
          >
            {lang === "th" ? tab.th : tab.en}
          </button>
        ))}
      </div>

      {bannerOpen ? (
        <div className="arena-banner" role="region" aria-label="Announcement">
          <div className="arena-banner-body">
            <span aria-hidden="true">🚀</span>
            <span>
              {lang === "th" ? (
                <>
                  ระบบถ่ายทอดสดคะแนนบาสเกตบอล FIBA Arena 2026 เปิดให้ผู้ชมทั่วไปเข้าดูได้ฟรี! กด{" "}
                  <a href="/public/tournaments">เปิดดูโปรแกรมและจอแสดงผลสด 16:9</a>{" "}
                  หรือร่วมสนับสนุนร้านค้าและกองทุนนักกีฬาเยาวชนด้านล่าง
                </>
              ) : (
                <>
                  FIBA Arena 2026 live basketball scoreboard is open to spectators!{" "}
                  <a href="/public/tournaments">Open schedules & 16:9 live displays</a> or support
                  our youth sponsors below.
                </>
              )}
            </span>
          </div>
          <button
            type="button"
            className="arena-banner-close"
            aria-label="Dismiss announcement"
            onClick={() => setBannerOpen(false)}
          >
            ✕
          </button>
        </div>
      ) : null}

      <section className="arena-feature-grid" aria-label="Featured shortcuts">
        <a
          className="arena-feature-card arena-feature-card--blue"
          href="/public/tournaments"
          onClick={(e) => {
            e.preventDefault();
            setActiveTab("today");
          }}
        >
          <span className="arena-hex-badge" aria-hidden="true">
            🏛️
          </span>
          <h3>{lang === "th" ? "แมตช์เด่นประจำวัน" : "Featured Today"}</h3>
          <p>
            {lang === "th"
              ? `${kpis.tournaments} ทัวร์นาเมนต์ · ${kpis.live} คู่กำลังแข่งสด`
              : `${kpis.tournaments} tournaments · ${kpis.live} live now`}
          </p>
        </a>

        <a className="arena-feature-card arena-feature-card--purple" href="/public/tournaments">
          <span className="arena-hex-badge" aria-hidden="true">
            ⚡
          </span>
          <h3>{lang === "th" ? "โปรแกรมการแข่งขัน" : "Match Schedule"}</h3>
          <p>
            {lang === "th"
              ? `รวม ${kpis.totalMatches} แมตช์ · เปิดโหมดจอสนาม 16:9`
              : `${kpis.totalMatches} matches · 16:9 court display mode`}
          </p>
        </a>

        <a
          className="arena-feature-card arena-feature-card--emerald"
          href={firstTournamentId ? `/public/tournaments/${firstTournamentId}/standings` : "/public/tournaments"}
        >
          <span className="arena-hex-badge" aria-hidden="true">
            📈
          </span>
          <h3>{lang === "th" ? "สถิติ & ตารางคะแนน" : "Stats & Standings"}</h3>
          <p>
            {lang === "th"
              ? "อัปเดตผลต่างแต้มและอันดับเรียลไทม์ 100%"
              : "100% event-sourced live standings & differentials"}
          </p>
        </a>
      </section>

      <section className="arena-command-bar" aria-label="Tournament tracking bar">
        <div>
          <div className="arena-command-title">
            <h2>
              {lang === "th"
                ? "ศูนย์ติดตามการแข่งขันและทัวร์นาเมนต์"
                : "Tournament & Live Match Center"}
            </h2>
            <span className="arena-live-chip">
              ● {lang === "th" ? "ซิงก์ผลสดอัตโนมัติ" : "Auto Live Sync"}
            </span>
          </div>
          <p className="arena-command-sub">
            {lang === "th"
              ? "สรุปจำนวนทัวร์นาเมนต์ คู่กำลังแข่งขัน และผลการแข่งขันสดแบบเรียลไทม์"
              : "Real-time overview of active tournaments, live courts, and official results"}
          </p>
        </div>

        <div className="arena-command-actions">
          <button type="button" className="arena-ghost-btn" onClick={toggleTheme}>
            {theme === "dark"
              ? lang === "th"
                ? "☀️ โหมดกลางวัน"
                : "☀️ Day Mode"
              : lang === "th"
                ? "🌙 โหมดกลางคืน"
                : "🌙 Night Mode"}
          </button>
          <a className="arena-cta-btn" href="/public/tournaments">
            📅 {lang === "th" ? "ดูโปรแกรมและจอสด" : "Schedule & Live"}
          </a>
          <button
            type="button"
            className="arena-ghost-btn"
            onClick={() => setActiveTab("standings")}
          >
            📊 {lang === "th" ? "ตารางคะแนน" : "Standings"}
          </button>
        </div>
      </section>

      <section className="arena-kpi-grid" aria-label="Live metrics">
        <article className="arena-kpi-card">
          <div className="arena-kpi-head">
            <span>{lang === "th" ? "ทัวร์นาเมนต์" : "Tournaments"}</span>
            <span aria-hidden="true">🏆</span>
          </div>
          <div className="arena-kpi-value arena-kpi-value--emerald">{kpis.tournaments}</div>
          <span className="arena-command-sub">
            {lang === "th" ? "รายการที่เปิดให้บริการ" : "Active competitions"}
          </span>
          <div className="arena-kpi-bar">
            <span style={{ width: kpis.tournaments > 0 ? "82%" : "15%" }} />
          </div>
        </article>

        <article className="arena-kpi-card">
          <div className="arena-kpi-head">
            <span>{lang === "th" ? "กำลังแข่งสด" : "Live Now"}</span>
            <span aria-hidden="true">📡</span>
          </div>
          <div className="arena-kpi-value arena-kpi-value--cyan">{kpis.live}</div>
          <span className="arena-command-sub">
            {lang === "th" ? "คู่แข่งบนสนามขณะนี้" : "Courts in play"}
          </span>
          <div className="arena-kpi-bar">
            <span style={{ width: kpis.live > 0 ? "100%" : "24%" }} />
          </div>
        </article>

        <article className="arena-kpi-card">
          <div className="arena-kpi-head">
            <span>{lang === "th" ? "แมตช์ทั้งหมด" : "Total Matches"}</span>
            <span aria-hidden="true">📅</span>
          </div>
          <div className="arena-kpi-value">{kpis.totalMatches}</div>
          <span className="arena-command-sub">
            {lang === "th" ? "ตารางแข่งขันในระบบ" : "Scheduled in system"}
          </span>
          <div className="arena-kpi-bar">
            <span style={{ width: kpis.totalMatches > 0 ? "76%" : "15%" }} />
          </div>
        </article>

        <article className="arena-kpi-card">
          <div className="arena-kpi-head">
            <span>{lang === "th" ? "แข่งจบแล้ว" : "Finished"}</span>
            <span aria-hidden="true">✅</span>
          </div>
          <div className="arena-kpi-value">{kpis.finished}</div>
          <span className="arena-command-sub">
            {lang === "th" ? "บันทึกผลอย่างเป็นทางการ" : "Official final results"}
          </span>
          <div className="arena-kpi-bar">
            <span
              style={{
                width:
                  kpis.totalMatches > 0
                    ? `${Math.min(100, Math.round((kpis.finished / kpis.totalMatches) * 100))}%`
                    : "15%"
              }}
            />
          </div>
        </article>
      </section>

      {activeTab === "sponsors" ? (
        <section className="arena-section-card">
          <h3>{lang === "th" ? "ผู้สนับสนุน & ร้านค้าพันธมิตร" : "Sponsors & Partner Shops"}</h3>
          {sponsors.length === 0 ? (
            <p className="arena-command-sub">
              {lang === "th" ? "ยังไม่มีรายการผู้สนับสนุน" : "No active sponsors yet."}
            </p>
          ) : (
            <div className="arena-card-grid">
              {sponsors.map((s) => (
                <article key={s.id} className="arena-item-card">
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                    <strong>
                      {s.icon} {lang === "th" ? s.fullNameTh : s.fullNameEn}
                    </strong>
                    <span className="arena-badge arena-badge--amber">{s.tier}</span>
                  </div>
                  <span className="arena-command-sub">
                    {lang === "th" ? s.categoryTh : s.categoryEn}
                  </span>
                  <p style={{ margin: 0, fontSize: "0.88rem" }}>
                    {lang === "th" ? s.descTh : s.descEn}
                  </p>
                  {s.perkTh || s.perkEn ? (
                    <span className="arena-badge">
                      🎁 {lang === "th" ? s.perkTh : s.perkEn}
                    </span>
                  ) : null}
                </article>
              ))}
            </div>
          )}
        </section>
      ) : activeTab === "donations" ? (
        <section className="arena-section-card">
          <h3>{lang === "th" ? "ทำเนียบผู้บริจาคและกองทุนเยาวชน" : "Donors Hall of Fame"}</h3>
          <div className="arena-card-grid" style={{ marginBottom: 20 }}>
            {donations.map((d) => (
              <article key={d.id} className="arena-item-card">
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                  <strong>{lang === "th" ? d.donorNameTh : d.donorNameEn || d.donorNameTh}</strong>
                  <span className="arena-badge">฿{d.amount.toLocaleString()}</span>
                </div>
                <p style={{ margin: 0, fontSize: "0.86rem" }}>
                  {lang === "th" ? d.purposeTh : d.purposeEn || d.purposeTh}
                </p>
                {d.messageTh ? (
                  <span className="arena-command-sub">“{d.messageTh}”</span>
                ) : null}
              </article>
            ))}
          </div>

          <form onSubmit={onSubmitDonation} style={{ display: "grid", gap: 10, maxWidth: 520 }}>
            <strong>{lang === "th" ? "ร่วมสนับสนุนกองทุนนักกีฬา" : "Submit a Donation Pledge"}</strong>
            <input
              className="arena-input"
              placeholder={lang === "th" ? "ชื่อผู้บริจาค / ชมรม / ร้านค้า" : "Donor or club name"}
              value={donorNameTh}
              onChange={(e) => setDonorNameTh(e.target.value)}
              required
            />
            <input
              className="arena-input"
              type="number"
              min={1}
              placeholder={lang === "th" ? "จำนวนเงิน (บาท)" : "Amount (THB)"}
              value={donationAmount}
              onChange={(e) => setDonationAmount(e.target.value)}
              required
            />
            <input
              className="arena-input"
              placeholder={lang === "th" ? "วัตถุประสงค์ (เช่น สมทบทุนน้ำดื่ม / ถ้วยรางวัล)" : "Purpose"}
              value={donationPurposeTh}
              onChange={(e) => setDonationPurposeTh(e.target.value)}
              required
            />
            <div>
              <button type="submit" className="arena-cta-btn" disabled={submittingDonation}>
                {submittingDonation
                  ? lang === "th"
                    ? "กำลังบันทึก..."
                    : "Submitting..."
                  : lang === "th"
                    ? "ส่งข้อมูลร่วมบริจาค"
                    : "Submit Pledge"}
              </button>
            </div>
            {donationNotice ? <p className="arena-command-sub">{donationNotice}</p> : null}
          </form>
        </section>
      ) : activeTab === "notices" ? (
        <section className="arena-section-card">
          <h3>{lang === "th" ? "ประกาศจากโต๊ะอำนวยการสนาม" : "Court & Venue Notices"}</h3>
          <div className="arena-card-grid">
            <article className="arena-item-card">
              <span className="arena-badge">LIVE SYSTEM</span>
              <strong>
                {lang === "th" ? "จอแสดงผลสนาม 16:9 พร้อมใช้งานทุกสนาม" : "16:9 Court Display Ready"}
              </strong>
              <p className="arena-command-sub">
                {lang === "th"
                  ? "เข้าชมคะแนนสดและสถิติรายควอเตอร์จาก Event Store หลักได้ทันทีโดยไม่ต้องล็อกอิน"
                  : "Spectators can follow real-time scores and period breakdowns directly."}
              </p>
            </article>
            <article className="arena-item-card">
              <span className="arena-badge arena-badge--amber">CHECK-IN</span>
              <strong>
                {lang === "th" ? "นักกีฬาและโค้ชตรวจรายชื่อก่อนแข่ง 15 นาที" : "15-Minute Pre-Match Roster Check"}
              </strong>
              <p className="arena-command-sub">
                {lang === "th"
                  ? "ตรวจสอบหมายเลขเสื้อและตัวจริง 5 คนแรก (หรือ 3 คนสำหรับ 3x3) ที่โต๊ะกรรมการ"
                  : "Verify jersey numbers and starters with table officials before tip-off."}
              </p>
            </article>
          </div>
        </section>
      ) : activeTab === "standings" ? (
        <section className="arena-section-card">
          <h3>{lang === "th" ? "เลือกทัวร์นาเมนต์เพื่อดูตารางคะแนน" : "Tournament Standings"}</h3>
          <div className="arena-card-grid">
            {tournaments.map((t) => (
              <article key={t.tournamentId} className="arena-item-card">
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                  <strong>{t.name}</strong>
                  <span className="arena-badge">{t.status}</span>
                </div>
                <div style={{ display: "flex", gap: 8, marginTop: 6 }}>
                  <a
                    className="arena-cta-btn"
                    href={`/public/tournaments/${encodeURIComponent(t.tournamentId)}/standings`}
                  >
                    📊 {lang === "th" ? "เปิดตารางคะแนน" : "View Standings"}
                  </a>
                  <a
                    className="arena-ghost-btn"
                    href={`/public/tournaments/${encodeURIComponent(t.tournamentId)}/schedule`}
                  >
                    📅 {lang === "th" ? "โปรแกรม" : "Schedule"}
                  </a>
                </div>
              </article>
            ))}
          </div>
        </section>
      ) : (
        <section className="arena-section-card">
          <h3>
            {activeTab === "finished"
              ? lang === "th"
                ? "ผลการแข่งขันที่จบแล้ว"
                : "Finished Matches"
              : lang === "th"
                ? "โปรแกรมและผลการแข่งขันล่าสุด"
                : "Matches & Tournaments"}
          </h3>
          {loading ? (
            <p className="arena-command-sub">
              {lang === "th" ? "กำลังโหลดข้อมูลการแข่งขัน..." : "Loading live tournament data..."}
            </p>
          ) : filteredMatches.length === 0 ? (
            <p className="arena-command-sub">
              {lang === "th" ? "ยังไม่มีแมตช์ในหมวดนี้" : "No matches in this filter yet."}
            </p>
          ) : (
            <div className="arena-card-grid">
              {filteredMatches.slice(0, 12).map((m) => (
                <article key={m.matchId} className="arena-item-card">
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                    <span className="arena-command-sub">{m.tournamentName || "Tournament"}</span>
                    <span className={`arena-badge ${isLive(m.status) ? "arena-badge--danger" : ""}`}>
                      {m.status}
                    </span>
                  </div>
                  <div style={{ fontWeight: 800, fontSize: "1rem" }}>
                    {m.homeTeamName || "Home"} {m.homeScore ?? 0} — {m.awayScore ?? 0}{" "}
                    {m.awayTeamName || "Away"}
                  </div>
                  <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginTop: 4 }}>
                    <a className="arena-ghost-btn" href={`/public/scoreboard/${m.matchId}`}>
                      📺 {lang === "th" ? "จอคะแนน" : "Scoreboard"}
                    </a>
                    <a className="arena-ghost-btn" href={`/public/display/${m.matchId}`}>
                      🖥️ 16:9
                    </a>
                    {isFinished(m.status) ? (
                      <a className="arena-cta-btn" href={`/public/match-summary/${m.matchId}`}>
                        📋 {lang === "th" ? "สรุปผล" : "Summary"}
                      </a>
                    ) : null}
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      )}
    </>
  );
}
