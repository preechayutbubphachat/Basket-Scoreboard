import React, { useEffect, useState } from "react";
import { resolveMediaPresetUrl, type MediaFitMode, type MediaPresetName } from "../lib/smartMedia";

export function AthleteSilhouetteSvg({
  size = 22,
  className
}: {
  size?: number;
  className?: string;
}) {
  return (
    <svg
      className={className ? `cc-avatar-silhouette ${className}` : "cc-avatar-silhouette"}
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
      <circle cx="12" cy="8" r="4" />
      <path d="M4.5 20.5c0-3.6 3.4-6.5 7.5-6.5s7.5 2.9 7.5 6.5" />
    </svg>
  );
}

export type SmartMediaProps = {
  src?: string | null | undefined;
  preset?: MediaPresetName | undefined;
  fit?: MediaFitMode | undefined;
  alt?: string | undefined;
  className?: string | undefined;
  width?: number | undefined;
  height?: number | undefined;
  fallback?: React.ReactNode | undefined;
};

export function SmartMedia({
  src,
  preset = "sm",
  fit = "cover",
  alt = "",
  className,
  width,
  height,
  fallback
}: SmartMediaProps) {
  const resolvedSrc = resolveMediaPresetUrl(src, preset);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [resolvedSrc]);

  if (!resolvedSrc || failed) {
    return <>{fallback ?? <AthleteSilhouetteSvg />}</>;
  }

  return (
    <img
      src={resolvedSrc}
      alt={alt}
      width={width}
      height={height}
      loading="lazy"
      decoding="async"
      className={className}
      style={{ objectFit: fit }}
      onError={() => setFailed(true)}
    />
  );
}
