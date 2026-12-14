import React, { useCallback, useEffect, useState, type FormEvent } from "react";
import type { AdminTournamentOverviewResponse } from "@basket-scoreboard/api-contracts";
import { useCurrentUser } from "../auth/AuthProvider";
import { getDefaultApiBaseUrl } from "../lib/apiClient";

export function AdminTournamentDashboardPanel({
  onStatusUpdated
}: {
  onStatusUpdated?: () => void;
}) {
  const { currentUser, state } = useCurrentUser();
  const csrfToken = state.csrfToken ?? currentUser?.csrfToken;
  const [overview, setOverview] = useState<AdminTournamentOverviewResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [selectedTournamentId, setSelectedTournamentId] = useState("");
  const [nextStatus, setNextStatus] = useState<"DRAFT" | "ACTIVE" | "COMPLETED" | "ARCHIVED">("ACTIVE");
  const [reason, setReason] = useState("");
  const [saving, setSaving] = useState(false);
  const [actionMsg, setActionMsg] = useState<string | null>(null);

  const loadOverview = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`${getDefaultApiBaseUrl()}/admin/tournaments/overview`, {
        credentials: "include"
      });
      if (!res.ok) {
        setError("Could not load admin tournament overview.");
        return;
      }
      const json = (await res.json()) as { data?: AdminTournamentOverviewResponse };
      if (json.data) {
        setOverview(json.data);
        if (!selectedTournamentId && json.data.tournaments[0]) {
          setSelectedTournamentId(json.data.tournaments[0].tournamentId);
        }
      }
    } catch {
      setError("Network error loading tournament overview.");
    } finally {
      setLoading(false);
    }
  }, [selectedTournamentId]);

  useEffect(() => {
    void loadOverview();
  }, [loadOverview]);

  async function onSubmitStatus(event: FormEvent) {
    event.preventDefault();
    setActionMsg(null);
    if (!selectedTournamentId || reason.trim().length < 3) {
      setActionMsg("Select a tournament and enter an audit reason (min 3 characters).");
      return;
    }

    setSaving(true);
    try {
      const headers: Record<string, string> = { "content-type": "application/json" };
      if (csrfToken) headers["x-csrf-token"] = csrfToken;

      const res = await fetch(
        `${getDefaultApiBaseUrl()}/admin/tournaments/${encodeURIComponent(selectedTournamentId)}/status`,
        {
          method: "PATCH",
          credentials: "include",
          headers,
          body: JSON.stringify({ status: nextStatus, reason: reason.trim() })
        }
      );
      if (!res.ok) {
        setActionMsg("Failed to update tournament status.");
        return;
      }
      setReason("");
      setActionMsg(`Tournament status updated to ${nextStatus} and logged in audit trail.`);
      await loadOverview();
      onStatusUpdated?.();
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="finora-kpi-section" aria-label="Admin Tournament Overview">
      <div className="finora-kpi-header">
        <div>
          <div className="finora-kpi-header-title-row">
            <h2 className="finora-kpi-header-title">Admin Tournament Operations</h2>
            <span className="finora-live-badge">RM-13 GUARDED</span>
          </div>
          <p className="finora-kpi-header-sub">
            Unified setup readiness, module access, guarded status transitions, and recent audit activity.
          </p>
        </div>
        <div className="finora-kpi-header-actions">
          <a className="finora-header-cta is-secondary tactile-btn" href="/admin/matches">
            Matches
          </a>
          <a className="finora-header-cta is-secondary tactile-btn" href="/admin/courts">
            Courts
          </a>
          <a className="finora-header-cta is-secondary tactile-btn" href="/admin/display-screens">
            Displays
          </a>
          <a className="finora-header-cta is-primary tactile-btn" href="/finance">
            Finance
          </a>
        </div>
      </div>

      {loading && !overview ? (
        <p className="finora-kpi-sub">Loading admin tournament metrics...</p>
      ) : error ? (
        <p className="error">{error}</p>
      ) : overview ? (
        <>
          <div className="finora-kpi-grid">
            <article className="finora-kpi-card">
              <span className="finora-kpi-label">Tournaments</span>
              <p className="finora-kpi-value tone-emerald">{overview.metrics.totalTournaments}</p>
              <p className="finora-kpi-sub">
                Active {overview.metrics.activeTournaments} · Draft {overview.metrics.draftTournaments} · Completed {overview.metrics.completedTournaments}
              </p>
            </article>
            <article className="finora-kpi-card">
              <span className="finora-kpi-label">Matches</span>
              <p className="finora-kpi-value tone-cyan">{overview.metrics.totalMatches}</p>
              <p className="finora-kpi-sub">
                Live {overview.metrics.liveMatches} · Scheduled {overview.metrics.scheduledMatches} · Finished {overview.metrics.finishedMatches}
              </p>
            </article>
            <article className="finora-kpi-card">
              <span className="finora-kpi-label">Teams</span>
              <p className="finora-kpi-value">{overview.metrics.totalTeams}</p>
              <p className="finora-kpi-sub">Registered competition teams</p>
            </article>
            <article className="finora-kpi-card">
              <span className="finora-kpi-label">Venues & Courts</span>
              <p className="finora-kpi-value tone-sky">
                {overview.metrics.totalVenues} / {overview.metrics.totalCourts}
              </p>
              <p className="finora-kpi-sub">Configured venues & active courts</p>
            </article>
          </div>

          {overview.tournaments.length > 0 ? (
            <div className="panel" style={{ marginTop: 16 }}>
              <h3>Guarded Tournament Status Transition</h3>
              <form onSubmit={onSubmitStatus} className="form-grid" style={{ maxWidth: 560 }}>
                <select
                  value={selectedTournamentId}
                  onChange={(e) => setSelectedTournamentId(e.target.value)}
                >
                  {overview.tournaments.map((t) => (
                    <option key={t.tournamentId} value={t.tournamentId}>
                      {t.name} ({t.status})
                    </option>
                  ))}
                </select>
                <select
                  value={nextStatus}
                  onChange={(e) =>
                    setNextStatus(e.target.value as "DRAFT" | "ACTIVE" | "COMPLETED" | "ARCHIVED")
                  }
                >
                  <option value="DRAFT">DRAFT</option>
                  <option value="ACTIVE">ACTIVE</option>
                  <option value="COMPLETED">COMPLETED</option>
                  <option value="ARCHIVED">ARCHIVED</option>
                </select>
                <input
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  placeholder="Audit reason (required, min 3 chars)"
                  required
                  minLength={3}
                />
                <button
                  type="submit"
                  className="finora-header-cta is-primary tactile-btn"
                  disabled={saving}
                >
                  {saving ? "Updating..." : "Update Status (Audited)"}
                </button>
                {actionMsg ? <p className="finora-kpi-sub">{actionMsg}</p> : null}
              </form>
            </div>
          ) : null}

          <div className="panel" style={{ marginTop: 16 }}>
            <h3>Recent Tournament & Operations Audit Activity</h3>
            {overview.recentAuditActivity.length === 0 ? (
              <p className="finora-kpi-sub">No recent audit records yet.</p>
            ) : (
              <div className="table-scroll">
                <table>
                  <thead>
                    <tr>
                      <th>Time</th>
                      <th>Entity</th>
                      <th>Action</th>
                      <th>Role</th>
                      <th>Reason</th>
                    </tr>
                  </thead>
                  <tbody>
                    {overview.recentAuditActivity.map((row) => (
                      <tr key={row.auditId}>
                        <td>{new Date(row.createdAt).toLocaleString()}</td>
                        <td>{row.entityType}</td>
                        <td><code>{row.action}</code></td>
                        <td>{row.actorRole ?? "-"}</td>
                        <td>{row.reason ?? "-"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      ) : null}
    </section>
  );
}
