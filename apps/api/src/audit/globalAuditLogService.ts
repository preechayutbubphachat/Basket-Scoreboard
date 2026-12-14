import type { Pool, RowDataPacket } from "mysql2/promise";
import type {
  GlobalAuditLogEntry,
  GlobalAuditLogQuery,
  GlobalAuditLogResponse
} from "@basket-scoreboard/api-contracts";
import { parseJsonField } from "../matchEventStore/json.js";

type AuditSqlRow = RowDataPacket & {
  audit_id: string;
  entity_type: string;
  entity_id: string;
  action: string;
  actor_user_id: string;
  actor_role: string;
  device_id: string;
  old_value: unknown | null;
  new_value: unknown | null;
  reason: string | null;
  correlation_id: string;
  causation_id: string | null;
  event_seq: number | null;
  created_at: Date | string;
};

type CountRow = RowDataPacket & { n: number };

function buildWhereClause(query: GlobalAuditLogQuery) {
  const clauses: string[] = [];
  const params: unknown[] = [];

  if (query.entityType) {
    clauses.push("entity_type = ?");
    params.push(query.entityType);
  }
  if (query.entityId) {
    clauses.push("entity_id = ?");
    params.push(query.entityId);
  }
  if (query.action) {
    clauses.push("action = ?");
    params.push(query.action);
  }
  if (query.actorRole) {
    clauses.push("actor_role = ?");
    params.push(query.actorRole);
  }
  if (query.hasReason === true) {
    clauses.push("reason IS NOT NULL AND TRIM(reason) <> ''");
  } else if (query.hasReason === false) {
    clauses.push("(reason IS NULL OR TRIM(reason) = '')");
  }
  if (query.search) {
    const like = `%${query.search}%`;
    clauses.push("(action LIKE ? OR reason LIKE ? OR entity_id LIKE ? OR entity_type LIKE ?)");
    params.push(like, like, like, like);
  }

  return {
    whereSql: clauses.length > 0 ? `WHERE ${clauses.join(" AND ")}` : "",
    params
  };
}

export async function searchGlobalAuditLogs(
  pool: Pool,
  query: GlobalAuditLogQuery
): Promise<GlobalAuditLogResponse> {
  const { whereSql, params } = buildWhereClause(query);

  const [[countRows], [rows]] = await Promise.all([
    pool.query<CountRow[]>(`SELECT COUNT(*) AS n FROM audit_logs ${whereSql}`, params),
    pool.query<AuditSqlRow[]>(
      `SELECT audit_id, entity_type, entity_id, action, actor_user_id, actor_role, device_id,
              old_value, new_value, reason, correlation_id, causation_id, event_seq, created_at
       FROM audit_logs
       ${whereSql}
       ORDER BY created_at DESC
       LIMIT ? OFFSET ?`,
      [...params, query.limit, query.offset]
    )
  ]);

  const mapped: GlobalAuditLogEntry[] = rows.map((row) => ({
    auditId: String(row.audit_id),
    entityType: String(row.entity_type),
    entityId: String(row.entity_id),
    action: String(row.action),
    actorUserId: String(row.actor_user_id),
    actorRole: String(row.actor_role),
    deviceId: String(row.device_id),
    reason: row.reason ?? null,
    correlationId: String(row.correlation_id),
    causationId: row.causation_id ?? null,
    eventSeq: row.event_seq === null || row.event_seq === undefined ? null : Number(row.event_seq),
    oldValue: row.old_value === null ? null : parseJsonField(row.old_value),
    newValue: row.new_value === null ? null : parseJsonField(row.new_value),
    createdAt:
      row.created_at instanceof Date ? row.created_at.toISOString() : String(row.created_at)
  }));

  const totalCount = Number(countRows[0]?.n ?? mapped.length);
  const withReasonCount = mapped.filter((r) => Boolean(r.reason && r.reason.trim())).length;
  const correctionActionCount = mapped.filter((r) =>
    r.action.toUpperCase().includes("CORRECTION")
  ).length;

  return {
    rows: mapped,
    totalCount,
    limit: query.limit,
    offset: query.offset,
    summary: {
      totalRows: mapped.length,
      withReasonCount,
      missingReasonCount: mapped.length - withReasonCount,
      correctionActionCount
    },
    generatedAt: new Date().toISOString()
  };
}

function escapeCsvCell(value: unknown): string {
  const text = value === null || value === undefined ? "" : String(value);
  if (/[",\r\n]/.test(text)) {
    return `"${text.replaceAll('"', '""')}"`;
  }
  return text;
}

export function formatGlobalAuditLogsCsv(rows: GlobalAuditLogEntry[]): string {
  const header = [
    "auditId",
    "createdAt",
    "entityType",
    "entityId",
    "action",
    "actorRole",
    "actorUserId",
    "eventSeq",
    "reason",
    "correlationId"
  ];
  const body = rows.map((r) => [
    r.auditId,
    r.createdAt,
    r.entityType,
    r.entityId,
    r.action,
    r.actorRole,
    r.actorUserId,
    r.eventSeq ?? "",
    r.reason ?? "",
    r.correlationId
  ]);
  return [header, ...body].map((line) => line.map(escapeCsvCell).join(",")).join("\n");
}
