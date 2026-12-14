import { useEffect, useState } from "react";
import type {
  CourtOperationsCourtItem,
  CourtOperationsResponse,
  TournamentSummary
} from "@basket-scoreboard/api-contracts";
import type { ApiClient } from "../lib/apiClient";

type AdminCourtOperationsPageProps = {
  api: ApiClient;
  navigate: (path: string) => void;
};

export function AdminCourtOperationsPage({ api, navigate }: AdminCourtOperationsPageProps) {
  const [tournaments, setTournaments] = useState<TournamentSummary[]>([]);
  const [selectedTournamentId, setSelectedTournamentId] = useState("");
  const [overview, setOverview] = useState<CourtOperationsResponse | null>(null);
  const [assignCourtByMatchId, setAssignCourtByMatchId] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [message, setMessage] = useState<{ tone: "success" | "error"; text: string } | null>(null);

  async function loadOverview(tournamentId: string) {
    setLoading(true);
    try {
      const [nextOverview, nextTournaments] = await Promise.all([
        api.getCourtOperations(tournamentId || undefined),
        api.getTournaments()
      ]);
      setOverview(nextOverview);
      setTournaments(nextTournaments);
    } catch (error) {
      setMessage({
        tone: "error",
        text: error instanceof Error ? error.message : "Failed to load court operations."
      });
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadOverview(selectedTournamentId);
  }, [api, selectedTournamentId]);

  const activeCourtOptions = (overview?.venues ?? []).flatMap((venue) =>
    venue.courts
      .filter((court) => court.active)
      .map((court) => ({
        courtId: court.courtId,
        label: `${venue.name} / ${court.label}`
      }))
  );

  async function handleToggleCourt(court: CourtOperationsCourtItem) {
    setBusyKey(`court:${court.courtId}`);
    setMessage(null);
    try {
      await api.updateCourt(court.courtId, {
        active: !court.active,
        reason: court.active ? "Court marked inactive from Court Operations Dashboard" : "Court reactivated from Court Operations Dashboard"
      });
      await loadOverview(selectedTournamentId);
      setMessage({
        tone: "success",
        text: court.active ? `Court ${court.label} marked inactive.` : `Court ${court.label} reactivated.`
      });
    } catch (error) {
      setMessage({
        tone: "error",
        text: error instanceof Error ? error.message : "Unable to update court status."
      });
    } finally {
      setBusyKey(null);
    }
  }

  async function handleAssignCourt(matchId: string) {
    const courtId = assignCourtByMatchId[matchId];
    if (!courtId) return;
    setBusyKey(`assign:${matchId}`);
    setMessage(null);
    try {
      await api.updateMatchSchedule(matchId, {
        courtId,
        reason: "Assigned court from Court Operations Dashboard"
      });
      await loadOverview(selectedTournamentId);
      setMessage({ tone: "success", text: "Match court assignment updated." });
    } catch (error) {
      setMessage({
        tone: "error",
        text: error instanceof Error ? error.message : "Unable to assign court."
      });
    } finally {
      setBusyKey(null);
    }
  }

  return (
    <section className="panel stack" aria-label="Court Operations Dashboard">
      <div className="page-header">
        <div>
          <h1>Court Operations Dashboard</h1>
          <p className="muted">Multi-court readiness, live/upcoming match timeline, conflict visibility, and display status.</p>
        </div>
        <div className="button-row">
          <label>
            Tournament Filter
            <select
              aria-label="Filter court operations by tournament"
              value={selectedTournamentId}
              onChange={(event) => setSelectedTournamentId(event.target.value)}
            >
              <option value="">All tournaments</option>
              {tournaments.map((tournament) => (
                <option key={tournament.tournamentId} value={tournament.tournamentId}>
                  {tournament.name}
                </option>
              ))}
            </select>
          </label>
          <button type="button" className="secondary" disabled={loading} onClick={() => void loadOverview(selectedTournamentId)}>
            Refresh
          </button>
        </div>
      </div>

      {message ? (
        <p className={message.tone === "error" ? "error-box" : "success-box"} role="status">
          {message.text}
        </p>
      ) : null}

      {overview ? (
        <dl className="state-strip" aria-label="Court operations summary">
          <div><dt>Venues</dt><dd>{overview.summary.venueCount}</dd></div>
          <div><dt>Courts</dt><dd>{overview.summary.courtCount}</dd></div>
          <div><dt>Active Courts</dt><dd>{overview.summary.activeCourtCount}</dd></div>
          <div><dt>Live Courts</dt><dd>{overview.summary.liveCourtCount}</dd></div>
          <div><dt>Conflicts</dt><dd>{overview.summary.conflictCount}</dd></div>
          <div><dt>Unassigned Matches</dt><dd>{overview.summary.unassignedMatchCount}</dd></div>
        </dl>
      ) : null}

      {loading && !overview ? <p>Loading court operations...</p> : null}

      {overview?.venues.map((venue) => (
        <section key={venue.venueId} className="inline-panel stack" aria-label={`Venue ${venue.name}`}>
          <div className="page-header">
            <div>
              <h2>{venue.name}</h2>
              {venue.address ? <p className="muted">{venue.address}</p> : null}
            </div>
            <span className="badge">{venue.courts.length} courts</span>
          </div>
          {venue.courts.length === 0 ? (
            <p className="muted">No courts configured for this venue yet.</p>
          ) : (
            <div className="stack">
              {venue.courts.map((court) => (
                <article key={court.courtId} className="panel stack" aria-label={`Court ${court.label}`}>
                  <div className="page-header">
                    <div>
                      <h3>{court.displayName ?? court.label}</h3>
                      <p className="muted">Status: <strong>{court.status}</strong> · Conflicts: {court.conflictCount}</p>
                    </div>
                    <button
                      type="button"
                      className="secondary"
                      disabled={busyKey === `court:${court.courtId}` || Boolean(court.liveMatch && court.active)}
                      onClick={() => void handleToggleCourt(court)}
                    >
                      {court.active ? "Mark Inactive" : "Reactivate Court"}
                    </button>
                  </div>

                  {court.liveMatch ? (
                    <div className="inline-panel">
                      <p>
                        <strong>LIVE:</strong> {court.liveMatch.homeTeamName} ({court.liveMatch.homeScore}) vs {court.liveMatch.awayTeamName} ({court.liveMatch.awayScore})
                      </p>
                      <div className="button-row">
                        <a
                          className="button-link secondary"
                          href={court.liveMatch.operations?.operatorScoreUrl ?? `/operator/matches/${encodeURIComponent(court.liveMatch.matchId)}/score`}
                          onClick={(event) => {
                            event.preventDefault();
                            navigate(court.liveMatch!.operations?.operatorScoreUrl ?? `/operator/matches/${encodeURIComponent(court.liveMatch!.matchId)}/score`);
                          }}
                        >
                          Open Score Control
                        </a>
                        <a
                          className="button-link secondary"
                          href={court.liveMatch.operations?.officialsUrl ?? `/admin/matches/${encodeURIComponent(court.liveMatch.matchId)}/officials`}
                          onClick={(event) => {
                            event.preventDefault();
                            navigate(court.liveMatch!.operations?.officialsUrl ?? `/admin/matches/${encodeURIComponent(court.liveMatch!.matchId)}/officials`);
                          }}
                        >
                          Officials
                        </a>
                      </div>
                    </div>
                  ) : null}

                  {court.upcomingMatches.length > 0 ? (
                    <div className="stack">
                      <h4>Upcoming Timeline ({court.upcomingMatches.length})</h4>
                      {court.upcomingMatches.map((match) => (
                        <div key={match.matchId} className="inline-panel">
                          <p>
                            <strong>{match.homeTeamName} vs {match.awayTeamName}</strong> · {match.scheduledAt ?? "Unscheduled"} · {match.status}
                            {(match.conflicts?.length ?? 0) > 0 ? ` · ${match.conflicts!.length} conflict(s)` : ""}
                          </p>
                          <div className="button-row">
                            <a
                              className="button-link secondary"
                              href={match.operations?.officialsUrl ?? `/admin/matches/${encodeURIComponent(match.matchId)}/officials`}
                              onClick={(event) => {
                                event.preventDefault();
                                navigate(match.operations?.officialsUrl ?? `/admin/matches/${encodeURIComponent(match.matchId)}/officials`);
                              }}
                            >
                              Officials
                            </a>
                            <a
                              className="button-link secondary"
                              href={match.operations?.lineupUrl ?? `/admin/matches/${encodeURIComponent(match.matchId)}/lineup`}
                              onClick={(event) => {
                                event.preventDefault();
                                navigate(match.operations?.lineupUrl ?? `/admin/matches/${encodeURIComponent(match.matchId)}/lineup`);
                              }}
                            >
                              Lineup
                            </a>
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : !court.liveMatch ? (
                    <p className="muted">No active or upcoming matches assigned to this court.</p>
                  ) : null}
                </article>
              ))}
            </div>
          )}
        </section>
      ))}

      {overview && overview.unassignedMatches.length > 0 ? (
        <section className="inline-panel stack" aria-label="Unassigned court matches">
          <h2>Unassigned Court Matches ({overview.unassignedMatches.length})</h2>
          {overview.unassignedMatches.map((match) => (
            <div key={match.matchId} className="inline-panel">
              <p>
                <strong>{match.homeTeamName} vs {match.awayTeamName}</strong> · {match.scheduledAt ?? "Unscheduled"} · {match.status}
              </p>
              <div className="button-row">
                <select
                  aria-label={`Assign court for ${match.homeTeamName} vs ${match.awayTeamName}`}
                  value={assignCourtByMatchId[match.matchId] ?? ""}
                  onChange={(event) => setAssignCourtByMatchId((prev) => ({ ...prev, [match.matchId]: event.target.value }))}
                >
                  <option value="">Choose active court</option>
                  {activeCourtOptions.map((option) => (
                    <option key={option.courtId} value={option.courtId}>{option.label}</option>
                  ))}
                </select>
                <button
                  type="button"
                  disabled={!assignCourtByMatchId[match.matchId] || busyKey === `assign:${match.matchId}`}
                  onClick={() => void handleAssignCourt(match.matchId)}
                >
                  {busyKey === `assign:${match.matchId}` ? "Assigning..." : "Assign Court"}
                </button>
              </div>
            </div>
          ))}
        </section>
      ) : null}

      {overview ? (
        <section className="inline-panel stack" aria-label="Display screens health">
          <div className="page-header">
            <div>
              <h2>Display Screens Status</h2>
              <p className="muted">Authoritative screen configuration. Hardware heartbeat is honestly reported as NOT_INSTRUMENTED.</p>
            </div>
            <a
              className="button-link secondary"
              href="/admin/display-screens"
              onClick={(event) => {
                event.preventDefault();
                navigate("/admin/display-screens");
              }}
            >
              Manage Display Screens
            </a>
          </div>
          {overview.displayScreens.length === 0 ? (
            <p className="muted">No display screens configured.</p>
          ) : (
            overview.displayScreens.map((screen) => (
              <div key={screen.screenId} className="inline-panel">
                <strong>{screen.displayName}</strong> ({screen.screenSlug}) · Active Scene: {screen.activeSceneName ?? "None"} · Heartbeat: <code>{screen.heartbeatStatus}</code>
              </div>
            ))
          )}
        </section>
      ) : null}
    </section>
  );
}
