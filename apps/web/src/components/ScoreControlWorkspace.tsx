import React, { useEffect, useRef, useState } from "react";
import {
  ArenaIconBasketball,
  ArenaIconBolt,
  ArenaIconCheck,
  ArenaIconLive,
  ArenaIconSpark
} from "./ArenaIcons";
import { AthleteSilhouetteSvg, SmartMedia } from "./SmartMedia";

export const AUTO_SCORE_HOLD_MS = 1000;

export type ScoreTeamSide = "HOME" | "AWAY";

export type ScoreRuleOptions = {
  scoreOptions: number[];
  starterCount: number;
};

export function resolveScoreRuleOptions(gameType?: string | null): ScoreRuleOptions {
  const normalized = (gameType ?? "").trim().toUpperCase().replace(/\s+/g, "");
  if (normalized === "1V1" || normalized === "1X1") {
    return { scoreOptions: [1, 2], starterCount: 1 };
  }
  if (normalized === "3X3" || normalized === "3V3") {
    return { scoreOptions: [1, 2], starterCount: 3 };
  }
  return { scoreOptions: [1, 2, 3], starterCount: 5 };
}

export type ScoreControlPlayer = {
  playerId: string;
  displayName: string;
  jerseyNumber?: string | null;
  isStarter?: boolean;
  avatarUrl?: string | null;
};

export type ScoreControlRecentEvent = {
  eventId: string;
  seq: number;
  teamSide: ScoreTeamSide;
  points: number;
  playerId?: string | null;
  playerName?: string | null;
  createdAt?: string | null;
};

export type ScoreControlWorkspaceProps = {
  homeTeamName: string;
  awayTeamName: string;
  homeTeamLogoUrl?: string | null;
  awayTeamLogoUrl?: string | null;
  homeScore: number;
  awayScore: number;
  homeFouls?: number;
  awayFouls?: number;
  periodLabel: string;
  matchStatus: string;
  connectionLabel: string;
  syncMessage?: string | null;
  gameType?: string | null;
  controlsEnabled: boolean;
  pendingKey?: string | null;
  homePlayers?: ScoreControlPlayer[];
  awayPlayers?: ScoreControlPlayer[];
  recentEvents?: ScoreControlRecentEvent[];
  initialAutoScore?: Partial<Record<ScoreTeamSide, number>>;
  onScore: (
    teamSide: ScoreTeamSide,
    points: number,
    mode: "manual" | "attributed",
    playerId?: string | null
  ) => void;
  onEditScoreEvent?: (event: ScoreControlRecentEvent, nextPoints: number, nextPlayerId: string | null) => void;
  onVoidScoreEvent?: (event: ScoreControlRecentEvent) => void;
  onToggleStarter?: (teamSide: ScoreTeamSide, playerId: string, currentlyStarter: boolean) => void;
  onReplaceStarter?: (teamSide: ScoreTeamSide, outgoingPlayerId: string, incomingPlayerId: string) => void;
};

function initialsFor(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  const first = parts[0];
  const second = parts[1];
  if (!first) return "PL";
  if (!second) return first.slice(0, 2).toUpperCase();
  return `${first.charAt(0)}${second.charAt(0)}`.toUpperCase();
}

export function ScoreControlWorkspace({
  homeTeamName,
  awayTeamName,
  homeTeamLogoUrl = null,
  awayTeamLogoUrl = null,
  homeScore,
  awayScore,
  homeFouls = 0,
  awayFouls = 0,
  periodLabel,
  matchStatus,
  connectionLabel,
  syncMessage = null,
  gameType,
  controlsEnabled,
  pendingKey = null,
  homePlayers = [],
  awayPlayers = [],
  recentEvents = [],
  initialAutoScore,
  onScore,
  onEditScoreEvent,
  onVoidScoreEvent,
  onToggleStarter,
  onReplaceStarter
}: ScoreControlWorkspaceProps) {
  const { scoreOptions, starterCount } = resolveScoreRuleOptions(gameType);

  const [autoScore, setAutoScore] = useState<Record<ScoreTeamSide, number | null>>({
    HOME: initialAutoScore?.HOME ?? null,
    AWAY: initialAutoScore?.AWAY ?? null
  });
  const [dragState, setDragState] = useState<{ teamSide: ScoreTeamSide; playerId: string } | null>(null);
  const [dragTarget, setDragTarget] = useState<string | null>(null);
  const [editingEvent, setEditingEvent] = useState<ScoreControlRecentEvent | null>(null);
  const [editPoints, setEditPoints] = useState<number>(2);
  const [voidConfirmId, setVoidConfirmId] = useState<string | null>(null);

  const longPressTimerRef = useRef<number | null>(null);
  const longPressTriggeredRef = useRef<boolean>(false);

  const clearLongPressTimer = () => {
    if (longPressTimerRef.current !== null && typeof window !== "undefined") {
      window.clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
  };

  useEffect(() => clearLongPressTimer, []);

  function startLongPress(teamSide: ScoreTeamSide, points: number) {
    if (!controlsEnabled) return;
    clearLongPressTimer();
    longPressTriggeredRef.current = false;
    if (typeof window === "undefined") return;
    longPressTimerRef.current = window.setTimeout(() => {
      longPressTriggeredRef.current = true;
      setAutoScore((prev) => ({ ...prev, [teamSide]: points }));
    }, AUTO_SCORE_HOLD_MS);
  }

  function handleScoreButtonClick(teamSide: ScoreTeamSide, points: number) {
    if (!controlsEnabled) return;
    if (longPressTriggeredRef.current) {
      longPressTriggeredRef.current = false;
      return;
    }
    if (autoScore[teamSide] !== null) {
      setAutoScore((prev) => ({ ...prev, [teamSide]: null }));
    }
    onScore(teamSide, points, "manual", null);
  }

  function renderTeamColumn(teamSide: ScoreTeamSide) {
    const isHome = teamSide === "HOME";
    const teamName = isHome ? homeTeamName : awayTeamName;
    const teamLogoUrl = isHome ? homeTeamLogoUrl : awayTeamLogoUrl;
    const score = isHome ? homeScore : awayScore;
    const fouls = isHome ? homeFouls : awayFouls;
    const players = isHome ? homePlayers : awayPlayers;
    const starters = players.filter((p) => p.isStarter).slice(0, starterCount);
    const bench = players.filter((p) => !p.isStarter);
    const armedPoints = autoScore[teamSide];
    const courtTargetKey = `${teamSide}-court`;

    return (
      <section
        className={`score-workspace__domain score-workspace__domain--${isHome ? "home" : "away"}`}
        aria-label={`${teamSide} score controls`}
      >
        <div className="score-workspace__team-header">
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <div
              className="cc-team-logo-box"
              style={{ width: 40, height: 40, borderRadius: 10, overflow: "hidden", display: "grid", placeItems: "center", flexShrink: 0 }}
            >
              <SmartMedia
                src={teamLogoUrl}
                preset="sm"
                fit="contain"
                alt={teamName}
                width={40}
                height={40}
                fallback={<span className="cc-match-card__avatar">{isHome ? "H" : "A"}</span>}
              />
            </div>
            <div>
              <span className="cc-pill cc-pill--info">{isHome ? "HOME" : "AWAY"}</span>
              <h3 style={{ margin: "4px 0 0" }}>{teamName}</h3>
            </div>
          </div>
          <span className="cc-pill cc-pill--warn">ฟาวล์ทีม {fouls}</span>
        </div>

        <div className="score-workspace__score-block">
          <output aria-label={`${teamName} score`}>{score}</output>
          {armedPoints !== null ? (
            <div className="cc-pill cc-pill--good" role="status">
              <ArenaIconBolt size={13} />
              <span>โหมดกดตัวผู้เล่นเพื่อบวก +{armedPoints} อัตโนมัติ</span>
            </div>
          ) : (
            <span className="finora-kpi-sub" style={{ fontSize: "0.78rem" }}>
              กดสั้น = บวกทันที • กดค้าง 1 วิ = ล็อกโหมดแตะตัวผู้เล่น
            </span>
          )}
        </div>

        <div className="score-workspace__score-actions">
          {scoreOptions.map((pts) => {
            const isArmed = armedPoints === pts;
            const isPending = pendingKey === `${teamSide}-${pts}`;
            return (
              <button
                key={`${teamSide}-pts-${pts}`}
                type="button"
                className="score-workspace__score-action tactile-btn"
                disabled={!controlsEnabled}
                aria-pressed={isArmed}
                data-auto-score-active={isArmed ? "true" : "false"}
                onPointerDown={() => startLongPress(teamSide, pts)}
                onPointerUp={clearLongPressTimer}
                onPointerCancel={clearLongPressTimer}
                onPointerLeave={clearLongPressTimer}
                onClick={() => handleScoreButtonClick(teamSide, pts)}
              >
                {isPending ? `...+${pts}` : `+${pts}`}
              </button>
            );
          })}
        </div>

        {/* Interactive Half-Court & Drag-and-Drop Lineup */}
        <section className="score-lineup-picker" aria-label={`จัดผู้เล่นลงสนาม ${teamName}`}>
          <div className="score-lineup-picker__heading">
            <strong>ตัวจริงในสนาม</strong>
            <small>เลือกหรือวางผู้เล่นให้ครบ {starterCount} คน</small>
          </div>

          <div
            className={`score-court score-lineup-picker__court${dragTarget === courtTargetKey ? " is-drag-over" : ""}`}
            onDragEnter={(e) => {
              if (!dragState || dragState.teamSide !== teamSide) return;
              e.preventDefault();
              setDragTarget(courtTargetKey);
            }}
            onDragOver={(e) => {
              if (!dragState || dragState.teamSide !== teamSide) return;
              e.preventDefault();
              e.dataTransfer.dropEffect = "move";
            }}
            onDragLeave={() => {
              if (dragTarget === courtTargetKey) setDragTarget(null);
            }}
            onDrop={(e) => {
              e.preventDefault();
              setDragTarget(null);
              const incomingId = e.dataTransfer.getData("text/plain") || dragState?.playerId;
              setDragState(null);
              if (incomingId && onToggleStarter) {
                onToggleStarter(teamSide, incomingId, false);
              }
            }}
          >
            <div className="score-court__title">ตำแหน่งตัวจริงในสนาม ({starters.length}/{starterCount})</div>
            <div className="score-lineup-picker__slots">
              {Array.from({ length: starterCount }).map((_, slotIdx) => {
                const starter = starters[slotIdx] ?? null;
                const slotKey = `${teamSide}-slot-${slotIdx}`;
                return (
                  <div key={slotKey} className="score-lineup-picker__slot-unit" style={{ display: "flex", flexDirection: "column", alignItems: "center" }}>
                    <button
                      type="button"
                      className={`score-lineup-picker__slot${starter ? " score-lineup-picker__slot--filled" : ""}${dragTarget === slotKey ? " is-drag-over" : ""}`}
                      disabled={!controlsEnabled && !starter}
                      aria-label={starter ? `#${starter.jerseyNumber || ""} ${starter.displayName}` : `ว่าง (ตำแหน่งที่ ${slotIdx + 1})`}
                      onDragOver={(e) => {
                        if (!dragState || dragState.teamSide !== teamSide) return;
                        e.preventDefault();
                        e.stopPropagation();
                        setDragTarget(slotKey);
                      }}
                      onDragLeave={() => {
                        if (dragTarget === slotKey) setDragTarget(null);
                      }}
                      onDrop={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        setDragTarget(null);
                        const incomingId = e.dataTransfer.getData("text/plain") || dragState?.playerId;
                        setDragState(null);
                        if (!incomingId) return;
                        if (starter && onReplaceStarter) {
                          onReplaceStarter(teamSide, starter.playerId, incomingId);
                        } else if (onToggleStarter) {
                          onToggleStarter(teamSide, incomingId, false);
                        }
                      }}
                      onClick={() => {
                        if (!starter || !controlsEnabled) return;
                        if (armedPoints !== null) {
                          onScore(teamSide, armedPoints, "attributed", starter.playerId);
                        }
                      }}
                    >
                      {starter ? (
                        <span className="cc-avatar-circle" style={{ width: 46, height: 46, position: "relative" }}>
                          <SmartMedia
                            src={starter.avatarUrl}
                            preset="sm"
                            fit="cover"
                            alt={starter.displayName}
                            width={46}
                            height={46}
                            fallback={<AthleteSilhouetteSvg size={22} />}
                          />
                          <b className="cc-avatar-jersey">#{starter.jerseyNumber || initialsFor(starter.displayName)}</b>
                        </span>
                      ) : (
                        <b>+</b>
                      )}
                    </button>
                    <span className="score-lineup-picker__slot-name">
                      {starter ? starter.displayName : "ว่าง"}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="score-lineup-picker__players" aria-label={`ผู้เล่นสำรอง ${teamName}`}>
            {bench.length === 0 ? (
              <span className="finora-kpi-sub" style={{ fontSize: "0.78rem" }}>
                ไม่มีผู้เล่นสำรองเพิ่มเติม
              </span>
            ) : (
              bench.map((player) => (
                <button
                  key={player.playerId}
                  type="button"
                  draggable={controlsEnabled}
                  disabled={!controlsEnabled}
                  className="score-lineup-picker__player-pill tactile-btn"
                  onDragStart={(e) => {
                    e.dataTransfer.setData("text/plain", player.playerId);
                    setDragState({ teamSide, playerId: player.playerId });
                  }}
                  onDragEnd={() => {
                    setDragState(null);
                    setDragTarget(null);
                  }}
                  onClick={() => {
                    if (controlsEnabled && onToggleStarter) {
                      onToggleStarter(teamSide, player.playerId, false);
                    }
                  }}
                >
                  <span className="cc-avatar-circle" style={{ width: 28, height: 28 }}>
                    <SmartMedia
                      src={player.avatarUrl}
                      preset="xs"
                      fit="cover"
                      alt={player.displayName}
                      width={28}
                      height={28}
                      fallback={<AthleteSilhouetteSvg size={16} />}
                    />
                  </span>
                  <b>#{player.jerseyNumber || initialsFor(player.displayName)}</b>
                  <span>{player.displayName}</span>
                </button>
              ))
            )}
          </div>
        </section>
      </section>
    );
  }

  const editingTeamPlayers = editingEvent
    ? editingEvent.teamSide === "HOME"
      ? homePlayers
      : awayPlayers
    : [];

  return (
    <div className="score-workspace">
      <div className="score-workspace__domains">
        {renderTeamColumn("HOME")}

        {/* Center Column: Live Summary + Recent Score Events */}
        <section className="score-workspace__match-summary" aria-label="สรุปคะแนนสดและอีเวนต์ล่าสุด">
          <div className="score-workspace__heading">
            <span className="cc-pill cc-pill--good">
              <ArenaIconLive size={13} />
              <span>สรุปคะแนนสด</span>
            </span>
            <span className="cc-pill cc-pill--info">{periodLabel}</span>
          </div>

          <div className="score-workspace__match-score" aria-label="Live score total">
            {homeScore} - {awayScore}
          </div>

          <div style={{ display: "flex", justifyContent: "center", gap: 8, flexWrap: "wrap", marginBottom: 6 }}>
            <span className="cc-pill cc-pill--info">{matchStatus}</span>
            <span className="cc-pill cc-pill--good">{connectionLabel}</span>
          </div>

          <div className="cc-sync-slot" aria-live="polite" style={{ minHeight: 28, display: "flex", alignItems: "center", justifyContent: "center", marginBottom: 8 }}>
            {syncMessage ? (
              <span className="cc-sync-pill" role="status">
                {syncMessage}
              </span>
            ) : null}
          </div>

          <section className="score-workspace__recent-events" aria-label="อีเวนต์ล่าสุด">
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
              <strong style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
                <ArenaIconSpark size={15} />
                <span>อีเวนต์ล่าสุด</span>
              </strong>
              <span className="cc-pill cc-pill--info">{recentEvents.length}</span>
            </div>

            {recentEvents.length === 0 ? (
              <p className="finora-kpi-sub" style={{ textAlign: "center", margin: "12px 0" }}>
                ยังไม่มีประวัติการทำคะแนนในนัดนี้
              </p>
            ) : (
              <ol style={{ listStyle: "none", margin: 0, padding: 0, display: "grid", gap: 8 }}>
                {recentEvents.slice(0, 10).map((evt, idx) => {
                  const teamLabel = evt.teamSide === "HOME" ? homeTeamName : awayTeamName;
                  const confirmingVoid = voidConfirmId === evt.eventId;
                  return (
                    <li
                      key={evt.eventId}
                      data-team-side={evt.teamSide}
                      data-latest-event={idx === 0 ? "true" : "false"}
                      className="finora-kpi-card"
                      style={{ padding: "10px 12px" }}
                    >
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
                        <span className="score-workspace__recent-event-seq">#{evt.seq}</span>
                        <span style={{ flex: 1, minWidth: 0 }}>
                          <strong>{teamLabel}</strong>{" "}
                          <small className="finora-kpi-sub">
                            {evt.playerName || "ไม่ระบุผู้ทำคะแนน"}
                          </small>
                        </span>
                        <span className="cc-pill cc-pill--good">+{evt.points}</span>
                      </div>

                      <div className="score-workspace__recent-event-actions" style={{ display: "flex", gap: 6, marginTop: 8, alignItems: "center" }}>
                        <button
                          type="button"
                          className="score-workspace__recent-event-action cc-event-icon-btn is-edit tactile-btn"
                          disabled={!controlsEnabled}
                          aria-label="แก้ไข"
                          title="แก้ไข"
                          onClick={() => {
                            setEditingEvent(evt);
                            setEditPoints(evt.points);
                            setVoidConfirmId(null);
                          }}
                        >
                          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                            <path d="M12 20h9" />
                            <path d="M16.5 3.5a2.121 2.121 0 1 1 3 3L7 19l-4 1 1-4Z" />
                          </svg>
                        </button>
                        {confirmingVoid ? (
                          <>
                            <button
                              type="button"
                              className="score-workspace__recent-event-action score-workspace__recent-event-action--delete tactile-btn"
                              disabled={!controlsEnabled}
                              onClick={() => {
                                setVoidConfirmId(null);
                                onVoidScoreEvent?.(evt);
                              }}
                            >
                              ยืนยันลบ (+{evt.points})
                            </button>
                            <button
                              type="button"
                              className="score-workspace__recent-event-action tactile-btn"
                              onClick={() => setVoidConfirmId(null)}
                            >
                              ยกเลิก
                            </button>
                          </>
                        ) : (
                          <button
                            type="button"
                            className="score-workspace__recent-event-action score-workspace__recent-event-action--delete cc-event-icon-btn is-delete tactile-btn"
                            disabled={!controlsEnabled}
                            aria-label="ลบ/ยกเลิก"
                            title="ลบ/ยกเลิก"
                            onClick={() => setVoidConfirmId(evt.eventId)}
                          >
                            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                              <path d="M3 6h18" />
                              <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6" />
                              <path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
                            </svg>
                          </button>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ol>
            )}
          </section>
        </section>

        {renderTeamColumn("AWAY")}
      </div>

      {/* Inline Edit Recent Score Event Dialog */}
      {editingEvent ? (
        <div
          className="cc-rbac-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label={`แก้ไข #${editingEvent.seq}`}
          onClick={(e) => {
            if (e.target === e.currentTarget) setEditingEvent(null);
          }}
        >
          <div className="score-workspace__recent-event-editor cc-rbac-modal" style={{ maxWidth: 480 }}>
            <div className="cc-rbac-modal__head">
              <strong className="cc-rbac-modal__title">
                <ArenaIconBasketball size={16} /> แก้ไข #{editingEvent.seq}
              </strong>
              <button
                type="button"
                className="score-workspace__recent-event-editor-close"
                aria-label="ปิดหน้าต่างแก้ไข"
                onClick={() => setEditingEvent(null)}
              >
                ✕
              </button>
            </div>

            <div className="score-workspace__recent-event-points" style={{ display: "flex", gap: 8, margin: "12px 0" }}>
              {scoreOptions.map((pts) => (
                <button
                  key={`edit-pts-${pts}`}
                  type="button"
                  className={`score-workspace__score-action tactile-btn${editPoints === pts ? " is-selected" : ""}`}
                  aria-pressed={editPoints === pts}
                  onClick={() => setEditPoints(pts)}
                >
                  +{pts}
                </button>
              ))}
            </div>

            <p className="finora-kpi-sub" style={{ margin: "0 0 10px" }}>
              เลือกผู้ทำคะแนนเพื่อบันทึกทันที
            </p>

            <div className="score-workspace__recent-event-profiles" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(120px, 1fr))", gap: 8 }}>
              <button
                type="button"
                className="score-workspace__recent-event-no-scorer tactile-btn"
                onClick={() => {
                  onEditScoreEvent?.(editingEvent, editPoints, null);
                  setEditingEvent(null);
                }}
              >
                <ArenaIconCheck size={14} /> ไม่ระบุผู้ทำคะแนน
              </button>
              {editingTeamPlayers.map((player) => (
                <button
                  key={`edit-p-${player.playerId}`}
                  type="button"
                  className="score-workspace__recent-event-profile-image tactile-btn"
                  onClick={() => {
                    onEditScoreEvent?.(editingEvent, editPoints, player.playerId);
                    setEditingEvent(null);
                  }}
                >
                  <b>#{player.jerseyNumber || initialsFor(player.displayName)}</b>
                  <span>{player.displayName}</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
