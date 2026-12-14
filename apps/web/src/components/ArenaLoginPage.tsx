import React, { useEffect, useState, type FormEvent } from "react";
import { useCurrentUser } from "../auth/AuthProvider";
import { getDefaultApiBaseUrl } from "../lib/apiClient";
import { useArenaUi } from "./ArenaScoreShell";

type SocialProviders = {
  google: boolean;
  line: boolean;
  facebook: boolean;
  devSocial: boolean;
};

export function ArenaLoginPage() {
  const { login, currentUser } = useCurrentUser();
  const { lang } = useArenaUi();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [providers, setProviders] = useState<SocialProviders | null>(null);

  const t = (th: string, en: string) => (lang === "th" ? th : en);

  useEffect(() => {
    let cancelled = false;
    fetch(`${getDefaultApiBaseUrl()}/auth/providers`)
      .then((res) => (res.ok ? res.json() : null))
      .then((json: { data?: SocialProviders } | null) => {
        if (!cancelled && json?.data) setProviders(json.data);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, []);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await login({ email: email.trim(), password });
      window.location.assign("/profile");
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : t("อีเมลหรือรหัสผ่านไม่ถูกต้อง", "Invalid email or password.")
      );
    } finally {
      setSubmitting(false);
    }
  }

  const showGoogle = Boolean(providers?.google || providers?.devSocial);
  const showLine = Boolean(providers?.line || providers?.devSocial);
  const showFacebook = Boolean(providers?.facebook || providers?.devSocial);

  return (
    <div className="finora-home-stage">
      <section className="panel" style={{ maxWidth: 480, margin: "24px auto" }}>
        <div className="finora-kpi-header-title-row" style={{ marginBottom: 8 }}>
          <h2 className="finora-kpi-header-title">{t("เข้าสู่ระบบ ArenaScore", "Sign In to ArenaScore")}</h2>
          <span className="finora-live-badge">FIBA 2026</span>
        </div>
        <p className="finora-kpi-header-sub" style={{ marginBottom: 18 }}>
          {t(
            "เข้าสู่ระบบสำหรับผู้ดูแลระบบ กรรมการประจำโต๊ะ โค้ช และนักกีฬา",
            "Sign in for administrators, table officials, coaches, and athletes."
          )}
        </p>

        {currentUser ? (
          <div className="finora-kpi-card" style={{ marginBottom: 16 }}>
            <strong>
              {t("เข้าสู่ระบบอยู่แล้วในชื่อ", "Signed in as")}: {currentUser.displayName || currentUser.email}
            </strong>
            <div className="button-row" style={{ marginTop: 10 }}>
              <a className="finora-header-cta is-primary tactile-btn" href="/profile">
                {t("ไปที่โปรไฟล์ของฉัน", "Open My Profile")}
              </a>
              {currentUser.role === "ADMIN" || currentUser.role === "SUPER_ADMIN" ? (
                <a className="finora-header-cta is-secondary tactile-btn" href="/admin">
                  {t("เปิดหน้าแอดมิน", "Open Admin")}
                </a>
              ) : null}
            </div>
          </div>
        ) : null}

        <form onSubmit={onSubmit} className="form-grid" style={{ display: "grid", gap: 12 }}>
          <label>
            <span className="finora-kpi-sub">{t("อีเมลหรือชื่อผู้ใช้", "Email")}</span>
            <input
              type="email"
              required
              autoComplete="username"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="name@example.com"
            />
          </label>
          <label>
            <span className="finora-kpi-sub">{t("รหัสผ่าน", "Password")}</span>
            <input
              type="password"
              required
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
            />
          </label>
          {error ? <p className="error">{error}</p> : null}
          <button
            type="submit"
            className="finora-header-cta is-primary tactile-btn"
            disabled={submitting}
            style={{ justifyContent: "center" }}
          >
            {submitting ? t("กำลังเข้าสู่ระบบ...", "Signing in...") : t("เข้าสู่ระบบ", "Sign In")}
          </button>
        </form>

        {showGoogle || showLine || showFacebook ? (
          <div style={{ marginTop: 20, paddingTop: 16, borderTop: "1px dashed rgba(255,255,255,0.14)" }}>
            <p className="finora-kpi-sub" style={{ marginBottom: 10 }}>
              {t("หรือเข้าสู่ระบบด่วนด้วยบัญชีโซเชียล", "Or continue with social account")}
            </p>
            <div style={{ display: "grid", gap: 8 }}>
              {showGoogle ? (
                <a
                  className="finora-header-cta is-secondary tactile-btn"
                  href={`${getDefaultApiBaseUrl()}/auth/google`}
                  style={{ justifyContent: "center" }}
                >
                  <span>🔵 {t("ดำเนินการต่อด้วย Google", "Continue with Google")}</span>
                </a>
              ) : null}
              {showLine ? (
                <a
                  className="finora-header-cta is-secondary tactile-btn"
                  href={`${getDefaultApiBaseUrl()}/auth/line`}
                  style={{ justifyContent: "center" }}
                >
                  <span>🟢 {t("ดำเนินการต่อด้วย LINE", "Continue with LINE")}</span>
                </a>
              ) : null}
              {showFacebook ? (
                <a
                  className="finora-header-cta is-secondary tactile-btn"
                  href={`${getDefaultApiBaseUrl()}/auth/facebook`}
                  style={{ justifyContent: "center" }}
                >
                  <span>🔷 {t("ดำเนินการต่อด้วย Facebook", "Continue with Facebook")}</span>
                </a>
              ) : null}
            </div>
          </div>
        ) : null}
      </section>
    </div>
  );
}
