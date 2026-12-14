import React, { useCallback, useEffect, useState, type FormEvent } from "react";
import type { RuleProfileSourceStatus, RuleProfileSummary } from "@basket-scoreboard/api-contracts";
import { useCurrentUser } from "../auth/AuthProvider";
import { getDefaultApiBaseUrl } from "../lib/apiClient";

export function AdminRuleProfilesPage() {
  const { currentUser, state } = useCurrentUser();
  const csrfToken = state.csrfToken ?? currentUser?.csrfToken;
  const [profiles, setProfiles] = useState<RuleProfileSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [profileId, setProfileId] = useState("");
  const [version, setVersion] = useState("1.0");
  const [displayName, setDisplayName] = useState("");
  const [sourceStatus, setSourceStatus] = useState<RuleProfileSourceStatus>("NEEDS_SOURCE");
  const [sourceReference, setSourceReference] = useState("");
  const [periodCount, setPeriodCount] = useState("4");
  const [periodSeconds, setPeriodSeconds] = useState("600");
  const [shotClockSeconds, setShotClockSeconds] = useState("24");
  const [personalFoulLimit, setPersonalFoulLimit] = useState("5");
  const [reason, setReason] = useState("");
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const loadProfiles = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`${getDefaultApiBaseUrl()}/admin/rule-profiles`, {
        credentials: "include"
      });
      if (!res.ok) {
        setError("Could not load rule profiles.");
        return;
      }
      const json = (await res.json()) as { data?: { profiles?: RuleProfileSummary[] } };
      setProfiles(json.data?.profiles ?? []);
    } catch {
      setError("Network error loading rule profiles.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadProfiles();
  }, [loadProfiles]);

  async function onCreateProfile(event: FormEvent) {
    event.preventDefault();
    setNotice(null);
    setSaving(true);
    try {
      const headers: Record<string, string> = { "content-type": "application/json" };
      if (csrfToken) headers["x-csrf-token"] = csrfToken;

      const res = await fetch(`${getDefaultApiBaseUrl()}/admin/rule-profiles`, {
        method: "POST",
        credentials: "include",
        headers,
        body: JSON.stringify({
          profileId: profileId.trim().toUpperCase(),
          version: version.trim(),
          displayName: displayName.trim(),
          sourceStatus,
          sourceReference: sourceReference.trim() || null,
          periodCount: Number(periodCount),
          periodSeconds: Number(periodSeconds),
          shotClockSeconds: Number(shotClockSeconds),
          personalFoulLimit: personalFoulLimit.trim() === "" ? null : Number(personalFoulLimit),
          reason: reason.trim()
        })
      });

      if (!res.ok) {
        const body = (await res.json().catch(() => null)) as { error?: { message?: string } } | null;
        setNotice(body?.error?.message ?? "Failed to create rule profile.");
        return;
      }

      setProfileId("");
      setDisplayName("");
      setSourceReference("");
      setReason("");
      setNotice("New versioned rule profile created and recorded in audit log.");
      await loadProfiles();
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="finora-home-stage">
      <div className="zenyvo-home-container">
        <div className="finora-kpi-header">
          <div>
            <div className="finora-kpi-header-title-row">
              <h2 className="finora-kpi-header-title">Rule Profile Registry</h2>
              <span className="finora-live-badge">RM-14 SOURCE-BACKED</span>
            </div>
            <p className="finora-kpi-header-sub">
              Versioned, immutable-in-use competition rulesets with explicit NEEDS SOURCE governance.
            </p>
          </div>
          <div className="finora-kpi-header-actions">
            <a className="finora-header-cta is-secondary tactile-btn" href="/admin/tournaments">
              Tournaments
            </a>
            <a className="finora-header-cta is-secondary tactile-btn" href="/admin/matches">
              Matches
            </a>
          </div>
        </div>

        {loading && profiles.length === 0 ? (
          <section className="panel">
            <p className="finora-kpi-sub">Loading rule profiles...</p>
          </section>
        ) : error ? (
          <section className="panel">
            <p className="error">{error}</p>
          </section>
        ) : (
          <section className="finora-kpi-section">
            <div className="finora-kpi-grid">
              {profiles.map((p) => (
                <article key={p.profileId} className="finora-kpi-card">
                  <div className="finora-kpi-card-top">
                    <strong>{p.profileId} (v{p.version})</strong>
                    <span className="finora-live-badge">{p.sourceStatus}</span>
                  </div>
                  <p style={{ margin: "6px 0" }}>{p.displayName}</p>
                  <p className="finora-kpi-sub">
                    {p.periodCount} periods · {Math.round(p.periodSeconds / 60)}m · {p.shotClockSeconds}s shot clock ·{" "}
                    {p.personalFoulLimit === null ? "No personal foul limit" : `${p.personalFoulLimit} fouls`}
                  </p>
                  <p className="finora-kpi-sub">
                    In use by {p.inUseMatchCount} matches · {p.immutable ? "LOCKED (Immutable)" : "Editable"}
                  </p>
                  {p.needsSourceNotices.map((msg) => (
                    <p key={msg} className="finora-kpi-sub" style={{ color: "#fbbf24" }}>
                      {msg}
                    </p>
                  ))}
                </article>
              ))}
            </div>
          </section>
        )}

        <section className="panel">
          <h3>Create New Versioned Rule Profile</h3>
          <form onSubmit={onCreateProfile} className="form-grid" style={{ maxWidth: 560 }}>
            <input
              placeholder="Profile ID (e.g. LOCAL_U18_V2)"
              value={profileId}
              onChange={(e) => setProfileId(e.target.value)}
              required
            />
            <input
              placeholder="Version (e.g. 2.0)"
              value={version}
              onChange={(e) => setVersion(e.target.value)}
              required
            />
            <input
              placeholder="Display Name"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              required
            />
            <select
              value={sourceStatus}
              onChange={(e) => setSourceStatus(e.target.value as RuleProfileSourceStatus)}
            >
              <option value="NEEDS_SOURCE">NEEDS_SOURCE — Governing document pending</option>
              <option value="LOCAL_TRIAL_ONLY">LOCAL_TRIAL_ONLY — Local non-governing trial</option>
              <option value="SOURCE_VERIFIED">SOURCE_VERIFIED — Verified against official source</option>
            </select>
            <input
              placeholder="Source Reference Document (optional)"
              value={sourceReference}
              onChange={(e) => setSourceReference(e.target.value)}
            />
            <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 8 }}>
              <input type="number" min={1} max={12} value={periodCount} onChange={(e) => setPeriodCount(e.target.value)} placeholder="Periods" />
              <input type="number" min={60} max={3600} value={periodSeconds} onChange={(e) => setPeriodSeconds(e.target.value)} placeholder="Period sec" />
              <input type="number" min={5} max={120} value={shotClockSeconds} onChange={(e) => setShotClockSeconds(e.target.value)} placeholder="Shot sec" />
              <input type="number" min={1} max={99} value={personalFoulLimit} onChange={(e) => setPersonalFoulLimit(e.target.value)} placeholder="Foul limit" />
            </div>
            <input
              placeholder="Audit reason (required, min 3 chars)"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              required
              minLength={3}
            />
            <button type="submit" className="finora-header-cta is-primary tactile-btn" disabled={saving}>
              {saving ? "Creating..." : "Create Versioned Profile (Audited)"}
            </button>
            {notice ? <p className="finora-kpi-sub">{notice}</p> : null}
          </form>
        </section>
      </div>
    </div>
  );
}
