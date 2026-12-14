import React, { useCallback, useEffect, useState } from "react";
import { useCurrentUser } from "../auth/AuthProvider";
import {
  getStoredCcMotion,
  getStoredCcTheme,
  setCcMotionMode,
  toggleCcThemeWithWipe,
  type CcMotion,
  type CcTheme
} from "../lib/codeandchillMotion";
import { AdminCommandPalette } from "./AdminCommandPalette";
import "../styles/codeandchill-core.css";

export type AdminNavIconId =
  | "overview"
  | "tournaments"
  | "courts"
  | "rules"
  | "audit"
  | "portal";

export type AdminWorkspaceNavItem = {
  id: AdminNavIconId;
  label: string;
  shortLabel: string;
  description: string;
  href: string;
  group: "primary" | "footer";
};

export const ADMIN_WORKSPACE_NAV_ITEMS: readonly AdminWorkspaceNavItem[] = [
  {
    id: "overview",
    label: "Overview",
    shortLabel: "Home",
    description: "Admin Dashboard",
    href: "/admin",
    group: "primary"
  },
  {
    id: "tournaments",
    label: "Tournaments",
    shortLabel: "Tourney",
    description: "Schedules & Teams",
    href: "/admin/tournaments",
    group: "primary"
  },
  {
    id: "courts",
    label: "Courts",
    shortLabel: "Courts",
    description: "Court Operations",
    href: "/admin/courts",
    group: "primary"
  },
  {
    id: "rules",
    label: "Rule Profiles",
    shortLabel: "Rules",
    description: "FIBA & Clock Rules",
    href: "/admin/rule-profiles",
    group: "primary"
  },
  {
    id: "audit",
    label: "Audit Logs",
    shortLabel: "Audit",
    description: "Global Event History",
    href: "/admin/audit-logs",
    group: "primary"
  },
  {
    id: "portal",
    label: "Public Portal",
    shortLabel: "Portal",
    description: "ArenaScore Public Hub",
    href: "/",
    group: "footer"
  }
];

export function resolveAdminSectionTitle(pathname: string): string {
  if (pathname === "/admin/tournaments") return "Tournaments";
  if (pathname === "/admin/courts") return "Court Operations";
  if (pathname === "/admin/rule-profiles") return "Rule Profiles";
  if (pathname === "/admin/audit-logs") return "Audit Logs";
  if (pathname === "/admin") return "Admin Overview";
  return "Admin Workspace";
}

function isNavItemActive(pathname: string, href: string): boolean {
  if (href === "/admin") {
    return pathname === "/admin";
  }
  if (href === "/") {
    return pathname === "/";
  }
  return pathname === href || pathname.startsWith(`${href}/`);
}

function RailIcon({ name, size = 20 }: { name: AdminNavIconId; size?: number }) {
  return (
    <svg
      aria-hidden="true"
      focusable="false"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {name === "overview" ? (
        <>
          <rect x="3" y="3" width="7" height="7" rx="1.5" />
          <rect x="14" y="3" width="7" height="7" rx="1.5" />
          <rect x="3" y="14" width="7" height="7" rx="1.5" />
          <rect x="14" y="14" width="7" height="7" rx="1.5" />
        </>
      ) : name === "tournaments" ? (
        <>
          <path d="M8 4h8v5a4 4 0 0 1-8 0V4Z" />
          <path d="M16 5.5h3a1 1 0 0 1 1 1c0 2-1.4 3.5-4 3.8" />
          <path d="M8 5.5H5a1 1 0 0 0-1 1c0 2 1.4 3.5 4 3.8" />
          <path d="M12 13v4" />
          <path d="M8.5 20h7" />
        </>
      ) : name === "courts" ? (
        <>
          <rect x="3" y="5" width="18" height="14" rx="2" />
          <line x1="12" y1="5" x2="12" y2="19" />
          <circle cx="12" cy="12" r="2.5" />
        </>
      ) : name === "rules" ? (
        <>
          <line x1="4" y1="7" x2="20" y2="7" />
          <circle cx="9" cy="7" r="2" />
          <line x1="4" y1="12" x2="20" y2="12" />
          <circle cx="15" cy="12" r="2" />
          <line x1="4" y1="17" x2="20" y2="17" />
          <circle cx="11" cy="17" r="2" />
        </>
      ) : name === "audit" ? (
        <>
          <path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8Z" />
          <path d="M14 3v5h5" />
          <line x1="9" y1="13" x2="15" y2="13" />
          <line x1="9" y1="17" x2="13" y2="17" />
        </>
      ) : (
        <>
          <circle cx="12" cy="12" r="9" />
          <line x1="3" y1="12" x2="21" y2="12" />
          <path d="M12 3a14 14 0 0 1 0 18" />
          <path d="M12 3a14 14 0 0 0 0 18" />
        </>
      )}
    </svg>
  );
}

function getOptionalAuthState() {
  try {
    return useCurrentUser();
  } catch {
    return null;
  }
}

function getInitials(label: string): string {
  const parts = label.trim().split(/\s+/).filter(Boolean);
  const first = parts[0];
  const second = parts[1];
  if (!first) return "AD";
  if (!second) return first.slice(0, 2).toUpperCase();
  return `${first.charAt(0)}${second.charAt(0)}`.toUpperCase();
}

export type AdminWorkspaceShellProps = {
  pathname: string;
  title?: string;
  userLabel?: string;
  roleSummary?: string;
  onNavigate?: (href: string) => void;
  children: React.ReactNode;
};

export function AdminWorkspaceShell({
  pathname,
  title,
  userLabel,
  roleSummary,
  onNavigate,
  children
}: AdminWorkspaceShellProps) {
  const auth = getOptionalAuthState();
  const [theme, setTheme] = useState<CcTheme>(() => getStoredCcTheme());
  const [motion, setMotion] = useState<CcMotion>(() => getStoredCcMotion());
  const [paletteOpen, setPaletteOpen] = useState(false);

  const sectionTitle = title ?? resolveAdminSectionTitle(pathname);
  const resolvedUserLabel =
    userLabel ??
    auth?.currentUser?.displayName ??
    auth?.currentUser?.email ??
    auth?.currentUser?.userId ??
    "Admin";
  const resolvedRole = roleSummary ?? auth?.roleSummary ?? "ADMIN";

  const handleNavigate = useCallback(
    (href: string) => {
      if (onNavigate) {
        onNavigate(href);
        return;
      }
      if (typeof window !== "undefined") {
        window.history.pushState({}, "", href);
        window.dispatchEvent(new PopStateEvent("popstate"));
      }
    },
    [onNavigate]
  );

  useEffect(() => {
    if (typeof document !== "undefined") {
      document.documentElement.dataset.ccTheme = theme;
      document.documentElement.dataset.ccMotion = motion;
    }
  }, [theme, motion]);

  useEffect(() => {
    if (typeof window === "undefined") {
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
  }, []);

  function handleThemeToggle(event: React.MouseEvent<HTMLButtonElement>) {
    const next: CcTheme = theme === "dark" ? "light" : "dark";
    setTheme(next);
    toggleCcThemeWithWipe(next, { clientX: event.clientX, clientY: event.clientY });
  }

  function handleMotionToggle() {
    const next: CcMotion = motion === "calm" ? "full" : "calm";
    setMotion(next);
    setCcMotionMode(next);
  }

  function onLinkClick(event: React.MouseEvent<HTMLAnchorElement>, href: string) {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) {
      return;
    }
    event.preventDefault();
    handleNavigate(href);
  }

  const primaryItems = ADMIN_WORKSPACE_NAV_ITEMS.filter((item) => item.group === "primary");
  const footerItems = ADMIN_WORKSPACE_NAV_ITEMS.filter((item) => item.group === "footer");

  return (
    <div
      className="cc-admin-shell"
      data-cc-theme={theme}
      data-cc-motion={motion}
    >
      <aside className="cc-rail" aria-label="Admin workspace navigation">
        <a
          href="/admin"
          className="cc-rail-brand"
          aria-label="ArenaScore Admin Overview"
          onClick={(event) => onLinkClick(event, "/admin")}
        >
          AS
        </a>

        <nav className="cc-rail-nav" aria-label="Admin sections">
          {primaryItems.map((item) => {
            const active = isNavItemActive(pathname, item.href);
            return (
              <div key={item.id} className="cc-rail-slot">
                <a
                  href={item.href}
                  className={`cc-rail-item${active ? " is-active" : ""}`}
                  aria-label={item.label}
                  aria-current={active ? "page" : undefined}
                  onClick={(event) => onLinkClick(event, item.href)}
                >
                  <RailIcon name={item.id} />
                </a>
                <div className="cc-rail-flyout" role="region" aria-label={item.label}>
                  <div className="cc-rail-flyout-title">{item.label}</div>
                  <a
                    href={item.href}
                    className="cc-rail-flyout-link"
                    aria-current={active ? "page" : undefined}
                    onClick={(event) => onLinkClick(event, item.href)}
                  >
                    <span>{item.description}</span>
                    <span className="cc-kbd">{item.href}</span>
                  </a>
                </div>
              </div>
            );
          })}
        </nav>

        <div className="cc-rail-footer">
          {footerItems.map((item) => {
            const active = isNavItemActive(pathname, item.href);
            return (
              <div key={item.id} className="cc-rail-slot">
                <a
                  href={item.href}
                  className={`cc-rail-item${active ? " is-active" : ""}`}
                  aria-label={item.label}
                  aria-current={active ? "page" : undefined}
                  onClick={(event) => onLinkClick(event, item.href)}
                >
                  <RailIcon name={item.id} />
                </a>
                <div className="cc-rail-flyout" role="region" aria-label={item.label}>
                  <div className="cc-rail-flyout-title">{item.label}</div>
                  <a
                    href={item.href}
                    className="cc-rail-flyout-link"
                    aria-current={active ? "page" : undefined}
                    onClick={(event) => onLinkClick(event, item.href)}
                  >
                    <span>{item.description}</span>
                    <span className="cc-kbd">{item.href}</span>
                  </a>
                </div>
              </div>
            );
          })}
        </div>
      </aside>

      <div className="cc-main">
        <header className="cc-topbar">
          <div className="cc-topbar-inner">
            <div className="cc-topbar-left">
              <span className="cc-topbar-title">{sectionTitle}</span>
              <span className="cc-pill cc-pill--accent">{resolvedRole}</span>
            </div>

            <div className="cc-topbar-tools">
              <button
                type="button"
                className="cc-search-pill"
                aria-label="Open command palette"
                onClick={() => setPaletteOpen(true)}
              >
                <span className="cc-search-pill-label">Search admin routes...</span>
                <kbd className="cc-kbd">Ctrl+K</kbd>
              </button>

              <button
                type="button"
                className="cc-ibtn"
                aria-label={theme === "dark" ? "Switch to light theme" : "Switch to dark theme"}
                title={theme === "dark" ? "Switch to light theme" : "Switch to dark theme"}
                onClick={handleThemeToggle}
              >
                {theme === "dark" ? (
                  <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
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
                ) : (
                  <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z" />
                  </svg>
                )}
              </button>

              <button
                type="button"
                className="cc-ibtn"
                aria-label={motion === "calm" ? "Enable full motion" : "Enable calm motion"}
                aria-pressed={motion === "calm"}
                title={motion === "calm" ? "Calm motion active" : "Toggle calm motion"}
                onClick={handleMotionToggle}
              >
                <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M3 12h4l3-7 4 14 3-7h4" />
                </svg>
              </button>

              <div className="cc-user-pill" aria-label={`Signed in as ${resolvedUserLabel}`}>
                <span className="cc-user-avatar" aria-hidden="true">
                  {getInitials(resolvedUserLabel)}
                </span>
                <span className="cc-user-name">{resolvedUserLabel}</span>
              </div>
            </div>
          </div>
        </header>

        <div className="cc-content">{children}</div>
      </div>

      <nav className="cc-tabbar" aria-label="Mobile admin navigation">
        {primaryItems.map((item) => {
          const active = isNavItemActive(pathname, item.href);
          return (
            <a
              key={item.id}
              href={item.href}
              className={`cc-tabbar-item${active ? " is-active" : ""}`}
              aria-current={active ? "page" : undefined}
              onClick={(event) => onLinkClick(event, item.href)}
            >
              <RailIcon name={item.id} size={18} />
              <span>{item.shortLabel}</span>
            </a>
          );
        })}
      </nav>

      <AdminCommandPalette
        open={paletteOpen}
        onClose={() => setPaletteOpen(false)}
        onNavigate={handleNavigate}
        theme={theme}
        motion={motion}
      />
    </div>
  );
}
