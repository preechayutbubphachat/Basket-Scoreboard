import type { FastifyInstance, FastifyReply, FastifyRequest } from "fastify";
import type { Pool } from "mysql2/promise";
import { createSessionForOAuthProfile, csrfCookie } from "./sessionAuth.js";

type SocialProvider = "google" | "line" | "facebook";

function parseRequestedRoles(raw: unknown): Array<"VIEWER" | "ATHLETE"> {
  const str = Array.isArray(raw) ? raw.join(",") : typeof raw === "string" ? raw : "";
  const list = str
    .split(",")
    .map((s) => s.trim().toUpperCase())
    .filter((s): s is "VIEWER" | "ATHLETE" => s === "VIEWER" || s === "ATHLETE");
  return list.length > 0 ? Array.from(new Set(list)) : ["VIEWER"];
}

function isGoogleConfigured(): boolean {
  const clientId = process.env.GOOGLE_CLIENT_ID?.trim() ?? "";
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET?.trim() ?? "";
  return (
    Boolean(clientId) &&
    Boolean(clientSecret) &&
    clientId !== "YOUR_GOOGLE_CLIENT_ID" &&
    clientSecret !== "YOUR_GOOGLE_CLIENT_SECRET"
  );
}

function isLineConfigured(): boolean {
  const id = process.env.LINE_CHANNEL_ID?.trim() ?? "";
  const secret = process.env.LINE_CHANNEL_SECRET?.trim() ?? "";
  return Boolean(id) && Boolean(secret) && id !== "YOUR_LINE_CHANNEL_ID";
}

function isFacebookConfigured(): boolean {
  const id = process.env.FACEBOOK_APP_ID?.trim() ?? "";
  const secret = process.env.FACEBOOK_APP_SECRET?.trim() ?? "";
  return Boolean(id) && Boolean(secret) && id !== "YOUR_FACEBOOK_APP_ID";
}

function isDevSocialAllowed(): boolean {
  return process.env.DEV_AUTH_ENABLED === "true" || process.env.NODE_ENV !== "production";
}

function getRedirectUri(provider: SocialProvider, requestOrigin?: string): string {
  if (provider === "google" && process.env.GOOGLE_REDIRECT_URI?.trim()) {
    return process.env.GOOGLE_REDIRECT_URI.trim();
  }
  if (provider === "line" && process.env.LINE_REDIRECT_URI?.trim()) {
    return process.env.LINE_REDIRECT_URI.trim();
  }
  if (provider === "facebook" && process.env.FACEBOOK_REDIRECT_URI?.trim()) {
    return process.env.FACEBOOK_REDIRECT_URI.trim();
  }
  const base = requestOrigin || "http://localhost:3000";
  return `${base.replace(/\/$/, "")}/api/v1/auth/${provider}/callback`;
}

function getFrontendBaseUrl(referer?: string): string {
  if (referer) {
    try {
      const parsed = new URL(referer);
      return parsed.origin;
    } catch {
      // ignore invalid referer
    }
  }
  return (process.env.PUBLIC_BASE_URL || "http://localhost:5176").replace(/\/$/, "");
}

function resolvePostLoginPath(roles: string[]): string {
  return roles.some((role) => role === "ADMIN" || role === "SUPER_ADMIN") ? "/admin" : "/profile";
}

function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function getProviderMeta(provider: SocialProvider) {
  if (provider === "line") {
    return {
      name: "LINE",
      accent: "#06C755",
      badgeText: "LINE App Quick Connect",
      presets: [
        { email: "line.player1@line.local", name: "LINE นักกีฬาบาส #7", badge: "ATHLETE" },
        { email: "line.fan@line.local", name: "LINE ผู้ชมทั่วไป", badge: "VIEWER" }
      ],
      placeholder: "อีเมลหรือไอดีบัญชี LINE (เช่น player@line.me)"
    };
  }
  if (provider === "facebook") {
    return {
      name: "Facebook",
      accent: "#1877F2",
      badgeText: "Facebook App Quick Connect",
      presets: [
        { email: "fb.hooper@facebook.local", name: "Facebook นักกีฬา #23", badge: "ATHLETE" },
        { email: "fb.viewer@facebook.local", name: "Facebook สมาชิกทั่วไป", badge: "VIEWER" }
      ],
      placeholder: "อีเมลบัญชี Facebook (เช่น hooper@fb.com)"
    };
  }
  return {
    name: "Google",
    accent: "#4285F4",
    badgeText: "Google Account Quick Connect",
    presets: [
      { email: "preechayut49@gmail.com", name: "Preechayut (Super Admin)", badge: "SUPER_ADMIN" },
      { email: "player.google@gmail.com", name: "Google Athlete Demo", badge: "ATHLETE" },
      { email: "viewer.google@gmail.com", name: "Google Viewer Demo", badge: "VIEWER" }
    ],
    placeholder: "อีเมล Google ของคุณ (เช่น name@gmail.com)"
  };
}

function renderSocialAppAuthHtml(
  provider: SocialProvider,
  frontendOrigin: string,
  initialRoles: Array<"VIEWER" | "ATHLETE">
): string {
  const meta = getProviderMeta(provider);
  const hasViewer = initialRoles.includes("VIEWER");
  const hasAthlete = initialRoles.includes("ATHLETE");
  return `<!doctype html>
<html lang="th">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <title>${escapeHtml(meta.name)} Quick Sign-In — Basketball Scoreboard</title>
  <style>
    :root { --accent: ${meta.accent}; }
    body{margin:0;min-height:100vh;display:grid;place-items:center;background:radial-gradient(ellipse at top,rgba(34,197,94,.12),#06090c 60%);color:#f1f5f9;font-family:system-ui,-apple-system,sans-serif;padding:16px}
    .card{width:min(450px,100%);background:#0c1412;border:1px solid rgba(34,197,94,.24);border-radius:20px;padding:24px;box-shadow:0 20px 48px rgba(0,0,0,.6)}
    .chip{display:inline-flex;align-items:center;gap:6px;padding:4px 10px;border-radius:999px;font-size:.72rem;font-weight:800;background:rgba(255,255,255,.06);border:1px solid rgba(255,255,255,.14);color:#cbd5e1;margin-bottom:10px}
    .dot{width:8px;height:8px;border-radius:50%;background:var(--accent)}
    h1{margin:0 0 6px;font-size:1.28rem}
    p{margin:0 0 16px;color:#94a3b8;font-size:.84rem;line-height:1.45}
    .section-title{font-size:.78rem;font-weight:700;color:#94a3b8;margin:14px 0 8px}
    .roles{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:12px}
    .role-opt{display:flex;align-items:center;gap:8px;padding:10px 12px;border-radius:12px;border:1px solid rgba(255,255,255,.12);background:#101c18;cursor:pointer;font-size:.82rem;font-weight:700;color:#e2e8f0}
    .role-opt input{accent-color:#22c55e;width:16px;height:16px}
    .btn{width:100%;display:flex;align-items:center;justify-content:space-between;gap:10px;padding:11px 14px;border-radius:12px;border:1px solid rgba(255,255,255,.12);background:#111d1a;color:#fff;cursor:pointer;font:inherit;font-weight:600;text-align:left;transition:all .15s}
    .btn:hover{border-color:#4ade80;background:#152920}
    .badge{font-size:.68rem;font-weight:800;padding:3px 8px;border-radius:999px;background:rgba(34,197,94,.16);color:#4ade80;border:1px solid rgba(34,197,94,.4)}
    .divider{margin:16px 0;border-top:1px dashed rgba(255,255,255,.14)}
    form{display:grid;gap:9px}
    input[type="text"],input[type="email"]{width:100%;box-sizing:border-box;padding:10px 12px;border-radius:10px;border:1px solid rgba(255,255,255,.16);background:#070c0a;color:#fff;font:inherit;font-size:.88rem}
    .submit{background:var(--accent);color:#fff;border:none;justify-content:center;font-weight:800;min-height:42px}
    a.back{color:#94a3b8;font-size:.82rem;display:inline-block;margin-top:14px;text-decoration:none}
  </style>
</head>
<body>
  <main class="card">
    <span class="chip"><span class="dot"></span>${escapeHtml(meta.badgeText)}</span>
    <h1>เชื่อมต่อด้วยบัญชี ${escapeHtml(meta.name)}</h1>
    <p>เข้าสู่ระบบหรือสมัครสมาชิกด่วนผ่านบัญชีบนอุปกรณ์นี้</p>
    <div class="roles">
      <label class="role-opt"><input type="checkbox" id="role-viewer" ${hasViewer ? "checked" : ""} /><span>👤 ผู้ใช้ทั่วไป</span></label>
      <label class="role-opt"><input type="checkbox" id="role-athlete" ${hasAthlete ? "checked" : ""} /><span>🏀 นักกีฬา</span></label>
    </div>
    <div style="display:grid;gap:8px">
      ${meta.presets
        .map(
          (item) => `<button class="btn" type="button" data-email="${escapeHtml(item.email)}" data-name="${escapeHtml(item.name)}" onclick="signInSocialDev(this.dataset.email, this.dataset.name)">
            <span><strong>${escapeHtml(item.name)}</strong><br/><small style="color:#94a3b8">${escapeHtml(item.email)}</small></span>
            <span class="badge">${escapeHtml(item.badge)}</span>
          </button>`
        )
        .join("")}
    </div>
    <div class="divider"></div>
    <form onsubmit="event.preventDefault(); signInSocialDev(this.email.value, this.displayName.value);">
      <input type="text" name="displayName" placeholder="ชื่อที่แสดงในระบบ" />
      <input type="text" name="email" required placeholder="${escapeHtml(meta.placeholder)}" />
      <button class="btn submit" type="submit">ดำเนินการต่อด้วย ${escapeHtml(meta.name)}</button>
    </form>
    <p id="err" style="color:#f87171;margin-top:10px;display:none"></p>
    <a class="back" href="${escapeHtml(frontendOrigin)}/login">← กลับหน้าเข้าสู่ระบบ</a>
  </main>
  <script>
    const PROVIDER = ${JSON.stringify(provider)};
    function getSelectedRoles() {
      const roles = [];
      if (document.getElementById('role-viewer').checked) roles.push('VIEWER');
      if (document.getElementById('role-athlete').checked) roles.push('ATHLETE');
      return roles.length ? roles : ['VIEWER'];
    }
    async function signInSocialDev(identifier, displayName) {
      const err = document.getElementById('err');
      err.style.display = 'none';
      const normalizedEmail = identifier.includes('@') ? identifier.trim() : (identifier.trim().replace(/[^a-zA-Z0-9_.-]/g, '') + '@' + PROVIDER + '.local');
      try {
        const res = await fetch('/api/v1/auth/social/dev', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          credentials: 'include',
          body: JSON.stringify({
            provider: PROVIDER,
            email: normalizedEmail,
            displayName: displayName || identifier.trim(),
            roles: getSelectedRoles(),
            frontendOrigin: ${JSON.stringify(frontendOrigin)}
          })
        });
        const data = await res.json();
        if (!res.ok || !data.ok) throw new Error(data.error || 'Sign-in failed');
        window.location.assign(data.redirectTo || ${JSON.stringify(frontendOrigin)} + '/profile');
      } catch (e) {
        err.textContent = e && e.message ? e.message : 'เข้าสู่ระบบไม่สำเร็จ';
        err.style.display = 'block';
      }
    }
  </script>
</body>
</html>`;
}

function resolveRequestOrigin(request: FastifyRequest): string {
  const forwardedProto =
    typeof request.headers["x-forwarded-proto"] === "string"
      ? request.headers["x-forwarded-proto"].split(",")[0]?.trim()
      : undefined;
  const forwardedHost =
    typeof request.headers["x-forwarded-host"] === "string"
      ? request.headers["x-forwarded-host"].split(",")[0]?.trim()
      : undefined;
  const host =
    forwardedHost || (typeof request.headers.host === "string" ? request.headers.host.trim() : "");
  if (host) {
    const proto =
      forwardedProto ||
      (host.startsWith("localhost") || host.startsWith("127.0.0.1") ? "http" : "https");
    return `${proto}://${host}`;
  }
  return getFrontendBaseUrl(
    typeof request.headers.referer === "string" ? request.headers.referer : undefined
  );
}

export function registerGoogleRoutes(app: FastifyInstance, pool: Pool) {
  app.get(
    "/api/v1/auth/providers",
    { config: { authRequired: false, csrfRequired: false, publicRoute: true }, preHandler: [] },
    async () => ({
      ok: true,
      data: {
        google: isGoogleConfigured(),
        line: isLineConfigured(),
        facebook: isFacebookConfigured(),
        devSocial: isDevSocialAllowed()
      }
    })
  );

  app.get(
    "/api/v1/auth/google",
    { config: { authRequired: false, csrfRequired: false, publicRoute: true }, preHandler: [] },
    async (request, reply) => {
      const query = (request.query ?? {}) as { roles?: string | string[] };
      const frontendOrigin = getFrontendBaseUrl(
        typeof request.headers.referer === "string" ? request.headers.referer : undefined
      );
      const requestedRoles = parseRequestedRoles(query.roles);
      if (!isGoogleConfigured()) {
        if (isDevSocialAllowed()) {
          return reply
            .type("text/html; charset=utf-8")
            .send(renderSocialAppAuthHtml("google", frontendOrigin, requestedRoles));
        }
        return reply.redirect(`${frontendOrigin}/login?error=google_not_configured`);
      }
      const redirectUri = getRedirectUri("google");
      const state = Buffer.from(JSON.stringify({ frontendOrigin, requestedRoles }), "utf8").toString(
        "base64url"
      );
      const params = new URLSearchParams({
        client_id: (process.env.GOOGLE_CLIENT_ID ?? "").trim(),
        redirect_uri: redirectUri,
        response_type: "code",
        scope: "openid email profile",
        prompt: "select_account",
        state
      });
      return reply.redirect(`https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`);
    }
  );

  app.get(
    "/api/v1/auth/line",
    { config: { authRequired: false, csrfRequired: false, publicRoute: true }, preHandler: [] },
    async (request, reply) => {
      const query = (request.query ?? {}) as { roles?: string | string[] };
      const requestOrigin = resolveRequestOrigin(request);
      const referer =
        typeof request.headers.referer === "string" ? request.headers.referer : undefined;
      const frontendOrigin = referer ? getFrontendBaseUrl(referer) : requestOrigin;
      const requestedRoles = parseRequestedRoles(query.roles);
      if (!isLineConfigured()) {
        if (isDevSocialAllowed()) {
          return reply
            .type("text/html; charset=utf-8")
            .send(renderSocialAppAuthHtml("line", frontendOrigin, requestedRoles));
        }
        return reply.redirect(`${frontendOrigin}/login?error=line_not_configured`);
      }
      const redirectUri = getRedirectUri("line", requestOrigin);
      const state = Buffer.from(
        JSON.stringify({ frontendOrigin, requestedRoles, redirectUri }),
        "utf8"
      ).toString("base64url");
      const params = new URLSearchParams({
        response_type: "code",
        client_id: (process.env.LINE_CHANNEL_ID ?? "").trim(),
        redirect_uri: redirectUri,
        state,
        scope: "profile openid email"
      });
      return reply.redirect(`https://access.line.me/oauth2/v2.1/authorize?${params.toString()}`);
    }
  );

  app.get(
    "/api/v1/auth/facebook",
    { config: { authRequired: false, csrfRequired: false, publicRoute: true }, preHandler: [] },
    async (request, reply) => {
      const query = (request.query ?? {}) as { roles?: string | string[] };
      const frontendOrigin = getFrontendBaseUrl(
        typeof request.headers.referer === "string" ? request.headers.referer : undefined
      );
      const requestedRoles = parseRequestedRoles(query.roles);
      if (!isFacebookConfigured()) {
        if (isDevSocialAllowed()) {
          return reply
            .type("text/html; charset=utf-8")
            .send(renderSocialAppAuthHtml("facebook", frontendOrigin, requestedRoles));
        }
        return reply.redirect(`${frontendOrigin}/login?error=facebook_not_configured`);
      }
      const redirectUri = getRedirectUri("facebook");
      const state = Buffer.from(JSON.stringify({ frontendOrigin, requestedRoles }), "utf8").toString(
        "base64url"
      );
      const params = new URLSearchParams({
        client_id: (process.env.FACEBOOK_APP_ID ?? "").trim(),
        redirect_uri: redirectUri,
        state,
        scope: "email,public_profile"
      });
      return reply.redirect(`https://www.facebook.com/v19.0/dialog/oauth?${params.toString()}`);
    }
  );

  async function handleDevSocialPost(request: FastifyRequest, reply: FastifyReply) {
    if (!isDevSocialAllowed()) {
      return reply.status(403).send({ ok: false, error: "Dev social login is disabled" });
    }
    let provider: SocialProvider = "google";
    let email = "";
    let displayName = "";
    let requestedRoles: Array<"VIEWER" | "ATHLETE"> = ["VIEWER"];
    let frontendOrigin = getFrontendBaseUrl(
      typeof request.headers.referer === "string" ? request.headers.referer : undefined
    );

    const rawBody = request.body;
    if (typeof rawBody === "string") {
      const params = new URLSearchParams(rawBody);
      email = params.get("email") ?? "";
      displayName = params.get("displayName") ?? "";
      requestedRoles = parseRequestedRoles(params.get("roles"));
      frontendOrigin = params.get("frontendOrigin") || frontendOrigin;
    } else if (rawBody && typeof rawBody === "object") {
      const record = rawBody as Record<string, unknown>;
      if (
        record.provider === "line" ||
        record.provider === "facebook" ||
        record.provider === "google"
      ) {
        provider = record.provider;
      }
      email = typeof record.email === "string" ? record.email : "";
      displayName = typeof record.displayName === "string" ? record.displayName : "";
      if (Array.isArray(record.roles)) {
        requestedRoles = parseRequestedRoles(
          record.roles.filter((r): r is string => typeof r === "string")
        );
      }
      if (typeof record.frontendOrigin === "string" && record.frontendOrigin) {
        frontendOrigin = record.frontendOrigin;
      }
    }

    const session = await createSessionForOAuthProfile(pool, {
      provider,
      email,
      displayName,
      requestedRoles
    });
    if (!session.ok) {
      return reply.status(session.status).send({ ok: false, error: session.error });
    }
    const nextPath = resolvePostLoginPath(session.user.roles ?? [session.user.role]);
    return reply
      .header("set-cookie", [session.cookie, csrfCookie(session.csrfToken)])
      .send({ ok: true, redirectTo: `${frontendOrigin}${nextPath}` });
  }

  app.post(
    "/api/v1/auth/google/dev",
    { config: { authRequired: false, csrfRequired: false, publicRoute: true }, preHandler: [] },
    handleDevSocialPost
  );
  app.post(
    "/api/v1/auth/social/dev",
    { config: { authRequired: false, csrfRequired: false, publicRoute: true }, preHandler: [] },
    handleDevSocialPost
  );

  app.get(
    "/api/v1/auth/google/callback",
    { config: { authRequired: false, csrfRequired: false, publicRoute: true }, preHandler: [] },
    async (request, reply) => {
      const query = (request.query ?? {}) as { state?: string; error?: string; code?: string };
      let frontendOrigin = getFrontendBaseUrl(
        typeof request.headers.referer === "string" ? request.headers.referer : undefined
      );
      let requestedRoles: Array<"VIEWER" | "ATHLETE"> = ["VIEWER"];
      if (query.state) {
        try {
          const parsed = JSON.parse(
            Buffer.from(query.state, "base64url").toString("utf8")
          ) as { frontendOrigin?: string; requestedRoles?: string[] };
          if (parsed.frontendOrigin) frontendOrigin = parsed.frontendOrigin;
          if (parsed.requestedRoles) requestedRoles = parseRequestedRoles(parsed.requestedRoles);
        } catch {
          // ignore malformed state
        }
      }
      if (query.error || !query.code || !isGoogleConfigured()) {
        return reply.redirect(`${frontendOrigin}/login?error=google_auth_failed`);
      }
      try {
        const tokenResponse = await fetch("https://oauth2.googleapis.com/token", {
          method: "POST",
          headers: { "content-type": "application/x-www-form-urlencoded" },
          body: new URLSearchParams({
            code: query.code,
            client_id: (process.env.GOOGLE_CLIENT_ID ?? "").trim(),
            client_secret: (process.env.GOOGLE_CLIENT_SECRET ?? "").trim(),
            redirect_uri: getRedirectUri("google"),
            grant_type: "authorization_code"
          }).toString()
        });
        if (!tokenResponse.ok) {
          return reply.redirect(`${frontendOrigin}/login?error=google_token_failed`);
        }
        const tokenData = (await tokenResponse.json()) as { access_token?: string };
        if (!tokenData.access_token) {
          return reply.redirect(`${frontendOrigin}/login?error=google_token_failed`);
        }
        const profileResponse = await fetch("https://www.googleapis.com/oauth2/v2/userinfo", {
          headers: { authorization: `Bearer ${tokenData.access_token}` }
        });
        if (!profileResponse.ok) {
          return reply.redirect(`${frontendOrigin}/login?error=google_profile_failed`);
        }
        const profile = (await profileResponse.json()) as {
          email?: string;
          name?: string;
          picture?: string;
        };
        if (!profile.email) {
          return reply.redirect(`${frontendOrigin}/login?error=google_profile_failed`);
        }
        const session = await createSessionForOAuthProfile(pool, {
          provider: "google",
          email: profile.email,
          displayName: profile.name ?? null,
          profileImage: profile.picture ?? null,
          requestedRoles
        });
        if (!session.ok) {
          return reply.redirect(`${frontendOrigin}/login?error=google_user_inactive`);
        }
        const nextPath = resolvePostLoginPath(session.user.roles ?? [session.user.role]);
        return reply
          .header("set-cookie", [session.cookie, csrfCookie(session.csrfToken)])
          .redirect(`${frontendOrigin}${nextPath}`);
      } catch {
        return reply.redirect(`${frontendOrigin}/login?error=google_auth_failed`);
      }
    }
  );

  app.get(
    "/api/v1/auth/line/callback",
    { config: { authRequired: false, csrfRequired: false, publicRoute: true }, preHandler: [] },
    async (request, reply) => {
      const query = (request.query ?? {}) as { state?: string; error?: string; code?: string };
      const requestOrigin = resolveRequestOrigin(request);
      const referer =
        typeof request.headers.referer === "string" ? request.headers.referer : undefined;
      let frontendOrigin = referer ? getFrontendBaseUrl(referer) : requestOrigin;
      let requestedRoles: Array<"VIEWER" | "ATHLETE"> = ["VIEWER"];
      let redirectUri = getRedirectUri("line", requestOrigin);
      if (query.state) {
        try {
          const parsed = JSON.parse(
            Buffer.from(query.state, "base64url").toString("utf8")
          ) as { frontendOrigin?: string; requestedRoles?: string[]; redirectUri?: string };
          if (parsed.frontendOrigin) frontendOrigin = parsed.frontendOrigin;
          if (parsed.requestedRoles) requestedRoles = parseRequestedRoles(parsed.requestedRoles);
          if (parsed.redirectUri) redirectUri = parsed.redirectUri;
        } catch {
          // ignore
        }
      }
      if (query.error || !query.code || !isLineConfigured()) {
        return reply.redirect(`${frontendOrigin}/login?error=line_auth_failed`);
      }
      try {
        const channelId = (process.env.LINE_CHANNEL_ID ?? "").trim();
        const channelSecret = (process.env.LINE_CHANNEL_SECRET ?? "").trim();
        const tokenResponse = await fetch("https://api.line.me/oauth2/v2.1/token", {
          method: "POST",
          headers: { "content-type": "application/x-www-form-urlencoded" },
          body: new URLSearchParams({
            grant_type: "authorization_code",
            code: query.code,
            redirect_uri: redirectUri,
            client_id: channelId,
            client_secret: channelSecret
          }).toString()
        });
        if (!tokenResponse.ok) {
          return reply.redirect(`${frontendOrigin}/login?error=line_token_failed`);
        }
        const tokenData = (await tokenResponse.json()) as {
          access_token?: string;
          id_token?: string;
        };
        if (!tokenData.access_token) {
          return reply.redirect(`${frontendOrigin}/login?error=line_token_failed`);
        }
        let verifiedEmail = "";
        if (tokenData.id_token) {
          try {
            const verifyRes = await fetch("https://api.line.me/oauth2/v2.1/verify", {
              method: "POST",
              headers: { "content-type": "application/x-www-form-urlencoded" },
              body: new URLSearchParams({
                id_token: tokenData.id_token,
                client_id: channelId
              }).toString()
            });
            if (verifyRes.ok) {
              const verified = (await verifyRes.json()) as { email?: string };
              if (verified.email) verifiedEmail = verified.email.trim().toLowerCase();
            }
          } catch {
            // fallback to LINE userId pseudo-email
          }
        }
        const profileRes = await fetch("https://api.line.me/v2/profile", {
          headers: { authorization: `Bearer ${tokenData.access_token}` }
        });
        if (!profileRes.ok) {
          return reply.redirect(`${frontendOrigin}/login?error=line_profile_failed`);
        }
        const profile = (await profileRes.json()) as {
          userId?: string;
          displayName?: string;
          pictureUrl?: string;
        };
        const accountEmail = verifiedEmail || (profile.userId ? `${profile.userId}@line.local` : "");
        if (!accountEmail) {
          return reply.redirect(`${frontendOrigin}/login?error=line_profile_failed`);
        }
        const session = await createSessionForOAuthProfile(pool, {
          provider: "line",
          email: accountEmail,
          displayName: profile.displayName ?? null,
          profileImage: profile.pictureUrl ?? null,
          requestedRoles
        });
        if (!session.ok) {
          return reply.redirect(`${frontendOrigin}/login?error=line_user_inactive`);
        }
        const nextPath = resolvePostLoginPath(session.user.roles ?? [session.user.role]);
        return reply
          .header("set-cookie", [session.cookie, csrfCookie(session.csrfToken)])
          .redirect(`${frontendOrigin}${nextPath}`);
      } catch {
        return reply.redirect(`${frontendOrigin}/login?error=line_auth_failed`);
      }
    }
  );

  app.get(
    "/api/v1/auth/facebook/callback",
    { config: { authRequired: false, csrfRequired: false, publicRoute: true }, preHandler: [] },
    async (request, reply) => {
      const query = (request.query ?? {}) as { state?: string; error?: string; code?: string };
      let frontendOrigin = getFrontendBaseUrl(
        typeof request.headers.referer === "string" ? request.headers.referer : undefined
      );
      let requestedRoles: Array<"VIEWER" | "ATHLETE"> = ["VIEWER"];
      if (query.state) {
        try {
          const parsed = JSON.parse(
            Buffer.from(query.state, "base64url").toString("utf8")
          ) as { frontendOrigin?: string; requestedRoles?: string[] };
          if (parsed.frontendOrigin) frontendOrigin = parsed.frontendOrigin;
          if (parsed.requestedRoles) requestedRoles = parseRequestedRoles(parsed.requestedRoles);
        } catch {
          // ignore
        }
      }
      if (query.error || !query.code || !isFacebookConfigured()) {
        return reply.redirect(`${frontendOrigin}/login?error=facebook_auth_failed`);
      }
      try {
        const tokenParams = new URLSearchParams({
          client_id: (process.env.FACEBOOK_APP_ID ?? "").trim(),
          redirect_uri: getRedirectUri("facebook"),
          client_secret: (process.env.FACEBOOK_APP_SECRET ?? "").trim(),
          code: query.code
        });
        const tokenResponse = await fetch(
          `https://graph.facebook.com/v19.0/oauth/access_token?${tokenParams.toString()}`
        );
        if (!tokenResponse.ok) {
          return reply.redirect(`${frontendOrigin}/login?error=facebook_token_failed`);
        }
        const tokenData = (await tokenResponse.json()) as { access_token?: string };
        if (!tokenData.access_token) {
          return reply.redirect(`${frontendOrigin}/login?error=facebook_token_failed`);
        }
        const profileRes = await fetch(
          `https://graph.facebook.com/me?fields=id,name,email,picture.type(large)&access_token=${encodeURIComponent(tokenData.access_token)}`
        );
        if (!profileRes.ok) {
          return reply.redirect(`${frontendOrigin}/login?error=facebook_profile_failed`);
        }
        const profile = (await profileRes.json()) as {
          id?: string;
          name?: string;
          email?: string;
          picture?: { data?: { url?: string } };
        };
        const email = profile.email || (profile.id ? `${profile.id}@facebook.local` : "");
        if (!email) {
          return reply.redirect(`${frontendOrigin}/login?error=facebook_profile_failed`);
        }
        const session = await createSessionForOAuthProfile(pool, {
          provider: "facebook",
          email,
          displayName: profile.name ?? null,
          profileImage: profile.picture?.data?.url ?? null,
          requestedRoles
        });
        if (!session.ok) {
          return reply.redirect(`${frontendOrigin}/login?error=facebook_user_inactive`);
        }
        const nextPath = resolvePostLoginPath(session.user.roles ?? [session.user.role]);
        return reply
          .header("set-cookie", [session.cookie, csrfCookie(session.csrfToken)])
          .redirect(`${frontendOrigin}${nextPath}`);
      } catch {
        return reply.redirect(`${frontendOrigin}/login?error=facebook_auth_failed`);
      }
    }
  );
}
