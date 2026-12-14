export type CcTheme = "dark" | "light";
export type CcMotion = "full" | "calm";

const CC_THEME_STORAGE_KEY = "cc_admin_theme";
const CC_MOTION_STORAGE_KEY = "cc_admin_motion";

type StartViewTransitionFn = (updateCallback: () => void) => { ready: Promise<void> };

function getStartViewTransition(): StartViewTransitionFn | null {
  if (!canUseDom()) {
    return null;
  }
  const maybeFn = (document as unknown as { startViewTransition?: StartViewTransitionFn })
    .startViewTransition;
  return typeof maybeFn === "function" ? maybeFn.bind(document) : null;
}

function canUseDom(): boolean {
  return typeof window !== "undefined" && typeof document !== "undefined";
}

function prefersReducedMotion(): boolean {
  if (!canUseDom() || typeof window.matchMedia !== "function") {
    return false;
  }
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function applyThemeToDom(theme: CcTheme): void {
  if (!canUseDom()) {
    return;
  }
  document.documentElement.dataset.ccTheme = theme;
  const shells = document.querySelectorAll<HTMLElement>(".cc-admin-shell, .cc-finder-backdrop");
  shells.forEach((el) => {
    el.dataset.ccTheme = theme;
  });
}

function applyMotionToDom(mode: CcMotion): void {
  if (!canUseDom()) {
    return;
  }
  document.documentElement.dataset.ccMotion = mode;
  const shells = document.querySelectorAll<HTMLElement>(".cc-admin-shell, .cc-finder-backdrop");
  shells.forEach((el) => {
    el.dataset.ccMotion = mode;
  });
}

export function getStoredCcTheme(): CcTheme {
  if (!canUseDom()) {
    return "dark";
  }
  try {
    const raw = window.localStorage.getItem(CC_THEME_STORAGE_KEY);
    return raw === "light" || raw === "dark" ? raw : "dark";
  } catch {
    return "dark";
  }
}

export function getStoredCcMotion(): CcMotion {
  if (!canUseDom()) {
    return "full";
  }
  try {
    const raw = window.localStorage.getItem(CC_MOTION_STORAGE_KEY);
    return raw === "calm" || raw === "full" ? raw : "full";
  } catch {
    return "full";
  }
}

export function setCcMotionMode(mode: CcMotion): void {
  if (!canUseDom()) {
    return;
  }
  try {
    window.localStorage.setItem(CC_MOTION_STORAGE_KEY, mode);
  } catch {
    // Ignore storage quota or private-mode restrictions.
  }
  applyMotionToDom(mode);
}

export function toggleCcThemeWithWipe(
  next: CcTheme,
  event?: { clientX: number; clientY: number }
): void {
  if (!canUseDom()) {
    return;
  }
  try {
    window.localStorage.setItem(CC_THEME_STORAGE_KEY, next);
  } catch {
    // Ignore storage quota or private-mode restrictions.
  }

  const apply = () => {
    applyThemeToDom(next);
  };

  const motionMode =
    document.documentElement.dataset.ccMotion === "calm" ? "calm" : getStoredCcMotion();
  const startViewTransition = getStartViewTransition();

  if (motionMode === "calm" || prefersReducedMotion() || !startViewTransition) {
    apply();
    return;
  }

  const x = typeof event?.clientX === "number" ? event.clientX : window.innerWidth / 2;
  const y = typeof event?.clientY === "number" ? event.clientY : window.innerHeight / 2;
  const maxRadius = Math.hypot(
    Math.max(x, window.innerWidth - x),
    Math.max(y, window.innerHeight - y)
  );

  try {
    const transition = startViewTransition(apply);
    void transition.ready
      .then(() => {
        if (typeof document.documentElement.animate === "function") {
          document.documentElement.animate(
            {
              clipPath: [
                `circle(0px at ${x}px ${y}px)`,
                `circle(${maxRadius}px at ${x}px ${y}px)`
              ]
            },
            {
              duration: 450,
              easing: "cubic-bezier(0.65, 0, 0.35, 1)",
              pseudoElement: "::view-transition-new(root)"
            }
          );
        }
      })
      .catch(() => {
        // Fallback already applied inside startViewTransition callback.
      });
  } catch {
    apply();
  }
}
