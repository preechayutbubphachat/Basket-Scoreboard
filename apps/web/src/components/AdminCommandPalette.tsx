import React, { useEffect, useId, useMemo, useRef, useState } from "react";
import type { CcMotion, CcTheme } from "../lib/codeandchillMotion";

export type AdminCommandRouteItem = {
  id: string;
  group: "Admin" | "Public";
  label: string;
  description: string;
  href: string;
  keywords: string[];
};

export const ADMIN_COMMAND_ROUTES: readonly AdminCommandRouteItem[] = [
  {
    id: "admin-overview",
    group: "Admin",
    label: "Overview",
    description: "Admin dashboard, workspace summary, and quick operations",
    href: "/admin",
    keywords: ["admin", "overview", "dashboard", "home", "operations"]
  },
  {
    id: "admin-tournaments",
    group: "Admin",
    label: "Tournaments",
    description: "Manage tournaments, teams, schedules, and standings",
    href: "/admin/tournaments",
    keywords: ["tournaments", "schedule", "teams", "standings", "matches"]
  },
  {
    id: "admin-courts",
    group: "Admin",
    label: "Courts",
    description: "Monitor live courts, venues, and floor readiness",
    href: "/admin/courts",
    keywords: ["courts", "venues", "floor", "live", "operations"]
  },
  {
    id: "admin-rule-profiles",
    group: "Admin",
    label: "Rule Profiles",
    description: "Configure FIBA periods, shot clock, fouls, and timeout rules",
    href: "/admin/rule-profiles",
    keywords: ["rules", "profiles", "fiba", "clock", "fouls", "timeouts"]
  },
  {
    id: "admin-audit-logs",
    group: "Admin",
    label: "Audit Logs",
    description: "Inspect global event history, corrections, and operator actions",
    href: "/admin/audit-logs",
    keywords: ["audit", "logs", "history", "corrections", "events", "security"]
  },
  {
    id: "public-portal",
    group: "Public",
    label: "Public Portal",
    description: "Open ArenaScore public home and live match hub",
    href: "/",
    keywords: ["public", "portal", "home", "arenascore", "scoreboard"]
  },
  {
    id: "public-tournaments",
    group: "Public",
    label: "Public Tournaments",
    description: "Browse public tournament schedules and standings",
    href: "/public/tournaments",
    keywords: ["public", "tournaments", "schedule", "standings", "spectator"]
  }
];

export function filterAdminCommandRoutes(
  query: string,
  items: readonly AdminCommandRouteItem[] = ADMIN_COMMAND_ROUTES
): AdminCommandRouteItem[] {
  const normalized = query.trim().toLowerCase();
  if (!normalized) {
    return [...items];
  }
  const tokens = normalized.split(/\s+/).filter(Boolean);
  return items.filter((item) => {
    const haystack = [
      item.label,
      item.description,
      item.href,
      item.group,
      ...item.keywords
    ]
      .join(" ")
      .toLowerCase();
    return tokens.every((token) => haystack.includes(token));
  });
}

function CommandRouteIcon({ id }: { id: string }) {
  return (
    <svg
      aria-hidden="true"
      focusable="false"
      width="17"
      height="17"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {id === "admin-overview" ? (
        <>
          <rect x="3" y="3" width="7" height="7" rx="1.5" />
          <rect x="14" y="3" width="7" height="7" rx="1.5" />
          <rect x="3" y="14" width="7" height="7" rx="1.5" />
          <rect x="14" y="14" width="7" height="7" rx="1.5" />
        </>
      ) : id === "admin-tournaments" || id === "public-tournaments" ? (
        <>
          <path d="M8 4h8v5a4 4 0 0 1-8 0V4Z" />
          <path d="M16 5.5h3a1 1 0 0 1 1 1c0 2-1.4 3.5-4 3.8" />
          <path d="M8 5.5H5a1 1 0 0 0-1 1c0 2 1.4 3.5 4 3.8" />
          <path d="M12 13v4" />
          <path d="M8.5 20h7" />
        </>
      ) : id === "admin-courts" ? (
        <>
          <rect x="3" y="5" width="18" height="14" rx="2" />
          <line x1="12" y1="5" x2="12" y2="19" />
          <circle cx="12" cy="12" r="2.5" />
        </>
      ) : id === "admin-rule-profiles" ? (
        <>
          <line x1="4" y1="7" x2="20" y2="7" />
          <circle cx="9" cy="7" r="2" />
          <line x1="4" y1="12" x2="20" y2="12" />
          <circle cx="15" cy="12" r="2" />
          <line x1="4" y1="17" x2="20" y2="17" />
          <circle cx="11" cy="17" r="2" />
        </>
      ) : id === "admin-audit-logs" ? (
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

export type AdminCommandPaletteProps = {
  open: boolean;
  onClose: () => void;
  onNavigate: (href: string) => void;
  theme?: CcTheme;
  motion?: CcMotion;
  initialQuery?: string;
};

export function AdminCommandPalette({
  open,
  onClose,
  onNavigate,
  theme = "dark",
  motion = "full",
  initialQuery = ""
}: AdminCommandPaletteProps) {
  const [query, setQuery] = useState(initialQuery);
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const listboxId = useId();
  const titleId = useId();

  const filteredRoutes = useMemo(() => filterAdminCommandRoutes(query), [query]);

  const groupedRoutes = useMemo(() => {
    const groups: Array<{ group: "Admin" | "Public"; items: Array<{ item: AdminCommandRouteItem; index: number }> }> = [];
    const order: Array<"Admin" | "Public"> = ["Admin", "Public"];
    let runningIndex = 0;

    for (const group of order) {
      const matching = filteredRoutes.filter((item) => item.group === group);
      if (matching.length > 0) {
        groups.push({
          group,
          items: matching.map((item) => ({ item, index: runningIndex++ }))
        });
      }
    }
    return groups;
  }, [filteredRoutes]);

  const flatOrderedRoutes = useMemo(
    () => groupedRoutes.flatMap((entry) => entry.items.map((x) => x.item)),
    [groupedRoutes]
  );

  useEffect(() => {
    if (!open) {
      return;
    }
    setQuery(initialQuery);
    setActiveIndex(0);
    inputRef.current?.focus();
  }, [open, initialQuery]);

  useEffect(() => {
    setActiveIndex((current) => {
      if (flatOrderedRoutes.length === 0) return 0;
      return current >= flatOrderedRoutes.length ? 0 : current;
    });
  }, [flatOrderedRoutes.length]);

  useEffect(() => {
    if (!open || typeof window === "undefined") {
      return;
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        onClose();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  if (!open) {
    return null;
  }

  function selectRoute(href: string) {
    onClose();
    onNavigate(href);
  }

  function handleInputKeyDown(event: React.KeyboardEvent<HTMLInputElement>) {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      if (flatOrderedRoutes.length > 0) {
        setActiveIndex((current) => (current + 1) % flatOrderedRoutes.length);
      }
      return;
    }
    if (event.key === "ArrowUp") {
      event.preventDefault();
      if (flatOrderedRoutes.length > 0) {
        setActiveIndex((current) => (current - 1 + flatOrderedRoutes.length) % flatOrderedRoutes.length);
      }
      return;
    }
    if (event.key === "Enter") {
      event.preventDefault();
      const target = flatOrderedRoutes[activeIndex];
      if (target) {
        selectRoute(target.href);
      }
      return;
    }
    if (event.key === "Escape") {
      event.preventDefault();
      onClose();
    }
  }

  const activeItem = flatOrderedRoutes[activeIndex];

  return (
    <div
      className="cc-finder-backdrop"
      data-cc-theme={theme}
      data-cc-motion={motion}
      onClick={(event) => {
        if (event.target === event.currentTarget) {
          onClose();
        }
      }}
    >
      <div
        className="cc-finder"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
      >
        <span id={titleId} style={{ position: "absolute", width: 1, height: 1, overflow: "hidden", clipPath: "inset(50%)" }}>
          Admin Command Palette
        </span>
        <div className="cc-finder-head">
          <svg
            aria-hidden="true"
            focusable="false"
            width="18"
            height="18"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <circle cx="11" cy="11" r="7" />
            <line x1="20" y1="20" x2="16.65" y2="16.65" />
          </svg>
          <input
            ref={inputRef}
            type="text"
            className="cc-finder-input"
            role="combobox"
            aria-expanded="true"
            aria-controls={listboxId}
            aria-activedescendant={activeItem ? `${listboxId}-${activeItem.id}` : undefined}
            aria-label="Search admin routes"
            placeholder="Jump to admin route or portal..."
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
              setActiveIndex(0);
            }}
            onKeyDown={handleInputKeyDown}
          />
          <button
            type="button"
            className="cc-kbd"
            onClick={onClose}
            aria-label="Close command palette"
            style={{ border: 0, cursor: "pointer" }}
          >
            Esc
          </button>
        </div>

        <div id={listboxId} className="cc-finder-list" role="listbox" aria-label="Available routes">
          {groupedRoutes.length === 0 ? (
            <div className="cc-empty">
              <div className="cc-empty-icon" aria-hidden="true">
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
                  <circle cx="11" cy="11" r="7" />
                  <line x1="20" y1="20" x2="16.65" y2="16.65" />
                </svg>
              </div>
              <p className="cc-empty-title">No matching routes</p>
              <p className="cc-empty-copy">Try searching for Overview, Tournaments, Courts, Rule Profiles, or Audit Logs.</p>
            </div>
          ) : (
            groupedRoutes.map(({ group, items }) => (
              <div key={group}>
                <div className="cc-finder-group">{group}</div>
                {items.map(({ item, index }) => {
                  const selected = index === activeIndex;
                  return (
                    <button
                      key={item.id}
                      id={`${listboxId}-${item.id}`}
                      type="button"
                      role="option"
                      aria-selected={selected}
                      className="cc-finder-item"
                      onMouseEnter={() => setActiveIndex(index)}
                      onClick={() => selectRoute(item.href)}
                    >
                      <span className="cc-finder-item-main">
                        <span className="cc-finder-ico">
                          <CommandRouteIcon id={item.id} />
                        </span>
                        <span className="cc-cell-text">
                          <b>{item.label}</b>
                          <small>{item.description}</small>
                        </span>
                      </span>
                      <span className="cc-kbd">{item.href}</span>
                    </button>
                  );
                })}
              </div>
            ))
          )}
        </div>

        <div className="cc-finder-foot">
          <span>
            <span className="cc-kbd">↑↓</span> Navigate &nbsp;
            <span className="cc-kbd">↵</span> Open
          </span>
          <span>
            <span className="cc-kbd">Ctrl+K</span> Toggle
          </span>
        </div>
      </div>
    </div>
  );
}
