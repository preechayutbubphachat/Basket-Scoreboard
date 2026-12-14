import React, { createContext, useContext, useEffect, useState } from "react";
import { useCurrentUser } from "../auth/AuthProvider";
import "../styles/arenascore-hub.css";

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

export function ArenaScoreShell({
  pathname,
  children
}: {
  pathname: string;
  children: React.ReactNode;
}) {
  const { currentUser, roleSummary, logout } = useCurrentUser();
  const [lang, setLangState] = useState<ArenaLang>(readStoredLang);
  const [theme, setThemeState] = useState<ArenaTheme>(readStoredTheme);

  const setLang = (next: ArenaLang) => {
    setLangState(next);
    try {
      window.localStorage.setItem("arenascore_lang", next);
    } catch {
      // ignore storage errors
    }
  };

  const toggleTheme = () => {
    setThemeState((prev) => {
      const next: ArenaTheme = prev === "dark" ? "light" : "dark";
      try {
        window.localStorage.setItem("arenascore_theme", next);
      } catch {
        // ignore storage errors
      }
      return next;
    });
  };

  useEffect(() => {
    document.documentElement.dataset.arenaTheme = theme;
  }, [theme]);

  async function onLogout(event: React.MouseEvent<HTMLButtonElement>) {
    event.preventDefault();
    await logout();
    window.location.assign("/login");
  }

  const roles = [currentUser?.role, ...(currentUser?.roles ?? [])].filter(Boolean);
  const isAdmin = roles.some((role) => role === "ADMIN" || role === "SUPER_ADMIN");
  const isOperator =
    isAdmin ||
    roles.some((role) => role === "SCORER" || role === "REFEREE") ||
    Boolean(currentUser?.assignedMatchIds?.length);

  const isHome = pathname === "/" || pathname === "/sponsors" || pathname === "/donations";
  const isTournaments = pathname.startsWith("/public/tournaments");
  const isStandings = pathname.startsWith("/public/standings") || pathname.endsWith("/standings");
  const isProfile = pathname.startsWith("/profile");
  const isFinance = pathname.startsWith("/finance");

  return (
    <ArenaUiContext.Provider value={{ lang, setLang, theme, toggleTheme }}>
      <div className={`arena-shell ${theme === "light" ? "arena-shell--light" : ""}`}>
        <header className="arena-topbar">
          <a className="arena-brand" href="/">
            <span className="arena-brand-icon" aria-hidden="true">
              🏀
            </span>
            <span>ArenaScore</span>
          </a>

          <nav aria-label="Main navigation" className="arena-pill-nav">
            <a className={isHome ? "is-active" : ""} href="/">
              {lang === "th" ? "หน้าแรก" : "Home"}
            </a>
            <a className={isTournaments ? "is-active" : ""} href="/public/tournaments">
              {lang === "th" ? "ทัวร์นาเมนต์" : "Tournaments"}
            </a>
            <a className={isStandings ? "is-active" : ""} href="/public/standings">
              {lang === "th" ? "ตารางคะแนน" : "Standings"}
            </a>
            {currentUser ? (
              <a className={isProfile ? "is-active" : ""} href="/profile">
                {lang === "th" ? "โปรไฟล์" : "Profile"}
              </a>
            ) : null}
            {isAdmin ? (
              <a className={isFinance ? "is-active" : ""} href="/finance">
                {lang === "th" ? "การเงิน" : "Finance"}
              </a>
            ) : null}
            {isOperator ? (
              <a href="/operator/matches">{lang === "th" ? "เจ้าหน้าที่สนาม" : "Operator"}</a>
            ) : null}
            {isAdmin ? <a href="/admin">{lang === "th" ? "แอดมิน" : "Admin"}</a> : null}
          </nav>

          <div className="arena-topbar-actions">
            <div className="arena-lang-toggle" role="group" aria-label="Language">
              <button
                type="button"
                className={lang === "th" ? "is-active" : ""}
                onClick={() => setLang("th")}
              >
                TH
              </button>
              <button
                type="button"
                className={lang === "en" ? "is-active" : ""}
                onClick={() => setLang("en")}
              >
                EN
              </button>
            </div>

            {currentUser ? (
              <>
                <a className="arena-ghost-btn" href="/profile" title={roleSummary}>
                  <span>{currentUser.displayName ?? currentUser.email ?? currentUser.userId}</span>
                  <span className="arena-badge">{currentUser.role}</span>
                </a>
                <button type="button" className="arena-ghost-btn" onClick={onLogout}>
                  {lang === "th" ? "ออก" : "Logout"}
                </button>
              </>
            ) : (
              <a className="arena-cta-btn" href="/login">
                <span>↪</span>
                <span>{lang === "th" ? "เข้าสู่ระบบ" : "Sign In"}</span>
              </a>
            )}
          </div>
        </header>

        <div className="arena-body">
          <aside className="arena-dock" aria-label="Quick dock">
            <a className={`arena-dock-item ${isHome ? "is-active" : ""}`} href="/" title="หน้าแรก">
              🏠
            </a>
            <a
              className={`arena-dock-item ${isTournaments ? "is-active" : ""}`}
              href="/public/tournaments"
              title="ทัวร์นาเมนต์"
            >
              🏆
            </a>
            <a
              className={`arena-dock-item ${isStandings ? "is-active" : ""}`}
              href="/public/standings"
              title="ตารางคะแนน"
            >
              📊
            </a>
            {currentUser ? (
              <a
                className={`arena-dock-item ${isProfile ? "is-active" : ""}`}
                href="/profile"
                title="โปรไฟล์ของฉัน"
              >
                👤
              </a>
            ) : null}
            {isAdmin ? (
              <a
                className={`arena-dock-item ${isFinance ? "is-active" : ""}`}
                href="/finance"
                title="การเงิน & สปอนเซอร์"
              >
                💰
              </a>
            ) : null}
            <button
              type="button"
              className="arena-dock-item"
              onClick={toggleTheme}
              title={theme === "dark" ? "สลับเป็นโหมดกลางวัน" : "สลับเป็นโหมดกลางคืน"}
            >
              {theme === "dark" ? "☀️" : "🌙"}
            </button>
            <a
              className="arena-dock-item"
              href={currentUser ? "/profile" : "/login"}
              title={currentUser ? "บัญชีของฉัน" : "เข้าสู่ระบบ"}
            >
              ↪
            </a>
          </aside>

          <main className="arena-main">{children}</main>
        </div>
      </div>
    </ArenaUiContext.Provider>
  );
}
