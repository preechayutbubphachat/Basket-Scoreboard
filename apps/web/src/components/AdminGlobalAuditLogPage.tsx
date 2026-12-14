import React, { useCallback, useEffect, useState } from "react";
import type { GlobalAuditLogResponse } from "@basket-scoreboard/api-contracts";
import { getDefaultApiBaseUrl } from "../lib/apiClient";

export function AdminGlobalAuditLogPage() {
  const [data, setData] = useState<GlobalAuditLogResponse | null>(null);
  const [entityType, setEntityType] = useState("");
  const [actorRole, setActorRole] = useState("");
  const [hasReason, setHasReason] = useState<"" | "true" | "false">("");
  const [search, setSearch] = useState("");
  const [offset, setOffset] = useState(0);
  const limit = 50;
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const buildQueryString = useCallback(
    (overrideOffset?: number) => {
      const params = new URLSearchParams();
      if (entityType) params.set("entityType", entityType);
      if (actorRole) params.set("actorRole", actorRole);
      if (hasReason) params.set("hasReason", hasReason);
      if (search.trim()) params.set("search", search.trim());
      params.set("limit", String(limit));
      params.set("offset", String(overrideOffset ?? offset));
      return params.toString();
    },
    [entityType, actorRole, hasReason, search, offset]
  );

  const loadLogs = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`${getDefaultApiBaseUrl()}/admin/audit-logs?${buildQueryString()}`, {
        credentials: "include"
      });
      if (!res.ok) {
        setError("Could not load global audit logs.");
        return;
      }
      const json = (await res.json()) as { data?: GlobalAuditLogResponse };
      setData(json.data ?? null);
    } catch {
      setError("Network error loading global audit logs.");
    } finally {
      setLoading(false);
    }
  }, [buildQueryString]);

  useEffect(() => {
    void loadLogs();
  }, [loadLogs]);

  const exportUrl = `${getDefaultApiBaseUrl()}/admin/audit-logs/export.csv?${buildQueryString(0)}`;

  return (
    <div className="finora-home-stage">
      <div className="zenyvo-home-container">
        <div className="finora-kpi-header">
          <div>
            <div className="finora-kpi-header-title-row">
              <h2 className="finora-kpi-header-title">Global Audit Log & Forensic Search</h2>
              <span className="finora-live-badge">RM-15 READ-ONLY</span>
            </div>
            <p className="finora-kpi-header-sub">
              Cross-entity append-only audit trail with filterable search, match replay links, and authorized CSV export.
            </p>
          </div>
          <div className="finora-kpi-header-actions">
            <a className="finora-header-cta is-secondary tactile-btn" href="/admin/tournaments">
              Tournaments
            </a>
            <a className="finora-header-cta is-primary tactile-btn" href={exportUrl}>
              Export Audit CSV
            </a>
          </div>
        </div>

        {data ? (
          <section className="finora-kpi-section">
            <div className="finora-kpi-grid">
              <article className="finora-kpi-card">
                <span className="finora-kpi-label">Total Matching Logs</span>
                <p className="finora-kpi-value tone-emerald">{data.totalCount}</p>
              </article>
              <article className="finora-kpi-card">
                <span className="finora-kpi-label">Page Rows</span>
                <p className="finora-kpi-value">{data.summary.totalRows}</p>
              </article>
              <article className="finora-kpi-card">
                <span className="finora-kpi-label">Correction Actions</span>
                <p className="finora-kpi-value tone-cyan">{data.summary.correctionActionCount}</p>
              </article>
              <article className="finora-kpi-card">
                <span className="finora-kpi-label">With Recorded Reason</span>
                <p className="finora-kpi-value tone-sky">{data.summary.withReasonCount}</p>
              </article>
            </div>
          </section>
        ) : null}

        <section className="panel">
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))", gap: 10, marginBottom: 16 }}>
            <select
              aria-label="Entity type filter"
              value={entityType}
              onChange={(e) => {
                setOffset(0);
                setEntityType(e.target.value);
              }}
            >
              <option value="">All Entities</option>
              <option value="match">match</option>
              <option value="tournament">tournament</option>
              <option value="court">court</option>
              <option value="rule_profile">rule_profile</option>
            </select>

            <select
              aria-label="Actor role filter"
              value={actorRole}
              onChange={(e) => {
                setOffset(0);
                setActorRole(e.target.value);
              }}
            >
              <option value="">All Roles</option>
              <option value="SUPER_ADMIN">SUPER_ADMIN</option>
              <option value="ADMIN">ADMIN</option>
              <option value="REFEREE">REFEREE</option>
              <option value="SCORER">SCORER</option>
            </select>

            <select
              aria-label="Reason filter"
              value={hasReason}
              onChange={(e) => {
                setOffset(0);
                setHasReason(e.target.value as "" | "true" | "false");
              }}
            >
              <option value="">Any Reason</option>
              <option value="true">Has Reason</option>
              <option value="false">Missing Reason</option>
            </select>

            <input
              type="search"
              placeholder="Search action, reason, entity ID..."
              value={search}
              onChange={(e) => {
                setOffset(0);
                setSearch(e.target.value);
              }}
            />
          </div>

          {loading && !data ? (
            <p className="finora-kpi-sub">Loading global audit logs...</p>
          ) : error ? (
            <p className="error">{error}</p>
          ) : !data || data.rows.length === 0 ? (
            <p className="finora-kpi-sub">No audit log entries match the current filters.</p>
          ) : (
            <>
              <div className="table-scroll">
                <table>
                  <thead>
                    <tr>
                      <th>Time</th>
                      <th>Entity</th>
                      <th>Action</th>
                      <th>Role</th>
                      <th>Seq</th>
                      <th>Reason</th>
                      <th>Links</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.rows.map((row) => (
                      <tr key={row.auditId}>
                        <td>{new Date(row.createdAt).toLocaleString()}</td>
                        <td>
                          <strong>{row.entityType}</strong>
                          <div className="finora-kpi-sub">{row.entityId}</div>
                        </td>
                        <td><code>{row.action}</code></td>
                        <td>{row.actorRole}</td>
                        <td>{row.eventSeq ?? "-"}</td>
                        <td>{row.reason ?? "-"}</td>
                        <td>
                          {row.entityType === "match" ? (
                            <a href={`/admin/matches/${encodeURIComponent(row.entityId)}/replay`}>
                              Replay
                            </a>
                          ) : (
                            "-"
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="button-row" style={{ marginTop: 14, display: "flex", gap: 8 }}>
                <button
                  type="button"
                  className="finora-header-cta is-secondary tactile-btn"
                  disabled={offset === 0}
                  onClick={() => setOffset((prev) => Math.max(0, prev - limit))}
                >
                  Previous
                </button>
                <button
                  type="button"
                  className="finora-header-cta is-secondary tactile-btn"
                  disabled={offset + limit >= data.totalCount}
                  onClick={() => setOffset((prev) => prev + limit)}
                >
                  Next
                </button>
              </div>
            </>
          )}
        </section>
      </div>
    </div>
  );
}
