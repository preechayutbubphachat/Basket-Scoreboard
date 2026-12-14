import React, { useId } from "react";

export type ArenaIconProps = {
  size?: number;
  className?: string;
};

function BaseLineIcon({
  size = 18,
  className,
  children
}: ArenaIconProps & { children: React.ReactNode }) {
  return (
    <svg
      className={className ? `cc-icon ${className}` : "cc-icon"}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      {children}
    </svg>
  );
}

export function ArenaIconBasketball(props: ArenaIconProps) {
  return (
    <BaseLineIcon {...props}>
      <circle cx="12" cy="12" r="9" />
      <path d="M3.5 12h17" />
      <path d="M12 3.5v17" />
      <path d="M6.2 5.4c3.2 2.4 3.2 10.8 0 13.2" />
      <path d="M17.8 5.4c-3.2 2.4-3.2 10.8 0 13.2" />
    </BaseLineIcon>
  );
}

export function ArenaIconHome(props: ArenaIconProps) {
  return (
    <BaseLineIcon {...props}>
      <path d="M3 11.5 12 4l9 7.5" />
      <path d="M5.5 10v9.5h13V10" />
      <path d="M10 19.5v-5h4v5" />
    </BaseLineIcon>
  );
}

export function ArenaIconTrophy(props: ArenaIconProps) {
  return (
    <BaseLineIcon {...props}>
      <path d="M8 4h8v5a4 4 0 0 1-8 0V4Z" />
      <path d="M16 5.5h3.5a1 1 0 0 1 1 1c0 2.2-1.6 3.8-4 4" />
      <path d="M8 5.5H4.5a1 1 0 0 0-1 1c0 2.2 1.6 3.8 4 4" />
      <path d="M12 13v4" />
      <path d="M8.5 20h7" />
      <path d="M9.5 17h5l.5 3h-6l.5-3Z" />
    </BaseLineIcon>
  );
}

export function ArenaIconChart(props: ArenaIconProps) {
  return (
    <BaseLineIcon {...props}>
      <path d="M4 20h16" />
      <path d="M6.5 20v-7h3v7" />
      <path d="M10.5 20V8h3v12" />
      <path d="M14.5 20v-9h3v9" />
    </BaseLineIcon>
  );
}

export function ArenaIconCalendar(props: ArenaIconProps) {
  return (
    <BaseLineIcon {...props}>
      <rect x="3.5" y="5" width="17" height="15.5" rx="2.5" />
      <path d="M8 3v4" />
      <path d="M16 3v4" />
      <path d="M3.5 10h17" />
      <path d="M8.5 14h2" />
      <path d="M13.5 14h2" />
    </BaseLineIcon>
  );
}

export function ArenaIconLive(props: ArenaIconProps) {
  return (
    <BaseLineIcon {...props}>
      <circle cx="12" cy="12" r="2.2" fill="currentColor" stroke="none" />
      <path d="M8.5 8.5a5 5 0 0 0 0 7" />
      <path d="M15.5 8.5a5 5 0 0 1 0 7" />
      <path d="M5.7 5.7a9 9 0 0 0 0 12.6" />
      <path d="M18.3 5.7a9 9 0 0 1 0 12.6" />
    </BaseLineIcon>
  );
}

export function ArenaIconCheck(props: ArenaIconProps) {
  return (
    <BaseLineIcon {...props}>
      <circle cx="12" cy="12" r="9" />
      <path d="m8.5 12.2 2.4 2.4 4.8-5" />
    </BaseLineIcon>
  );
}

export function ArenaIconClock(props: ArenaIconProps) {
  return (
    <BaseLineIcon {...props}>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v5l3.2 2" />
    </BaseLineIcon>
  );
}

export function ArenaIconGlobe(props: ArenaIconProps) {
  return (
    <BaseLineIcon {...props}>
      <circle cx="12" cy="12" r="9" />
      <path d="M3 12h18" />
      <path d="M12 3a14 14 0 0 1 0 18" />
      <path d="M12 3a14 14 0 0 0 0 18" />
    </BaseLineIcon>
  );
}

export function ArenaIconMoon(props: ArenaIconProps) {
  return (
    <BaseLineIcon {...props}>
      <path d="M20.2 14.4A8.2 8.2 0 1 1 9.6 3.8a6.8 6.8 0 0 0 10.6 10.6Z" />
    </BaseLineIcon>
  );
}

export function ArenaIconSun(props: ArenaIconProps) {
  return (
    <BaseLineIcon {...props}>
      <circle cx="12" cy="12" r="4" />
      <path d="M12 3v2" />
      <path d="M12 19v2" />
      <path d="m5.6 5.6 1.4 1.4" />
      <path d="m17 17 1.4 1.4" />
      <path d="M3 12h2" />
      <path d="M19 12h2" />
      <path d="m5.6 18.4 1.4-1.4" />
      <path d="m17 7 1.4-1.4" />
    </BaseLineIcon>
  );
}

export function ArenaIconLogin(props: ArenaIconProps) {
  return (
    <BaseLineIcon {...props}>
      <path d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4" />
      <path d="m10 17 5-5-5-5" />
      <path d="M15 12H3" />
    </BaseLineIcon>
  );
}

export function ArenaIconLogout(props: ArenaIconProps) {
  return (
    <BaseLineIcon {...props}>
      <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
      <path d="m16 17 5-5-5-5" />
      <path d="M21 12H9" />
    </BaseLineIcon>
  );
}

export function ArenaIconBolt(props: ArenaIconProps) {
  return (
    <BaseLineIcon {...props}>
      <path d="M13 3 5.5 13.5H12L11 21l7.5-10.5H12L13 3Z" />
    </BaseLineIcon>
  );
}

export function ArenaIconBuilding(props: ArenaIconProps) {
  return (
    <BaseLineIcon {...props}>
      <path d="M4 20h16" />
      <path d="M6 20V5.5A1.5 1.5 0 0 1 7.5 4h9A1.5 1.5 0 0 1 18 5.5V20" />
      <path d="M9.5 8h1" />
      <path d="M13.5 8h1" />
      <path d="M9.5 12h1" />
      <path d="M13.5 12h1" />
      <path d="M10.5 20v-4h3v4" />
    </BaseLineIcon>
  );
}

export function ArenaIconSpark(props: ArenaIconProps) {
  return (
    <BaseLineIcon {...props}>
      <path d="M12 3 14.3 9.7 21 12l-6.7 2.3L12 21l-2.3-6.7L3 12l6.7-2.3L12 3Z" />
    </BaseLineIcon>
  );
}

export function ArenaHexBadge({
  tone,
  children
}: {
  tone: "blue" | "purple" | "emerald";
  children: React.ReactNode;
}) {
  return (
    <span className={`cc-hex-badge is-${tone}`} aria-hidden="true">
      <svg className="cc-hex-badge__frame" viewBox="0 0 46 46" fill="none">
        <polygon
          points="23,2 41,12.5 41,33.5 23,44 5,33.5 5,12.5"
          stroke="currentColor"
          strokeWidth="1.5"
          fill="currentColor"
          fillOpacity="0.14"
        />
      </svg>
      <span className="cc-hex-badge__icon">{children}</span>
    </span>
  );
}

const SPARKLINE_PATHS: Record<
  "emerald" | "cyan" | "sky" | "amber",
  { stroke: string; area: string; dotX: number; dotY: number }
> = {
  emerald: {
    stroke: "M2 22 C14 21, 20 14, 32 16 C44 18, 52 9, 64 11 C74 12, 79 6, 86 5",
    area: "M2 22 C14 21, 20 14, 32 16 C44 18, 52 9, 64 11 C74 12, 79 6, 86 5 L86 27 L2 27 Z",
    dotX: 86,
    dotY: 5
  },
  cyan: {
    stroke: "M2 20 C12 18, 22 23, 34 15 C46 7, 56 15, 68 10 C76 7, 81 8, 86 4",
    area: "M2 20 C12 18, 22 23, 34 15 C46 7, 56 15, 68 10 C76 7, 81 8, 86 4 L86 27 L2 27 Z",
    dotX: 86,
    dotY: 4
  },
  sky: {
    stroke: "M2 23 C15 19, 24 12, 36 14 C48 16, 56 12, 68 8 C76 6, 81 9, 86 6",
    area: "M2 23 C15 19, 24 12, 36 14 C48 16, 56 12, 68 8 C76 6, 81 9, 86 6 L86 27 L2 27 Z",
    dotX: 86,
    dotY: 6
  },
  amber: {
    stroke: "M2 18 C14 22, 24 17, 36 13 C48 9, 58 14, 70 9 C78 6, 82 7, 86 5",
    area: "M2 18 C14 22, 24 17, 36 13 C48 9, 58 14, 70 9 C78 6, 82 7, 86 5 L86 27 L2 27 Z",
    dotX: 86,
    dotY: 5
  }
};

export function ArenaSparkline({
  tone
}: {
  tone: "emerald" | "cyan" | "sky" | "amber";
}) {
  const gradId = useId();
  const path = SPARKLINE_PATHS[tone];

  return (
    <svg
      className={`motion-sparkline cc-sparkline is-${tone}`}
      viewBox="0 0 88 28"
      width="88"
      height="28"
      fill="none"
      aria-hidden="true"
      focusable="false"
    >
      <defs>
        <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="currentColor" stopOpacity="0.34" />
          <stop offset="100%" stopColor="currentColor" stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={path.area} fill={`url(#${gradId})`} />
      <path
        d={path.stroke}
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx={path.dotX} cy={path.dotY} r="2.6" fill="currentColor" />
    </svg>
  );
}
