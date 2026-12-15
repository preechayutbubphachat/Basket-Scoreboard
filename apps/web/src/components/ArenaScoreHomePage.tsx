import React, { useEffect, useMemo, useState, type FormEvent } from "react";
import { useCurrentUser } from "../auth/AuthProvider";
import { getDefaultApiBaseUrl } from "../lib/apiClient";
import { fetchPublicJsonCached } from "../lib/publicApiCache";
import {
  ArenaIconBasketball,
  ArenaIconBolt,
  ArenaIconBuilding,
  ArenaIconCalendar,
  ArenaIconChart,
  ArenaIconCheck,
  ArenaIconClock,
  ArenaIconGlobe,
  ArenaIconLive,
  ArenaIconMoon,
  ArenaIconSpark,
  ArenaIconSun,
  ArenaIconTrophy,
  ArenaSparkline
} from "./ArenaIcons";
import { ArenaHomeLowerSections } from "./ArenaHomeLowerSections";
import { useArenaUi } from "./ArenaScoreShell";

export type HomeTabKey =
  | "finished"
  | "notices"
  | "announcements"
  | "today"
  | "schedule"
  | "standings"
  | "sponsors"
  | "donations"
  | "donors";

export type ArenaHomeTab = HomeTabKey;

type CanonicalHomeTab =
  | "finished"
  | "announcements"
  | "today"
  | "schedule"
  | "standings"
  | "sponsors"
  | "donors";

function normalizeHomeTab(tab: HomeTabKey): CanonicalHomeTab {
  if (tab === "notices") return "announcements";
  if (tab === "donations") return "donors";
  return tab;
}

export type HomeAnnouncementItem = {
  id: string;
  badgeTh: string;
  badgeEn: string;
  badgeTone: "priority" | "rules" | "info";
  timeTh: string;
  timeEn: string;
  courtTagTh: string;
  courtTagEn: string;
  titleTh: string;
  titleEn: string;
  descTh: string;
  descEn: string;
  ctaHref: string;
  ctaLabelTh: string;
  ctaLabelEn: string;
};

const DEFAULT_ARENA_ANNOUNCEMENTS: readonly HomeAnnouncementItem[] = [
  {
    id: "ann-fiba-live",
    badgeTh: "ประกาศสำคัญ",
    badgeEn: "Important",
    badgeTone: "priority",
    timeTh: "วันนี้ • 11:00 น.",
    timeEn: "Today • 11:00 AM",
    courtTagTh: "สนามหลัก • Court A",
    courtTagEn: "Main Arena • Court A",
    titleTh: "เปิดระบบกระดานคะแนนดิจิทัล FIBA Arena 2026",
    titleEn: "FIBA Arena 2026 Digital Scoreboard System Live",
    descTh: "ระบบรองรับการจับเวลาระดับเสี้ยววินาที Shot Clock 24s/14s และแสดงคะแนนสดแบบเรียลไทม์ พร้อมเชื่อมต่อจอแสดงผล LED 16:9 ทั่วสนาม",
    descEn: "Real-time synchronized 24s/14s shot clock and period scoring active across all 16:9 arena LED displays.",
    ctaHref: "/public/tournaments",
    ctaLabelTh: "เปิดโปรแกรม & จอ 16:9",
    ctaLabelEn: "Open Schedule & 16:9"
  },
  {
    id: "ann-overtime-rules",
    badgeTh: "กติกาการแข่งขัน",
    badgeEn: "FIBA Rules",
    badgeTone: "rules",
    timeTh: "อัปเดตล่าสุด",
    timeEn: "Official Rules",
    courtTagTh: "ทุกสนามแข่งขัน",
    courtTagEn: "All Courts",
    titleTh: "มาตรฐานเวลาและการต่อเวลาพิเศษ (Overtime Regulation)",
    titleEn: "Overtime & Game Clock Official Standards",
    descTh: "การแข่งขันใช้กติกา FIBA 4 ควอเตอร์ ควอเตอร์ละ 10 นาที กรณีแต้มเสมอกันจะต่อเวลาพิเศษ Period ละ 5 นาทีจนกว่าจะมีผู้ชนะ",
    descEn: "Matches follow standard 4x10 minute FIBA quarters with 5-minute overtime periods until a winner is decided.",
    ctaHref: "/public/standings",
    ctaLabelTh: "ดูตารางคะแนน",
    ctaLabelEn: "View Standings"
  },
  {
    id: "ann-led-kiosk",
    badgeTh: "โหมดแสดงผลสด",
    badgeEn: "Display Mode",
    badgeTone: "info",
    timeTh: "โหมดจอสนาม",
    timeEn: "Arena Kiosk",
    courtTagTh: "Broadcast Hub • 16:9",
    courtTagEn: "Broadcast Hub • 16:9",
    titleTh: "รองรับการเปิดกระดานคะแนนแบบ Fullscreen ขึ้นจอ LED 16:9",
    titleEn: "Ultra-Wide 16:9 LED Scoreboard Display Available",
    descTh: "กดปุ่ม 16:9 บนการ์ดแมตช์ใดก็ได้เพื่อเปิดหน้าจอกระดานคะแนนขนาดใหญ่ไร้สิ่งรบกวนตา ซิงค์ข้อมูลสกอร์สดอัตโนมัติ",
    descEn: "Launch the clean 16:9 scoreboard display from any match card with zero-refresh live score synchronization.",
    ctaHref: "/public/tournaments",
    ctaLabelTh: "ทดลองเปิดโหมดแสดงผล",
    ctaLabelEn: "Launch Live Display"
  }
];

type PublicTournament = {
  tournamentId: string;
  name: string;
  season?: string | null;
  status: string;
  matchCount?: number;
  liveMatchCount?: number;
  finishedMatchCount?: number;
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

export type SponsorItem = {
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
  icon?: string;
  href?: string;
};

export type DonationItem = {
  id: string;
  donorNameTh: string;
  donorNameEn?: string;
  amount: number;
  purposeTh: string;
  purposeEn?: string;
  messageTh?: string;
  tierLabelTh?: string;
  tierLabelEn?: string;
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

function getOptionalCurrentUser() {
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

export function ArenaScoreHomePage({
  initialTab = "today",
  initialSponsors,
  initialDonors,
  initialAnnouncements,
  initialMatches,
  initialTournaments
}: {
  initialTab?: HomeTabKey;
  initialSponsors?: SponsorItem[];
  initialDonors?: DonationItem[];
  initialAnnouncements?: HomeAnnouncementItem[];
  initialMatches?: PublicScheduleMatch[];
  initialTournaments?: PublicTournament[];
}) {
  const { currentUser } = getOptionalCurrentUser();
  const { lang, theme, toggleTheme } = useArenaUi();
  const [activeTab, setActiveTab] = useState<CanonicalHomeTab>(() => normalizeHomeTab(initialTab));
  const [bannerOpen, setBannerOpen] = useState(true);
  const [tournaments, setTournaments] = useState<PublicTournament[]>(initialTournaments ?? []);
  const [matches, setMatches] = useState<PublicScheduleMatch[]>(initialMatches ?? []);
  const [sponsors, setSponsors] = useState<SponsorItem[]>(initialSponsors ?? []);
  const [donations, setDonations] = useState<DonationItem[]>(initialDonors ?? []);
  const announcements = initialAnnouncements ?? DEFAULT_ARENA_ANNOUNCEMENTS;
  const [loading, setLoading] = useState(!initialMatches && !initialTournaments);

  const [donorNameTh, setDonorNameTh] = useState("");
  const [donationAmount, setDonationAmount] = useState("1000");
  const [donationPurposeTh, setDonationPurposeTh] = useState("");
  const [donationNotice, setDonationNotice] = useState<string | null>(null);
  const [submittingDonation, setSubmittingDonation] = useState(false);

  const t = (th: string, en: string) => (lang === "th" ? th : en);

  useEffect(() => {
    setActiveTab(normalizeHomeTab(initialTab));
  }, [initialTab]);

  useEffect(() => {
    if (initialMatches || initialTournaments || initialSponsors || initialDonors) {
      setLoading(false);
      return;
    }
    let cancelled = false;
    const base = getDefaultApiBaseUrl();

    async function loadHubData() {
      setLoading(true);
      try {
        const [tJson, sPublicJson, dPublicJson] = await Promise.all([
          fetchPublicJsonCached<{ data?: { tournaments?: PublicTournament[] } }>(`${base}/public/tournaments`, 15_000),
          fetchPublicJsonCached<{ data?: { sponsors?: SponsorItem[] } }>(`${base}/public/sponsors`, 30_000),
          fetchPublicJsonCached<{ data?: { donors?: DonationItem[]; donations?: DonationItem[] } }>(`${base}/public/donors`, 30_000)
        ]);

        const sJson =
          sPublicJson?.data?.sponsors
            ? sPublicJson
            : await fetchPublicJsonCached<{ data?: { sponsors?: SponsorItem[] } }>(`${base}/sponsors`, 30_000);
        const dJson =
          dPublicJson?.data?.donors || dPublicJson?.data?.donations
            ? dPublicJson
            : await fetchPublicJsonCached<{ data?: { donors?: DonationItem[]; donations?: DonationItem[] } }>(`${base}/donations`, 30_000);

        const loadedTournaments: PublicTournament[] = tJson?.data?.tournaments ?? [];

        if (sJson?.data?.sponsors && !cancelled) {
          setSponsors(sJson.data.sponsors);
        }

        const loadedDonors = dJson?.data?.donors ?? dJson?.data?.donations;
        if (loadedDonors && !cancelled) {
          setDonations(loadedDonors);
        }

        if (!cancelled) setTournaments(loadedTournaments);

        const scheduleResults = await Promise.all(
          loadedTournaments.slice(0, 8).map(async (item) => {
            const json = await fetchPublicJsonCached<{ data?: { matches?: PublicScheduleMatch[] } }>(
              `${base}/public/tournaments/${encodeURIComponent(item.tournamentId)}/schedule`,
              10_000
            );
            return (json?.data?.matches ?? []).map((m) => ({
              ...m,
              tournamentId: item.tournamentId,
              tournamentName: item.name
            }));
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
    const upcomingCount = Math.max(0, matches.length - liveCount - finishedCount);
    const total = matches.length;
    const livePct = total > 0 ? Math.round((liveCount / total) * 100) : 0;
    const finishedPct = total > 0 ? Math.round((finishedCount / total) * 100) : 0;
    const upcomingPct = total > 0 ? Math.max(0, 100 - livePct - finishedPct) : 0;
    return {
      tournaments: tournaments.length,
      live: liveCount,
      totalMatches: total,
      finished: finishedCount,
      upcoming: upcomingCount,
      livePct,
      finishedPct,
      upcomingPct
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

  const isStaff =
    currentUser &&
    [currentUser.role, ...(currentUser.roles ?? [])].some((r) =>
      ["SUPER_ADMIN", "ADMIN", "REFEREE", "SCORER"].includes(r)
    );

  async function onSubmitDonation(event: FormEvent) {
    event.preventDefault();
    setDonationNotice(null);
    const amountNum = Number(donationAmount);
    if (!donorNameTh.trim() || !donationPurposeTh.trim() || !Number.isFinite(amountNum) || amountNum <= 0) {
      setDonationNotice(t("กรุณากรอกชื่อผู้บริจาค ยอดเงิน และวัตถุประสงค์ให้ครบถ้วน", "Please fill all donation fields."));
      return;
    }

    setSubmittingDonation(true);
    try {
      const res = await fetch(`${getDefaultApiBaseUrl()}/donations`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          donorNameTh: donorNameTh.trim(),
          amount: amountNum,
          purposeTh: donationPurposeTh.trim()
        })
      });
      if (!res.ok) {
        setDonationNotice(t("ไม่สามารถส่งข้อมูลบริจาคได้ในขณะนี้", "Could not submit donation."));
      } else {
        setDonorNameTh("");
        setDonationPurposeTh("");
        setDonationNotice(
          t(
            "บันทึกคำขอร่วมบริจาคเรียบร้อยแล้ว (รอผู้ดูแลระบบตรวจสอบและอนุมัติขึ้นทำเนียบ)",
            "Donation submitted for Super Admin review."
          )
        );
      }
    } finally {
      setSubmittingDonation(false);
    }
  }

  const tabs: Array<{ id: CanonicalHomeTab; th: string; en: string }> = [
    { id: "finished", th: "แมตช์ที่จบแล้ว", en: "Finished" },
    { id: "announcements", th: "ประกาศสนาม", en: "Bulletins" },
    { id: "today", th: "วันนี้ (Today)", en: "Today" },
    { id: "schedule", th: "โปรแกรมแข่งขัน", en: "Schedule" },
    { id: "standings", th: "ตารางคะแนน", en: "Standings" },
    { id: "sponsors", th: "ผู้สนับสนุน & ร้านค้า", en: "Sponsors" },
    { id: "donors", th: "ทำเนียบผู้บริจาค", en: "Donors" }
  ];

  const totalDonated = useMemo(
    () => donations.reduce((sum, item) => sum + (Number.isFinite(item.amount) ? item.amount : 0), 0),
    [donations]
  );
  const donorGoal = 200_000;
  const donorProgressPct = Math.min(100, Math.round((totalDonated / donorGoal) * 1000) / 10);

  const finishedRatio =
    kpis.totalMatches > 0 ? Math.min(1, kpis.finished / kpis.totalMatches) : 0.15;

  return (
    <div className="finora-home-stage">
      <div className="zenyvo-home-container">
        {/* 7 Category Pill Strip — exact 1:1 original classes */}
        <div
          className="zenyvo-nerdytips-pill-strip no-print"
          role="navigation"
          aria-label={t("แถบทางลัดหน้าแรก", "Quick arena navigation")}
        >
          <div className="finora-clip-nav-inner">
            {tabs.map((tab) => (
              <button
                key={tab.id}
                type="button"
                className={`zenyvo-nt-pill tactile-btn${activeTab === tab.id ? " active" : ""}`}
                onClick={() => setActiveTab(tab.id)}
              >
                {t(tab.th, tab.en)}
              </button>
            ))}
          </div>
        </div>

        {/* Staff quick control banner (shown when logged in as staff) */}
        {isStaff && currentUser ? (
          <aside className="zenyvo-staff-banner zenyvo-operator-banner" aria-label={t("แถบควบคุมเจ้าหน้าที่", "Staff Quick Control Banner")}>
            <div className="zenyvo-staff-banner__content">
              <div className="zenyvo-staff-banner__badge">
                <span className="zenyvo-pulse-dot" aria-hidden="true" />
                <ArenaIconSpark size={14} />
                <span>
                  {currentUser.role === "SUPER_ADMIN"
                    ? t("ซูเปอร์แอดมิน (Super Admin)", "Super Admin")
                    : currentUser.role === "ADMIN"
                      ? t("ผู้ดูแลระบบ (Admin)", "Admin")
                      : t("กรรมการประจำโต๊ะ (Table Referee)", "Table Referee")}
                </span>
              </div>
              <div className="zenyvo-staff-banner__info">
                <strong>{t("โหมดเจ้าหน้าที่สนามพร้อมปฏิบัติงาน", "Field Staff Operations Active")}</strong>
                <span>
                  {t(
                    `เข้าสู่ระบบโดย ${currentUser.displayName || currentUser.email || "ผู้ดูแลระบบ"} — ปลดล็อกปุ่มควบคุมการแข่งขันสดและจัดการแมตช์แล้ว`,
                    `Logged in as ${currentUser.displayName || currentUser.email || "Admin"} — Live scoring & match management unlocked.`
                  )}
                </span>
              </div>
            </div>
            <div className="zenyvo-staff-banner__actions">
              <a href="/operator/matches" className="button-link zenyvo-btn-display tactile-btn">
                <ArenaIconLive size={15} />
                <span>{t("นัดที่ดูแล (Operator Room)", "Operator Room")}</span>
              </a>
              <a href="/admin/matches" className="button-link secondary tactile-btn">
                <ArenaIconBasketball size={15} />
                <span>{t("จัดการแมตช์ (Matches)", "Manage Matches")}</span>
              </a>
              <a href="/admin" className="button-link secondary tactile-btn">
                <ArenaIconTrophy size={15} />
                <span>{t("ศูนย์แอดมิน (Admin Hub)", "Admin Hub")}</span>
              </a>
            </div>
          </aside>
        ) : null}

        {/* Announcement Alert Bar — exact 1:1 original classes */}
        {bannerOpen ? (
          <div
            className="zenyvo-nerdytips-alert-bar"
            role="region"
            aria-label={t("แจ้งเตือนสถานะสนาม", "Arena status notification")}
          >
            <div className="zenyvo-nt-alert-icon" aria-hidden="true">
              <ArenaIconSpark size={18} />
            </div>
            <p className="zenyvo-nt-alert-text">
              {t(
                "ระบบถ่ายทอดสดคะแนนบาสเกตบอล FIBA Arena 2026 เปิดให้ผู้ชมทั่วไปเข้าดูได้ฟรี! กด ",
                "FIBA Arena 2026 Live Scoreboard is open to all spectators! Click "
              )}
              <a href="/public/tournaments" className="zenyvo-nt-alert-inline-link">
                {t("เปิดดูโปรแกรมและจอแสดงผลสด 16:9", "open live 16:9 court display")}
              </a>
              {t(
                " หรือร่วมสนับสนุนร้านค้าและกองทุนนักกีฬาเยาวชนด้านล่าง",
                " or explore our community sponsors and youth fund below!"
              )}
            </p>
            <button
              type="button"
              className="zenyvo-nt-alert-close"
              aria-label={t("ซ่อนแถบแจ้งเตือน", "Dismiss notification")}
              onClick={() => setBannerOpen(false)}
            >
              ✕
            </button>
          </div>
        ) : null}

        {/* 3 Hexagon Feature Cards — exact 1:1 original classes */}
        <div
          className="zenyvo-nerdytips-feature-grid"
          aria-label={t("ทางลัดไฮไลต์สนามแข่งขัน", "Arena highlight cards")}
        >
          <a
            href="/public/tournaments"
            data-lift=""
            className="zenyvo-nt-feature-card glow-blue motion-glass-interactive motion-stagger-enter tactile-btn"
          >
            <div className="zenyvo-nt-hex-badge hex-blue cc-hex-badge is-blue" aria-hidden="true">
              <div className="zenyvo-nt-hex-inner">
                <ArenaIconBuilding size={20} />
              </div>
            </div>
            <h3 className="zenyvo-nt-feature-title">{t("แมตช์เด่นประจำวัน", "Daily Featured Matches")}</h3>
            <span className="zenyvo-nt-feature-sub">
              {t(
                `${kpis.tournaments} ทัวร์นาเมนต์ • ${kpis.live} คู่กำลังแข่งสด`,
                `${kpis.tournaments} Tournaments • ${kpis.live} Live Now`
              )}
            </span>
          </a>

          <a
            href="/public/tournaments"
            data-lift=""
            className="zenyvo-nt-feature-card glow-purple motion-glass-interactive motion-stagger-enter tactile-btn"
          >
            <div className="zenyvo-nt-hex-badge hex-purple cc-hex-badge is-purple" aria-hidden="true">
              <div className="zenyvo-nt-hex-inner">
                <ArenaIconBolt size={20} />
              </div>
            </div>
            <h3 className="zenyvo-nt-feature-title">{t("โปรแกรมการแข่งขัน", "Upcoming Matches")}</h3>
            <span className="zenyvo-nt-feature-sub">
              {t(
                `รวม ${kpis.totalMatches} แมตช์ • เปิดโหมดจอสนาม 16:9`,
                `${kpis.totalMatches} Total Matches • 16:9 Display Mode`
              )}
            </span>
          </a>

          <a
            href="/public/standings"
            data-lift=""
            className="zenyvo-nt-feature-card glow-emerald motion-glass-interactive motion-stagger-enter tactile-btn"
          >
            <div className="zenyvo-nt-hex-badge hex-emerald cc-hex-badge is-emerald" aria-hidden="true">
              <div className="zenyvo-nt-hex-inner">
                <ArenaIconChart size={20} />
              </div>
            </div>
            <h3 className="zenyvo-nt-feature-title">{t("สถิติ & ตารางคะแนน", "Standings & Stats")}</h3>
            <span className="zenyvo-nt-feature-sub">
              {t("อัปเดตผลต่างแต้มและอันดับเรียลไทม์ 100%", "100% Real-Time Point Diff & Rankings")}
            </span>
          </a>
        </div>

        {/* Live Telemetry Header & 4 Sparkline KPI Cards — exact 1:1 original classes */}
        <section className="finora-kpi-section" aria-label={t("ภาพรวมระบบการแข่งขัน", "Arena Operations Overview")}>
          <div className="finora-kpi-header motion-stagger-enter">
            <div>
              <div className="finora-kpi-header-title-row">
                <h2 className="finora-kpi-header-title">
                  {t("ศูนย์ติดตามการแข่งขันและทัวร์นาเมนต์", "Arena Command & Tournament Telemetry")}
                </h2>
                <span className="finora-live-badge" data-pill="true">
                  <span className="motion-live-dot" aria-hidden="true" />
                  <span>{t("ซิงก์ผลสดอัตโนมัติ", "Live Sync Active")}</span>
                </span>
              </div>
              <p className="finora-kpi-header-sub">
                {t(
                  "สรุปจำนวนทัวร์นาเมนต์ คู่กำลังแข่งขัน และผลการแข่งขันสดแบบเรียลไทม์",
                  "Real-time telemetry across active tournaments, live courts, and completed fixtures."
                )}
              </p>
            </div>

            <div className="finora-kpi-header-actions no-print">
              <button
                type="button"
                className="finora-header-cta is-secondary finora-theme-toggle-btn tactile-btn"
                aria-pressed={theme === "light"}
                onClick={toggleTheme}
              >
                {theme === "dark" ? <ArenaIconSun size={15} /> : <ArenaIconMoon size={15} />}
                <span>{theme === "dark" ? t("โหมดกลางวัน", "Daylight") : t("โหมดกลางคืน", "Night Mode")}</span>
              </button>
              <a className="finora-header-cta is-primary tactile-btn" href="/public/tournaments">
                <ArenaIconCalendar size={15} />
                <span>{t("ดูโปรแกรมและจอสด", "Live Schedule & Display")}</span>
              </a>
              <a className="finora-header-cta is-secondary tactile-btn" href="/public/standings">
                <ArenaIconChart size={15} />
                <span>{t("ตารางคะแนน", "Standings")}</span>
              </a>
            </div>
          </div>

          <div className="finora-kpi-grid">
            <div data-kpi-card="true" data-lift="" className="finora-kpi-card motion-glass-interactive motion-stagger-enter">
              <div className="finora-kpi-card-top">
                <span className="finora-kpi-label">{t("ทัวร์นาเมนต์", "Tournaments")}</span>
                <span className="finora-kpi-icon" aria-hidden="true">
                  <ArenaIconTrophy size={16} />
                </span>
              </div>
              <div className="finora-kpi-value-row cc-kpi-body">
                <p data-kpi-value="true" className="finora-kpi-value tone-emerald">
                  {kpis.tournaments}
                </p>
                <ArenaSparkline tone="emerald" />
              </div>
              <p className="finora-kpi-sub">{t("รายการที่เปิดให้บริการ", "Active championships")}</p>
              <div className="motion-meter-track" aria-hidden="true">
                <div className="motion-meter-bar tone-emerald" style={{ "--meter-scale": kpis.tournaments > 0 ? 0.85 : 0.15 } as React.CSSProperties} />
              </div>
            </div>

            <div data-kpi-card="true" data-lift="" className="finora-kpi-card motion-glass-interactive motion-stagger-enter">
              <div className="finora-kpi-card-top">
                <span className="finora-kpi-label">{t("กำลังแข่งสด", "Live Now")}</span>
                <span className="finora-kpi-icon" aria-hidden="true">
                  <ArenaIconLive size={16} />
                </span>
              </div>
              <div className="finora-kpi-value-row cc-kpi-body">
                <p data-kpi-value="true" className="finora-kpi-value tone-cyan">
                  {kpis.live}
                </p>
                <ArenaSparkline tone="cyan" />
              </div>
              <p className="finora-kpi-sub">{t("คู่แข่งบนสนามขณะนี้", "Courts in play")}</p>
              <div className="motion-meter-track" aria-hidden="true">
                <div className="motion-meter-bar tone-cyan" style={{ "--meter-scale": kpis.live > 0 ? 0.95 : 0.2 } as React.CSSProperties} />
              </div>
            </div>

            <div data-kpi-card="true" data-lift="" className="finora-kpi-card motion-glass-interactive motion-stagger-enter">
              <div className="finora-kpi-card-top">
                <span className="finora-kpi-label">{t("แมตช์ทั้งหมด", "Total Matches")}</span>
                <span className="finora-kpi-icon" aria-hidden="true">
                  <ArenaIconCalendar size={16} />
                </span>
              </div>
              <div className="finora-kpi-value-row cc-kpi-body">
                <p data-kpi-value="true" className="finora-kpi-value">
                  {kpis.totalMatches}
                </p>
                <ArenaSparkline tone="amber" />
              </div>
              <p className="finora-kpi-sub">{t("ตารางแข่งขันในระบบ", "Scheduled fixtures")}</p>
              <div className="motion-meter-track" aria-hidden="true">
                <div className="motion-meter-bar tone-emerald" style={{ "--meter-scale": kpis.totalMatches > 0 ? 0.78 : 0.15 } as React.CSSProperties} />
              </div>
            </div>

            <div data-kpi-card="true" data-lift="" className="finora-kpi-card motion-glass-interactive motion-stagger-enter">
              <div className="finora-kpi-card-top">
                <span className="finora-kpi-label">{t("แข่งจบแล้ว", "Finished")}</span>
                <span className="finora-kpi-icon" aria-hidden="true">
                  <ArenaIconCheck size={16} />
                </span>
              </div>
              <div className="finora-kpi-value-row cc-kpi-body">
                <p data-kpi-value="true" className="finora-kpi-value">
                  {kpis.finished}
                </p>
                <ArenaSparkline tone="sky" />
              </div>
              <p className="finora-kpi-sub">{t("บันทึกผลอย่างเป็นทางการ", "Official final results")}</p>
              <div className="motion-meter-track" aria-hidden="true">
                <div className="motion-meter-bar tone-sky" style={{ "--meter-scale": finishedRatio } as React.CSSProperties} />
              </div>
            </div>
          </div>

          <div className="finora-allocation-card cc-ratio-bar-card motion-glass-interactive motion-stagger-enter">
            <div className="finora-allocation-head">
              <p className="finora-allocation-title">
                {t("สัดส่วนสถานะการแข่งขันในระบบ", "Tournament Match Status Breakdown")}
              </p>
              <div className="finora-allocation-legend">
                <span className="finora-alloc-pill">
                  <span className="finora-alloc-dot is-live" aria-hidden="true" />
                  <span>{t(`กำลังแข่ง ${kpis.live} (${kpis.livePct}%)`, `Live ${kpis.live} (${kpis.livePct}%)`)}</span>
                </span>
                <span className="finora-alloc-pill">
                  <span className="finora-alloc-dot is-finished" aria-hidden="true" />
                  <span>{t(`จบแล้ว ${kpis.finished} (${kpis.finishedPct}%)`, `Completed ${kpis.finished} (${kpis.finishedPct}%)`)}</span>
                </span>
                <span className="finora-alloc-pill">
                  <span className="finora-alloc-dot is-upcoming" aria-hidden="true" />
                  <span>{t(`รอแข่ง ${kpis.upcoming} (${kpis.upcomingPct}%)`, `Upcoming ${kpis.upcoming} (${kpis.upcomingPct}%)`)}</span>
                </span>
              </div>
            </div>
            <div className="finora-allocation-track" aria-hidden="true">
              {kpis.totalMatches === 0 ? (
                <div className="finora-allocation-seg is-empty motion-progress-sweep motion-progress-sheen" style={{ width: "100%" }} />
              ) : (
                <>
                  {kpis.live > 0 ? (
                    <div
                      className="finora-allocation-seg is-live motion-progress-sweep motion-progress-sheen"
                      style={{ width: `${Math.max(4, (kpis.live / kpis.totalMatches) * 100)}%` }}
                    />
                  ) : null}
                  {kpis.finished > 0 ? (
                    <div
                      className="finora-allocation-seg is-finished motion-progress-sweep motion-progress-sheen"
                      style={{ width: `${Math.max(4, (kpis.finished / kpis.totalMatches) * 100)}%` }}
                    />
                  ) : null}
                  {kpis.upcoming > 0 ? (
                    <div
                      className="finora-allocation-seg is-upcoming motion-progress-sweep motion-progress-sheen"
                      style={{ width: `${Math.max(4, (kpis.upcoming / kpis.totalMatches) * 100)}%` }}
                    />
                  ) : null}
                </>
              )}
            </div>
          </div>
        </section>

        {/* Active Tournaments Section — 1:1 original classes */}
        {tournaments.length > 0 && activeTab !== "sponsors" && activeTab !== "donors" && activeTab !== "announcements" ? (
          <section className="zenyvo-home-section" aria-labelledby="featured-tournaments-heading">
            <div className="zenyvo-section-header">
              <div className="zenyvo-section-title-wrap">
                <h2 id="featured-tournaments-heading">
                  <ArenaIconTrophy size={18} />
                  <span>{t("ทัวร์นาเมนต์ที่กำลังดำเนินการ", "Active Tournaments")}</span>
                </h2>
                <p>{t("เลือกชมการแข่งขันสดและผลคะแนนโหมดแสดงผล", "Select a tournament to watch live scoring and schedules.")}</p>
              </div>
              <a className="zenyvo-section-link tactile-btn" href="/public/tournaments">
                <span>
                  {t("ดูทั้งหมด", "View All")} ({tournaments.length})
                </span>
                <span aria-hidden="true">→</span>
              </a>
            </div>

            <div className="match-grid mender-tourney-grid">
              {tournaments.slice(0, 2).map((item) => {
                const matchCount = item.matchCount ?? 0;
                const liveCount = item.liveMatchCount ?? 0;
                const finishedCount = item.finishedMatchCount ?? 0;
                const statusTag = liveCount > 0 ? "LIVE" : item.status;
                const statusLabel =
                  statusTag === "LIVE"
                    ? t("กำลังแข่ง", "LIVE")
                    : statusTag === "COMPLETED" || statusTag === "FINISHED"
                      ? t("เสร็จสิ้น", "COMPLETED")
                      : statusTag === "DRAFT"
                        ? t("ฉบับร่าง", "DRAFT")
                        : t("เปิดใช้งาน", statusTag);
                const pct = matchCount > 0 ? Math.round((finishedCount / matchCount) * 100) : 0;
                const scheduleHref = `/public/tournaments/${encodeURIComponent(item.tournamentId)}/schedule`;
                const standingsHref = `/public/tournaments/${encodeURIComponent(item.tournamentId)}/standings`;

                return (
                  <article
                    key={item.tournamentId}
                    data-lift=""
                    className="match-card zenyvo-tournament-card mender-tourney-card motion-glass-interactive motion-stagger-enter"
                    data-status={statusTag}
                  >
                    <div className="mender-tourney-head">
                      <div className="mender-tourney-identity">
                        <span className="mender-tourney-emblem" aria-hidden="true">
                          <ArenaIconTrophy size={18} />
                        </span>
                        <div className="mender-tourney-titles">
                          <h2>{item.name}</h2>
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

                    {isStaff ? (
                      <div className="zenyvo-card-staff-strip" aria-label={t("เครื่องมือเจ้าหน้าที่สำหรับทัวร์นาเมนต์นี้", "Staff Quick Controls")}>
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
          </section>
        ) : null}

        {/* Dynamic Tab Section */}
        {activeTab === "announcements" ? (
          <section id="announcements-heading" className="zenyvo-home-section panel public-portal">
            <div className="zenyvo-section-header">
              <div className="zenyvo-section-title-wrap">
                <h2>
                  <ArenaIconSpark size={18} />
                  <span>{t("ประกาศสนามและระเบียบการแข่งขัน", "Court Announcements & Bulletins")}</span>
                </h2>
                <p>
                  {t(
                    "ข่าวสารสนามแข่งขัน FIBA Arena 2026 ตารางถ่ายทอดสด และมาตรฐานกติกาล่าสุด",
                    "Live court notices, FIBA Arena 2026 updates, and 16:9 display instructions."
                  )}
                </p>
              </div>
              <a className="zenyvo-section-link tactile-btn" href="/public/tournaments">
                <span>{t("เปิดโปรแกรมทั้งหมด", "All Schedules")}</span>
                <span aria-hidden="true">→</span>
              </a>
            </div>
            <div className="zenyvo-announcements-grid">
              {announcements.map((item) => (
                <article key={item.id} className="zenyvo-announcement-card motion-glass-interactive motion-stagger-enter">
                  <div className="zenyvo-announcement-header">
                    <span className={`zenyvo-announcement-badge badge-${item.badgeTone}`}>
                      {t(item.badgeTh, item.badgeEn)}
                    </span>
                    <time className="zenyvo-announcement-time">{t(item.timeTh, item.timeEn)}</time>
                  </div>
                  <h3 className="zenyvo-announcement-title">{t(item.titleTh, item.titleEn)}</h3>
                  <p className="zenyvo-announcement-desc">{t(item.descTh, item.descEn)}</p>
                  <div className="zenyvo-announcement-footer">
                    <span className="cc-pill cc-pill--info">
                      <ArenaIconClock size={12} />
                      <span>{t(item.courtTagTh, item.courtTagEn)}</span>
                    </span>
                    <a className="zenyvo-announcement-read-more" href={item.ctaHref}>
                      {t(item.ctaLabelTh, item.ctaLabelEn)} ›
                    </a>
                  </div>
                </article>
              ))}
            </div>
          </section>
        ) : activeTab === "sponsors" ? (
          <section id="sponsors-heading" className="zenyvo-home-section panel public-portal">
            <div className="zenyvo-section-header">
              <div className="zenyvo-section-title-wrap">
                <h2>
                  <ArenaIconBuilding size={18} />
                  <span>{t("ผู้สนับสนุน & ร้านค้าพันธมิตร", "Sponsors & Partner Shops")}</span>
                </h2>
                <p>
                  {t(
                    "ร้านค้า ธุรกิจในพื้นที่ และพันธมิตรที่ร่วมผลักดันการแข่งขันบาสเกตบอล 2026",
                    "Local shops, arena partners, and sponsors supporting the 2026 basketball season."
                  )}
                </p>
              </div>
              <span className="cc-pill cc-pill--good">
                <ArenaIconGlobe size={13} />
                <span>{t("ผู้สนับสนุนประจำปี 2026", "2026 Partners")}</span>
              </span>
            </div>

            {sponsors.length === 0 ? (
              <div className="finora-kpi-card" role="status" style={{ textAlign: "center", padding: "24px 16px" }}>
                <p className="finora-kpi-sub" style={{ marginBottom: 12 }}>
                  {t(
                    "เปิดรับผู้สนับสนุนและร้านค้าพันธมิตรประจำทัวร์นาเมนต์ FIBA Arena 2026",
                    "Sponsor showcase slots are open for FIBA Arena 2026 partner shops."
                  )}
                </p>
                <a className="finora-header-cta is-secondary tactile-btn" href="/public/tournaments">
                  {t("ดูโปรแกรมการแข่งขัน", "Browse Tournaments")}
                </a>
              </div>
            ) : (
              <div className="zenyvo-sponsors-grid">
                {sponsors.map((s) => (
                  <article key={s.id} className="zenyvo-sponsor-card motion-glass-interactive motion-stagger-enter">
                    <div className="zenyvo-sponsor-card-top">
                      <div className="zenyvo-sponsor-emblem-badge" aria-hidden="true">
                        <ArenaIconTrophy size={18} />
                        <span className="zenyvo-sponsor-emblem-code">{s.code}</span>
                      </div>
                      <div className="zenyvo-sponsor-head-info">
                        <span className="zenyvo-sponsor-tier-ribbon">{s.tier}</span>
                        <h3 className="zenyvo-sponsor-title-name">{t(s.fullNameTh, s.fullNameEn)}</h3>
                        <div className="zenyvo-sponsor-category-sub">{t(s.categoryTh, s.categoryEn)}</div>
                      </div>
                    </div>
                    <p className="zenyvo-sponsor-desc">{t(s.descTh, s.descEn)}</p>
                    <div className="zenyvo-sponsor-card-footer">
                      {s.perkTh || s.perkEn ? (
                        <span className="zenyvo-sponsor-benefit-tag">{t(s.perkTh ?? "", s.perkEn ?? "")}</span>
                      ) : (
                        <span className="zenyvo-sponsor-benefit-tag">{t("พันธมิตรอย่างเป็นทางการ", "Official Partner")}</span>
                      )}
                      <a className="zenyvo-announcement-read-more" href={s.href || "/public/tournaments"}>
                        {t("ดูรายละเอียด ›", "Details ›")}
                      </a>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>
        ) : activeTab === "donors" ? (
          <section id="donors-heading" className="zenyvo-home-section panel public-portal">
            <div className="zenyvo-section-header">
              <div className="zenyvo-section-title-wrap">
                <h2>
                  <ArenaIconBasketball size={18} />
                  <span>{t("ทำเนียบผู้บริจาคและกองทุนเยาวชน", "Donors Hall of Fame")}</span>
                </h2>
                <p>
                  {t(
                    "ร่วมส่งต่อแรงบันดาลใจและสมทบทุนพัฒนาสนาม อุปกรณ์กีฬา และนักกีฬาเยาวชน",
                    "Supporting court equipment, medical kits, and youth basketball athlete scholarships."
                  )}
                </p>
              </div>
              <span className="cc-pill cc-pill--good">
                {donations.length} {t("รายชื่อผู้สนับสนุน", "Supporters")}
              </span>
            </div>

            <div className="zenyvo-donors-campaign-banner" style={{ marginBottom: 18 }}>
              <div className="zenyvo-donors-campaign-info">
                <span className="zenyvo-donors-campaign-badge">
                  <ArenaIconSpark size={14} />
                  <span>{t("กองทุนพัฒนาสนามและนักกีฬาเยาวชน 2026", "2026 Youth & Arena Development Fund")}</span>
                </span>
                <h3 className="zenyvo-donors-campaign-title">
                  {t("ทุกการสนับสนุนของท่าน คือพลังสร้างนักกีฬาบาสเกตบอลรุ่นใหม่", "Every Contribution Inspires the Next Generation of Athletes")}
                </h3>
              </div>
              <div className="zenyvo-donors-goal-box">
                <div className="zenyvo-donors-goal-top">
                  <span className="zenyvo-donors-goal-raised">฿{totalDonated.toLocaleString()}</span>
                  <span className="zenyvo-donors-goal-target">
                    {t(`เป้าหมาย ฿${donorGoal.toLocaleString()} (${donorProgressPct}%)`, `Goal ฿${donorGoal.toLocaleString()} (${donorProgressPct}%)`)}
                  </span>
                </div>
                <div className="zenyvo-donors-progress-track" aria-hidden="true">
                  <div className="finora-fund-progress-wrap" style={{ width: `${Math.max(4, donorProgressPct)}%` }}>
                    <div className="zenyvo-donors-progress-fill motion-progress-sweep motion-progress-sheen" />
                  </div>
                </div>
              </div>
            </div>

            {donations.length === 0 ? (
              <div className="finora-kpi-card" role="status" style={{ textAlign: "center", padding: "20px 16px", marginBottom: 18 }}>
                <p className="finora-kpi-sub" style={{ margin: 0 }}>
                  {t("ยังไม่มีรายชื่อผู้ร่วมบริจาคในรอบนี้ — ร่วมเป็นรายแรกด้านล่าง", "No donors listed yet — submit the first pledge below.")}
                </p>
              </div>
            ) : (
              <div className="zenyvo-donors-grid" style={{ marginBottom: 20 }}>
                {donations.map((d) => (
                  <article key={d.id} className="zenyvo-donor-card motion-glass-interactive motion-stagger-enter">
                    <div className="zenyvo-donor-top">
                      <div className="zenyvo-donor-avatar" aria-hidden="true">
                        {teamInitials(d.donorNameEn || d.donorNameTh, "DN")}
                      </div>
                      <div className="zenyvo-donor-identity">
                        <span className="zenyvo-donor-tier-badge">
                          {t(d.tierLabelTh || "ผู้ร่วมสนับสนุนกองทุน", d.tierLabelEn || "Youth Fund Patron")}
                        </span>
                        <h3 className="zenyvo-donor-name">{t(d.donorNameTh, d.donorNameEn || d.donorNameTh)}</h3>
                      </div>
                      <span className="zenyvo-donor-amount-pill">฿{d.amount.toLocaleString()}</span>
                    </div>
                    {d.messageTh ? <p className="zenyvo-donor-quote">“{d.messageTh}”</p> : null}
                    <div className="zenyvo-donor-footer">
                      <span>{t(d.purposeTh, d.purposeEn || d.purposeTh)}</span>
                      <span className="cc-pill cc-pill--good">{d.status}</span>
                    </div>
                  </article>
                ))}
              </div>
            )}

            <form onSubmit={onSubmitDonation} className="form-grid" style={{ maxWidth: 520 }}>
              <strong>{t("ร่วมสนับสนุนกองทุนนักกีฬา", "Submit a Donation Pledge")}</strong>
              <input
                placeholder={t("ชื่อผู้บริจาค / ชมรม / ร้านค้า", "Donor or club name")}
                value={donorNameTh}
                onChange={(e) => setDonorNameTh(e.target.value)}
                required
              />
              <input
                type="number"
                min={1}
                placeholder={t("จำนวนเงิน (บาท)", "Amount (THB)")}
                value={donationAmount}
                onChange={(e) => setDonationAmount(e.target.value)}
                required
              />
              <input
                placeholder={t("วัตถุประสงค์ (เช่น สมทบทุนน้ำดื่ม / ถ้วยรางวัล)", "Purpose")}
                value={donationPurposeTh}
                onChange={(e) => setDonationPurposeTh(e.target.value)}
                required
              />
              <button type="submit" className="finora-header-cta is-primary tactile-btn" disabled={submittingDonation}>
                {submittingDonation ? t("กำลังบันทึก...", "Submitting...") : t("ส่งข้อมูลร่วมบริจาค", "Submit Pledge")}
              </button>
              {donationNotice ? <p className="finora-kpi-sub">{donationNotice}</p> : null}
            </form>
          </section>
        ) : activeTab === "standings" ? (
          <section className="panel public-portal">
            <div className="zenyvo-section-header">
              <div className="zenyvo-section-title-wrap">
                <h2>
                  <ArenaIconChart size={18} />
                  <span>{t("ตารางคะแนนทัวร์นาเมนต์", "Tournament Standings")}</span>
                </h2>
              </div>
              <a className="zenyvo-section-link tactile-btn" href="/public/standings">
                <span>{t("เปิดตารางคะแนนรวม", "All Standings")}</span>
                <span aria-hidden="true">→</span>
              </a>
            </div>
            {tournaments.length === 0 ? (
              <p className="finora-kpi-sub">{t("เลือกดูตารางคะแนนจากหน้าตารางคะแนนรวม", "Open the full standings directory.")}</p>
            ) : (
              <div className="finora-kpi-grid">
                {tournaments.map((item) => (
                  <article key={item.tournamentId} className="finora-kpi-card">
                    <div className="finora-kpi-card-top">
                      <strong>{item.name}</strong>
                      <span className="finora-live-badge">{item.status}</span>
                    </div>
                    <div className="button-row" style={{ marginTop: 10 }}>
                      <a
                        className="finora-header-cta is-primary tactile-btn"
                        href={`/public/tournaments/${encodeURIComponent(item.tournamentId)}/standings`}
                      >
                        {t("เปิดตารางคะแนน", "View Standings")}
                      </a>
                      <a
                        className="finora-header-cta is-secondary tactile-btn"
                        href={`/public/tournaments/${encodeURIComponent(item.tournamentId)}/schedule`}
                      >
                        {t("โปรแกรม", "Schedule")}
                      </a>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>
        ) : (
          <section className="panel public-portal">
            <div className="zenyvo-section-header">
              <div className="zenyvo-section-title-wrap">
                <h2>
                  {activeTab === "finished" ? (
                    <ArenaIconCheck size={18} />
                  ) : activeTab === "schedule" ? (
                    <ArenaIconCalendar size={18} />
                  ) : (
                    <ArenaIconLive size={18} />
                  )}
                  <span>
                    {activeTab === "finished"
                      ? t("ผลการแข่งขันที่จบแล้ว", "Finished Matches")
                      : activeTab === "schedule"
                        ? t("โปรแกรมการแข่งขันที่กำลังจะมาถึง", "Upcoming & Live Schedule")
                        : t("โปรแกรมและผลการแข่งขันล่าสุด", "Matches & Tournaments")}
                  </span>
                </h2>
              </div>
              <a className="zenyvo-section-link tactile-btn" href="/public/tournaments">
                <span>{t("ดูโปรแกรมทั้งหมด", "All Tournaments")}</span>
                <span aria-hidden="true">→</span>
              </a>
            </div>
            {loading ? (
              <p className="finora-kpi-sub">{t("กำลังโหลดข้อมูลการแข่งขัน...", "Loading live tournament data...")}</p>
            ) : filteredMatches.length === 0 ? (
              <p className="finora-kpi-sub">{t("ยังไม่มีแมตช์ในหมวดนี้", "No matches in this filter yet.")}</p>
            ) : (
              <div className="finora-kpi-grid">
                {filteredMatches.slice(0, 12).map((m) => {
                  const homeName = m.homeTeamName || "Home";
                  const awayName = m.awayTeamName || "Away";
                  const showScore = isLive(m.status) || isFinished(m.status);
                  return (
                    <article key={m.matchId} data-lift="" className="cc-match-card">
                      <div className="cc-match-card__meta">
                        <span className="finora-kpi-sub">{m.tournamentName || "Tournament"}</span>
                        <span className="finora-live-badge">{m.status}</span>
                      </div>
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
                      <div className="cc-match-card__foot">
                        <a className="finora-header-cta is-secondary tactile-btn" href={`/public/scoreboard/${m.matchId}`}>
                          {t("จอคะแนน", "Scoreboard")}
                        </a>
                        <a className="finora-header-cta is-secondary tactile-btn" href={`/public/display/${m.matchId}`}>
                          16:9
                        </a>
                        {isFinished(m.status) ? (
                          <a className="finora-header-cta is-primary tactile-btn" href={`/public/match-summary/${m.matchId}`}>
                            {t("สรุปผล", "Summary")}
                          </a>
                        ) : null}
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </section>
        )}

        {activeTab === "today" ? <ArenaHomeLowerSections lang={lang} /> : null}
      </div>
    </div>
  );
}
