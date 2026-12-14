import React, { createContext, useCallback, useContext, useEffect, useId, useMemo, useState } from "react";
import { useCurrentUser } from "../auth/AuthProvider";
import { toggleCcThemeWithWipe } from "../lib/codeandchillMotion";
import { AdminCommandPalette } from "./AdminCommandPalette";
import {
  ArenaIconBasketball,
  ArenaIconChart,
  ArenaIconHome,
  ArenaIconLogin,
  ArenaIconLogout,
  ArenaIconMoon,
  ArenaIconSun,
  ArenaIconTrophy
} from "./ArenaIcons";
import "../styles/arenascore-original.css";
import "../styles/arenascore-codeandchill.css";

export type ArenaLang = "th" | "en";
export type ArenaTheme = "dark" | "light";

type ArenaUiContextValue = {
  lang: ArenaLang;
  setLang: (lang: ArenaLang) => void;
  theme: ArenaTheme;
  toggleTheme: () => void;
};

const ArenaUiContext = createContext<ArenaUiContextValue>({
  lang: "th",
  setLang: () => undefined,
  theme: "dark",
  toggleTheme: () => undefined
});

export function useArenaUi() {
  return useContext(ArenaUiContext);
}

function readStoredLang(): ArenaLang {
  try {
    return window.localStorage.getItem("arenascore_lang") === "en" ? "en" : "th";
  } catch {
    return "th";
  }
}

function readStoredTheme(): ArenaTheme {
  try {
    return window.localStorage.getItem("arenascore_theme") === "light" ? "light" : "dark";
  } catch {
    return "dark";
  }
}

function readStoredRail(): boolean {
  try {
    const raw = window.localStorage.getItem("arenascore_rail_collapsed");
    if (raw === "false") return false;
    if (raw === "true") return true;
    return true;
  } catch {
    return true;
  }
}

function applyDocumentTheme(theme: ArenaTheme) {
  if (typeof document === "undefined" || !document.documentElement) return;
  const el = document.documentElement;
  el.dataset.theme = theme;
  el.classList.toggle("dark", theme === "dark");
  el.classList.toggle("light", theme === "light");
}

type NavIconName =
  | "home"
  | "trophy"
  | "standings"
  | "shield"
  | "operator"
  | "login"
  | "logout"
  | "profile"
  | "finance";

function ArenaNavIcon({ name, size = 20 }: { name: NavIconName; size?: number }) {
  if (name === "home") return <ArenaIconHome className="af-icon" size={size} />;
  if (name === "trophy") return <ArenaIconTrophy className="af-icon" size={size} />;
  if (name === "standings") return <ArenaIconChart className="af-icon" size={size} />;
  if (name === "login") return <ArenaIconLogin className="af-icon" size={size} />;
  if (name === "logout") return <ArenaIconLogout className="af-icon" size={size} />;
  return (
    <svg
      className="af-icon"
      aria-hidden="true"
      focusable="false"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {name === "shield" ? (
        <>
          <path d="M12 3 5 6v5.5c0 4.3 2.8 7.6 7 9.5 4.2-1.9 7-5.2 7-9.5V6l-7-3Z" />
          <path d="m9 12 2.2 2.2L15.5 10" />
        </>
      ) : name === "operator" ? (
        <path d="M13 3 5 13.5h6L10 21l9-11h-6.5L13 3Z" />
      ) : name === "profile" ? (
        <>
          <circle cx="12" cy="8" r="3.5" />
          <path d="M5 19.5c1-3.5 3.6-5.5 7-5.5s6 2 7 5.5" />
        </>
      ) : name === "finance" ? (
        <>
          <rect x="3" y="6" width="18" height="12" rx="2.5" />
          <circle cx="12" cy="12" r="2.5" />
        </>
      ) : name === "logout" ? (
        <>
          <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
          <path d="m16 17 5-5-5-5" />
          <path d="M21 12H9" />
        </>
      ) : (
        <>
          <path d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4" />
          <path d="m10 17 5-5-5-5" />
          <path d="M15 12H3" />
        </>
      )}
    </svg>
  );
}

function ArenaUiIcon({
  name,
  size = 18
}: {
  name: "menu" | "search" | "close" | "collapse" | "more";
  size?: number;
}) {
  return (
    <svg
      className="af-icon"
      aria-hidden="true"
      focusable="false"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {name === "menu" ? (
        <>
          <path d="M4 7h16" />
          <path d="M4 12h16" />
          <path d="M4 17h16" />
        </>
      ) : name === "search" ? (
        <>
          <circle cx="11" cy="11" r="6.5" />
          <path d="m20 20-4.2-4.2" />
        </>
      ) : name === "close" ? (
        <>
          <path d="M6 6 18 18" />
          <path d="M18 6 6 18" />
        </>
      ) : name === "collapse" ? (
        <>
          <path d="m13 6-6 6 6 6" />
          <path d="M19 6v12" />
        </>
      ) : (
        <>
          <circle cx="5.5" cy="12" r="1" />
          <circle cx="12" cy="12" r="1" />
          <circle cx="18.5" cy="12" r="1" />
        </>
      )}
    </svg>
  );
}

function getOptionalAuth() {
  try {
    return useCurrentUser();
  } catch {
    return {
      currentUser: null,
      logout: async () => undefined
    };
  }
}

export function ArenaScoreShell({
  pathname,
  title,
  contentMode = "wide",
  adminMode = false,
  onNavigate,
  children
}: {
  pathname: string;
  title?: string;
  contentMode?: "wide" | "normal";
  adminMode?: boolean;
  onNavigate?: (href: string) => void;
  children: React.ReactNode;
}) {
  const { currentUser, logout } = getOptionalAuth();
  const [lang, setLangState] = useState<ArenaLang>(readStoredLang);
  const [theme, setThemeState] = useState<ArenaTheme>(readStoredTheme);
  const [rail, setRailState] = useState<boolean>(readStoredRail);
  const [drawerOpen, setDrawerOpen] = useState(false);

  const toggleRail = useCallback(() => {
    setRailState((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem("arenascore_rail_collapsed", String(next));
      } catch {
        // ignore
      }
      return next;
    });
  }, []);

  useEffect(() => {
    if (typeof window === "undefined") {
      return;
    }
    const onRailKeyDown = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "b") {
        event.preventDefault();
        toggleRail();
      }
    };
    window.addEventListener("keydown", onRailKeyDown);
    return () => window.removeEventListener("keydown", onRailKeyDown);
  }, [toggleRail]);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [paletteOpen, setPaletteOpen] = useState(false);
  const headingId = useId();

  const t = (th: string, en: string) => (lang === "th" ? th : en);

  const setLang = (next: ArenaLang) => {
    setLangState(next);
    try {
      window.localStorage.setItem("arenascore_lang", next);
    } catch {
      // ignore
    }
  };

  const setTheme = (next: ArenaTheme, event?: { clientX: number; clientY: number }) => {
    setThemeState(next);
    toggleCcThemeWithWipe(next, event);
    applyDocumentTheme(next);
    try {
      window.localStorage.setItem("arenascore_theme", next);
    } catch {
      // ignore
    }
  };

  const toggleTheme = () => setTheme(theme === "dark" ? "light" : "dark");

  const handleNavigate = useCallback(
    (href: string) => {
      setDrawerOpen(false);
      setSearchOpen(false);
      if (onNavigate) {
        onNavigate(href);
        return;
      }
      if (typeof window !== "undefined") {
        window.location.assign(href);
      }
    },
    [onNavigate]
  );

  const handleLinkClick = useCallback(
    (event: React.MouseEvent<HTMLAnchorElement>, href: string) => {
      if (!onNavigate || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) {
        return;
      }
      event.preventDefault();
      handleNavigate(href);
    },
    [handleNavigate, onNavigate]
  );

  useEffect(() => {
    applyDocumentTheme(theme);
  }, [theme]);

  async function onLogout() {
    setDrawerOpen(false);
    await logout();
    window.location.assign("/login");
  }

  function onSearchSubmit(event: React.FormEvent) {
    event.preventDefault();
    const q = searchQuery.trim();
    setSearchOpen(false);
    handleNavigate(q ? `/public/tournaments?q=${encodeURIComponent(q)}` : "/public/tournaments");
  }

  const roles = [currentUser?.role, ...(currentUser?.roles ?? [])].filter(Boolean);
  const isAdmin = roles.some((role) => role === "ADMIN" || role === "SUPER_ADMIN");
  const isAdminSurface = Boolean(adminMode) || pathname.startsWith("/admin");
  const showAdminTools = isAdminSurface || isAdmin;
  const isOperator =
    isAdmin ||
    roles.some((role) => role === "SCORER" || role === "REFEREE") ||
    Boolean(currentUser?.assignedMatchIds?.length);

  useEffect(() => {
    if (!showAdminTools || typeof window === "undefined") {
      return;
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setPaletteOpen((open) => !open);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [showAdminTools]);

  const adminSubNavItems = useMemo(
    () => [
      { key: "overview", href: "/admin", label: t("ภาพรวม", "Overview") },
      { key: "tournaments", href: "/admin/tournaments", label: t("ทัวร์นาเมนต์", "Tournaments") },
      { key: "courts", href: "/admin/courts", label: t("สนามแข่ง", "Courts") },
      { key: "rule-profiles", href: "/admin/rule-profiles", label: t("โปรไฟล์กติกา", "Rule Profiles") },
      { key: "audit-logs", href: "/admin/audit-logs", label: t("บันทึกตรวจสอบ", "Audit Logs") }
    ],
    [lang]
  );

  const topNavItems = useMemo(() => {
    const items: Array<{ key: string; label: string; href: string }> = [
      { key: "home", label: t("หน้าแรก", "Home"), href: "/" },
      { key: "tournaments", label: t("ทัวร์นาเมนต์", "Tournaments"), href: "/public/tournaments" },
      { key: "standings", label: t("ตารางคะแนน", "Standings"), href: "/public/standings" }
    ];
    if (isAdmin) {
      items.push({ key: "admin", label: t("แอดมิน", "Admin"), href: "/admin" });
    } else if (isOperator) {
      items.push({ key: "operator", label: t("สนามแข่ง", "Operator"), href: "/operator/matches" });
    }
    return items;
  }, [lang, isAdmin, isOperator]);

  const activeTopIndex = useMemo(() => {
    if (pathname === "/" || pathname === "" || pathname === "/sponsors" || pathname === "/donations") return 0;
    if (pathname.startsWith("/public/tournaments")) return 1;
    if (pathname.startsWith("/public/standings") || pathname.endsWith("/standings")) return 2;
    if (
      (isAdmin && (pathname.startsWith("/admin") || pathname.startsWith("/operator"))) ||
      (!isAdmin && isOperator && pathname.startsWith("/operator"))
    ) {
      return 3;
    }
    return -1;
  }, [pathname, isAdmin, isOperator]);

  const sideItems = useMemo(() => {
    const items: Array<{ key: string; label: string; href: string; icon: NavIconName; active: boolean }> = [
      {
        key: "home",
        label: t("หน้าแรก", "Home"),
        href: "/",
        icon: "home",
        active: pathname === "/" || pathname === "/sponsors" || pathname === "/donations"
      },
      {
        key: "tournaments",
        label: t("ทัวร์นาเมนต์", "Tournaments"),
        href: "/public/tournaments",
        icon: "trophy",
        active: pathname.startsWith("/public/tournaments")
      },
      {
        key: "standings",
        label: t("ตารางคะแนน", "Standings"),
        href: "/public/standings",
        icon: "standings",
        active: pathname.startsWith("/public/standings") || pathname.endsWith("/standings")
      }
    ];
    if (currentUser) {
      items.push({
        key: "profile",
        label: t("โปรไฟล์", "Profile"),
        href: "/profile",
        icon: "profile",
        active: pathname.startsWith("/profile")
      });
    }
    if (isAdmin || isAdminSurface) {
      items.push(
        {
          key: "finance",
          label: t("การเงิน", "Finance"),
          href: "/finance",
          icon: "finance",
          active: pathname.startsWith("/finance")
        },
        {
          key: "admin",
          label: t("ศูนย์แอดมิน", "Admin"),
          href: "/admin",
          icon: "shield",
          active: pathname === "/admin"
        },
        {
          key: "admin-tournaments",
          label: t("จัดการทัวร์นาเมนต์", "Admin Tournaments"),
          href: "/admin/tournaments",
          icon: "trophy",
          active: pathname.startsWith("/admin/tournaments")
        },
        {
          key: "admin-courts",
          label: t("สนามแข่งขัน", "Courts"),
          href: "/admin/courts",
          icon: "operator",
          active: pathname.startsWith("/admin/courts")
        },
        {
          key: "admin-rule-profiles",
          label: t("โปรไฟล์กติกา", "Rule Profiles"),
          href: "/admin/rule-profiles",
          icon: "shield",
          active: pathname.startsWith("/admin/rule-profiles")
        },
        {
          key: "admin-audit-logs",
          label: t("บันทึกตรวจสอบ", "Audit Logs"),
          href: "/admin/audit-logs",
          icon: "standings",
          active: pathname.startsWith("/admin/audit-logs")
        },
        {
          key: "admin-display-screens",
          label: t("จอแสดงผล", "Display Screens"),
          href: "/admin/display-screens",
          icon: "operator",
          active: pathname.startsWith("/admin/display-screens")
        }
      );
    }
    if (isOperator) {
      items.push({
        key: "operator",
        label: t("เจ้าหน้าที่สนาม", "Operator"),
        href: "/operator/matches",
        icon: "operator",
        active: pathname.startsWith("/operator")
      });
    }
    return items;
  }, [pathname, lang, currentUser, isAdmin, isAdminSurface, isOperator]);

  const resolvedTitle =
    title ??
    (pathname === "/" || pathname === "/sponsors" || pathname === "/donations"
      ? t("หน้าแรก", "Home")
      : pathname.startsWith("/public/standings") || pathname.endsWith("/standings")
        ? t("ตารางคะแนนทัวร์นาเมนต์", "Tournament Standings")
        : pathname.startsWith("/public/tournaments") && pathname.endsWith("/schedule")
          ? t("ตารางโปรแกรมการแข่งขัน", "Tournament Schedule")
          : pathname.startsWith("/public/tournaments")
            ? t("ทัวร์นาเมนต์ที่มี", "Available Tournaments")
            : pathname.startsWith("/profile")
              ? t("โปรไฟล์และสถิติส่วนตัว", "My Profile & Stats")
              : pathname.startsWith("/finance")
                ? t("การเงินและบัญชีทัวร์นาเมนต์", "Finance & Ledger")
                : pathname === "/admin"
                  ? t("ศูนย์จัดการระบบ", "Admin Overview")
                  : pathname.startsWith("/admin/tournaments")
                    ? t("จัดการทัวร์นาเมนต์", "Admin Tournaments")
                    : pathname.startsWith("/admin/courts")
                      ? t("จัดการสนามแข่งขัน", "Court Operations")
                      : pathname.startsWith("/admin/rule-profiles")
                        ? t("โปรไฟล์กติกาการแข่งขัน", "Rule Profiles")
                        : pathname.startsWith("/admin/audit-logs")
                          ? t("บันทึกตรวจสอบระบบ", "Global Audit Logs")
                          : "");

  return (
    <ArenaUiContext.Provider value={{ lang, setLang, theme, toggleTheme }}>
      <div className="af-root app-shell zenyvo-theme" data-rail={rail ? "true" : "false"}>
        <div className="finora-ambient-backdrop no-print" aria-hidden="true" />
        <a className="af-skip" href="#af-main">
          {t("ข้ามไปยังเนื้อหา", "Skip to content")}
        </a>

        <aside className={`af-sidebar${drawerOpen ? " is-open" : ""}`} aria-label={t("เมนูหลัก", "Main menu")}>
          <div className="af-sidebar-top">
            <a className="af-brand" href="/" onClick={(event) => handleLinkClick(event, "/")}>
              <span className="af-brand-mark" aria-hidden="true">
                <ArenaIconBasketball size={18} />
              </span>
              <span className="af-brand-name">
                Basketball <b>Scoreboard</b>
              </span>
            </a>
            <button
              type="button"
              className="af-icon-btn af-rail-toggle"
              aria-pressed={!rail}
              aria-expanded={!rail}
              aria-label={rail ? t("ขยายเมนูด้านข้าง (⌘B)", "Expand sidebar (⌘B)") : t("ย่อเมนูด้านข้าง (⌘B)", "Collapse sidebar (⌘B)")}
              data-tip={rail ? t("ขยายเมนู (⌘B)", "Expand (⌘B)") : t("ย่อเมนู (⌘B)", "Collapse (⌘B)")}
              title={rail ? t("ขยายเมนู (⌘B)", "Expand (⌘B)") : t("ย่อเมนู (⌘B)", "Collapse (⌘B)")}
              onClick={toggleRail}
            >
              <ArenaUiIcon name="collapse" />
            </button>
            <button
              type="button"
              className="af-icon-btn af-drawer-close"
              aria-label={t("ปิดเมนู", "Close menu")}
              onClick={() => setDrawerOpen(false)}
            >
              <ArenaUiIcon name="close" />
            </button>
          </div>

          <div className="af-divider" aria-hidden="true" />

          <nav className="af-sidebar-nav" aria-label="Sidebar navigation">
            <section className="af-group">
              <div className="af-group-items">
                {sideItems.map((item) => (
                  <a
                    key={`side-${item.key}`}
                    className={`af-nav-item${item.active ? " is-active" : ""}`}
                    aria-current={item.active ? "page" : undefined}
                    aria-label={item.label}
                    data-tip={item.label}
                    href={item.href}
                    title={item.label}
                    onClick={(event) => handleLinkClick(event, item.href)}
                  >
                    <ArenaNavIcon name={item.icon} size={20} />
                    <span className="af-nav-label">{item.label}</span>
                  </a>
                ))}
              </div>
            </section>
          </nav>

          <div className="af-sidebar-foot">
            <div className="af-divider" aria-hidden="true" />
            <div className="mender-rail-theme" role="group" aria-label={t("สลับธีมสีหน้าจอ", "Color theme")}>
              <span className="mender-rail-theme__knob" data-theme={theme} aria-hidden="true" />
              <button
                type="button"
                className={`mender-rail-theme__btn${theme === "dark" ? " is-active" : ""}`}
                aria-pressed={theme === "dark"}
                aria-label={t("โหมดกลางคืน", "Night mode")}
                title={t("โหมดกลางคืน", "Night mode")}
                onClick={(event) => setTheme("dark", { clientX: event.clientX, clientY: event.clientY })}
              >
                <ArenaIconMoon size={17} />
              </button>
              <button
                type="button"
                className={`mender-rail-theme__btn${theme === "light" ? " is-active" : ""}`}
                aria-pressed={theme === "light"}
                aria-label={t("โหมดกลางวัน", "Daylight mode")}
                title={t("โหมดกลางวัน", "Daylight mode")}
                onClick={(event) => setTheme("light", { clientX: event.clientX, clientY: event.clientY })}
              >
                <ArenaIconSun size={17} />
              </button>
            </div>

            {currentUser ? (
              <button
                type="button"
                className="af-nav-item af-logout"
                data-tip={t("ออกจากระบบ", "Logout")}
                aria-label={t("ออกจากระบบ", "Logout")}
                onClick={onLogout}
              >
                <ArenaNavIcon name="logout" />
                <span className="af-nav-label">{t("ออกจากระบบ", "Logout")}</span>
              </button>
            ) : (
              <a
                className="af-nav-item"
                href="/login"
                data-tip={t("เข้าสู่ระบบ", "Login")}
                aria-label={t("เข้าสู่ระบบ", "Login")}
              >
                <ArenaNavIcon name="login" />
                <span className="af-nav-label">{t("เข้าสู่ระบบ", "Login")}</span>
              </a>
            )}

            <div className="af-promo">
              <span className="af-promo-badge">⚡ FIBA 2026</span>
              <strong>{t("ระบบคะแนนสดดิจิทัล", "Next-Gen Scoreboard")}</strong>
              <p>{t("ผลสดเหตุการณ์ต่อเหตุการณ์ตามมาตรฐานสากล", "Real-time match events & broadcast hub.")}</p>
              <a className="af-promo-btn" href="/public/tournaments">
                {t("ดูโปรแกรมสด", "Watch Live")}
              </a>
            </div>
          </div>
        </aside>

        <button
          type="button"
          className={`af-scrim${drawerOpen ? " is-open" : ""}`}
          aria-label={t("ปิดเมนู", "Close menu")}
          tabIndex={-1}
          onClick={() => setDrawerOpen(false)}
        />

        <div className="af-main">
          <header className="af-topbar">
            <div className="mender-top-left">
              <button
                type="button"
                className="af-icon-btn af-menu-btn"
                aria-label={t("เปิดเมนู", "Open menu")}
                aria-expanded={drawerOpen}
                onClick={() => setDrawerOpen(true)}
              >
                <ArenaUiIcon name="menu" />
              </button>

              <a className="mender-brand" href="/" onClick={(event) => handleLinkClick(event, "/")}>
                <span className="mender-brand__mark" aria-hidden="true">
                  <ArenaIconBasketball size={20} />
                </span>
                <span className="mender-brand__name">ArenaScore</span>
              </a>
              <p className="af-topbar-title">{resolvedTitle}</p>
            </div>

            <nav
              className="mender-top-nav"
              aria-label={t("เมนูหลักด้านบน", "Primary navigation")}
              style={{ "--nav-count": topNavItems.length } as React.CSSProperties}
            >
              {activeTopIndex >= 0 ? (
                <span
                  className="mender-top-nav__pill"
                  aria-hidden="true"
                  style={{ transform: `translate3d(${activeTopIndex * 100}%, 0, 0)` }}
                />
              ) : null}
              {topNavItems.map((item, idx) => {
                const isActive = idx === activeTopIndex;
                return (
                  <a
                    key={item.key}
                    href={item.href}
                    className={`mender-top-nav__link${isActive ? " is-active" : ""}`}
                    aria-current={isActive ? "page" : undefined}
                    onClick={(event) => handleLinkClick(event, item.href)}
                  >
                    {item.label}
                  </a>
                );
              })}
            </nav>

            <div className="mender-top-actions">
              <div className="af-search-wrap" data-open={searchOpen}>
                <form className="af-search" role="search" data-open={searchOpen} onSubmit={onSearchSubmit}>
                  <ArenaUiIcon name="search" />
                  <input
                    id="af-topbar-search"
                    name="q"
                    type="search"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder={t("ค้นหาทัวร์นาเมนต์...", "Search tournaments...")}
                    aria-label={t("ค้นหาทัวร์นาเมนต์", "Search tournaments")}
                  />
                </form>
                <button
                  type="button"
                  className="af-icon-btn af-search-toggle"
                  aria-label={t("ค้นหา", "Search")}
                  aria-expanded={searchOpen}
                  onClick={() => setSearchOpen((prev) => !prev)}
                >
                  <ArenaUiIcon name="search" />
                </button>
              </div>

              <button
                type="button"
                className="af-theme-toggle finora-theme-toggle-btn tactile-btn"
                aria-pressed={theme === "light"}
                aria-label={
                  theme === "dark"
                    ? t("สลับเป็นโหมดกลางวัน (Daylight)", "Switch to Daylight mode")
                    : t("สลับเป็นโหมดกลางคืน (Dusk)", "Switch to Night mode")
                }
                title={theme === "dark" ? t("สลับเป็นโหมดกลางวัน", "Daylight mode") : t("สลับเป็นโหมดกลางคืน", "Night mode")}
                onClick={(event) =>
                  setTheme(theme === "dark" ? "light" : "dark", { clientX: event.clientX, clientY: event.clientY })
                }
              >
                <span className="motion-theme-icon-wrap" aria-hidden="true">
                  <svg
                    className={`motion-theme-icon ${theme === "light" ? "is-active" : "is-inactive-sun"}`}
                    width="16"
                    height="16"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.1"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <circle cx="12" cy="12" r="4" />
                    <path d="M12 2v2" />
                    <path d="M12 20v2" />
                    <path d="m4.93 4.93 1.41 1.41" />
                    <path d="m17.66 17.66 1.41 1.41" />
                    <path d="M2 12h2" />
                    <path d="M20 12h2" />
                    <path d="m6.34 17.66-1.41 1.41" />
                    <path d="m19.07 4.93-1.41 1.41" />
                  </svg>
                  <svg
                    className={`motion-theme-icon ${theme === "dark" ? "is-active" : "is-inactive-moon"}`}
                    width="16"
                    height="16"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.1"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z" />
                  </svg>
                </span>
                <span className="af-theme-toggle__label">
                  {theme === "dark" ? t("กลางคืน", "Night") : t("กลางวัน", "Day")}
                </span>
              </button>

              {showAdminTools ? (
                <button
                  type="button"
                  className="cc-cmd-trigger"
                  aria-label={t("เปิดแถบคำสั่งแอดมิน", "Open command palette")}
                  onClick={() => setPaletteOpen(true)}
                >
                  <span>{t("คำสั่งด่วน", "Quick Jump")}</span>
                  <kbd className="cc-kbd">Ctrl+K</kbd>
                </button>
              ) : null}

              <div className="af-lang" role="group" aria-label={t("ภาษา", "Language")}>
                <button type="button" aria-pressed={lang === "th"} onClick={() => setLang("th")}>
                  TH
                </button>
                <button type="button" aria-pressed={lang === "en"} onClick={() => setLang("en")}>
                  EN
                </button>
              </div>

              {currentUser ? (
                <a className="af-account" href="/profile">
                  <span className="af-avatar" aria-hidden="true">
                    {(currentUser.displayName || currentUser.email || "U").trim().charAt(0).toUpperCase()}
                  </span>
                  <span className="af-account-text">
                    <strong>{currentUser.displayName || currentUser.email || currentUser.userId}</strong>
                    <small>{currentUser.role}</small>
                  </span>
                </a>
              ) : (
                <a className="af-login-pill" href="/login" aria-label={t("เข้าสู่ระบบ", "Login")}>
                  <ArenaNavIcon name="login" size={18} />
                  <span>{t("เข้าสู่ระบบ", "Login")}</span>
                </a>
              )}
            </div>
          </header>

          {resolvedTitle ? (
            <div className="af-pagehead">
              <h1 id={headingId}>{resolvedTitle}</h1>
            </div>
          ) : null}

          {isAdminSurface ? (
            <nav className="cc-admin-subnav" aria-label={t("เมนูจัดการระบบ", "Admin workspace sections")}>
              {adminSubNavItems.map((item) => {
                const active =
                  item.href === "/admin"
                    ? pathname === "/admin"
                    : pathname === item.href || pathname.startsWith(`${item.href}/`);
                return (
                  <a
                    key={item.key}
                    href={item.href}
                    className={`cc-admin-subnav__link${active ? " is-active" : ""}`}
                    aria-current={active ? "page" : undefined}
                    onClick={(event) => {
                      if (!onNavigate || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) {
                        return;
                      }
                      event.preventDefault();
                      handleNavigate(item.href);
                    }}
                  >
                    {item.label}
                  </a>
                );
              })}
            </nav>
          ) : null}

          <div className="af-body">
            <main
              aria-labelledby={resolvedTitle ? headingId : undefined}
              id="af-main"
              className={`af-content af-content--${contentMode} page`}
            >
              {children}
            </main>
          </div>
        </div>

        <nav className="af-bottomnav" aria-label={t("เมนูด่วน", "Quick navigation")}>
          {sideItems.slice(0, 4).map((item) => (
            <a
              key={`bottom-${item.key}`}
              className={`af-bottom-item${item.active ? " is-active" : ""}`}
              aria-current={item.active ? "page" : undefined}
              href={item.href}
              onClick={(event) => handleLinkClick(event, item.href)}
            >
              <ArenaNavIcon name={item.icon} size={22} />
              <span className="af-bottom-label">{item.label}</span>
            </a>
          ))}
          <button
            type="button"
            className="af-bottom-item"
            onClick={() => setDrawerOpen(true)}
            aria-label={t("เมนูทั้งหมด", "All menu")}
          >
            <ArenaUiIcon name="more" size={22} />
            <span className="af-bottom-label">{t("เมนู", "Menu")}</span>
          </button>
        </nav>
        {showAdminTools ? (
          <AdminCommandPalette
            open={paletteOpen}
            onClose={() => setPaletteOpen(false)}
            onNavigate={handleNavigate}
            theme={theme}
          />
        ) : null}
      </div>
    </ArenaUiContext.Provider>
  );
}
