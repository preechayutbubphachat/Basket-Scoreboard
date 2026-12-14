import { useEffect, useState } from "react";
import type { PublicMatchSummaryResponse } from "@basket-scoreboard/api-contracts";
import type { ApiClient } from "../lib/apiClient";
import { formatSummaryOutcomeLabel } from "../lib/summaryControl";

type PublicMatchSummaryPageProps = {
  api: ApiClient;
  matchId: string;
  navigate: (path: string) => void;
};

export function PublicMatchSummaryPage({ api, matchId, navigate }: PublicMatchSummaryPageProps) {
  const [summary, setSummary] = useState<PublicMatchSummaryResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [unavailable, setUnavailable] = useState(false);

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      setUnavailable(false);
      try {
        const result = await api.getPublicMatchSummary(matchId);
        if (active) setSummary(result);
      } catch {
        if (active) {
          setSummary(null);
          setUnavailable(true);
        }
      } finally {
        if (active) setLoading(false);
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, [api, matchId]);

  return (
    <section className="panel stack" aria-label="Public Match Summary">
      <div className="page-header">
        <div>
          <h1>Official Match Summary</h1>
          <p className="muted">Published read-only final score and period breakdown.</p>
        </div>
        <div className="button-row">
          <a
            className="button-link secondary"
            href={`/public/scoreboard/${encodeURIComponent(matchId)}`}
            onClick={(event) => {
              event.preventDefault();
              navigate(`/public/scoreboard/${encodeURIComponent(matchId)}`);
            }}
          >
            Public Scoreboard
          </a>
          <a
            className="button-link secondary"
            href="/public/tournaments"
            onClick={(event) => {
              event.preventDefault();
              navigate("/public/tournaments");
            }}
          >
            Public Schedule
          </a>
        </div>
      </div>

      {loading ? <p>Loading official match summary...</p> : null}

      {!loading && (unavailable || !summary) ? (
        <section className="inline-panel" role="status">
          <h2>Summary Unavailable</h2>
          <p className="muted">This match is not finalized yet or has no published summary available.</p>
        </section>
      ) : null}

      {summary ? (
        <>
          <dl className="state-strip">
            <div><dt>Status</dt><dd>{summary.status}</dd></div>
            <div><dt>Outcome</dt><dd>{formatSummaryOutcomeLabel(summary.outcome, summary.home.teamName, summary.away.teamName)}</dd></div>
            <div><dt>Periods</dt><dd>{summary.periodNumber}</dd></div>
          </dl>

          <div className="score-display">
            <div>
              <span>{summary.home.teamName}</span>
              <strong>{summary.home.score}</strong>
            </div>
            <div>
              <span>{summary.away.teamName}</span>
              <strong>{summary.away.score}</strong>
            </div>
          </div>

          {summary.periodBreakdown.length > 0 ? (
            <section className="inline-panel stack" aria-label="Public period score breakdown">
              <h2>Score by Period</h2>
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Team</th>
                    {summary.periodBreakdown.map((period) => (
                      <th key={period.periodNumber}>{period.label}</th>
                    ))}
                    <th>Total</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td>{summary.home.teamName}</td>
                    {summary.periodBreakdown.map((period) => (
                      <td key={period.periodNumber}>{period.homePoints}</td>
                    ))}
                    <td><strong>{summary.home.score}</strong></td>
                  </tr>
                  <tr>
                    <td>{summary.away.teamName}</td>
                    {summary.periodBreakdown.map((period) => (
                      <td key={period.periodNumber}>{period.awayPoints}</td>
                    ))}
                    <td><strong>{summary.away.score}</strong></td>
                  </tr>
                </tbody>
              </table>
            </section>
          ) : null}
        </>
      ) : null}
    </section>
  );
}
