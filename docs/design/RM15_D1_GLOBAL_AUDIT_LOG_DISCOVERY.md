# RM-15-D1 — Global Audit Log Dashboard Discovery & Gap Audit

- **Milestone:** `RM-15` (Audit Log Dashboard)
- **Status:** `DISCOVERY COMPLETE`
- **Date:** 2026-12-14
- **Intended Roles:** `ADMIN` and `SUPER_ADMIN` only (read-only; zero write/delete/update paths on `audit_logs`).

## 1. Existing Baseline
- `migrations/006_create_audit_tables.sql` defines `audit_logs` with indexes on `(entity_type, entity_id)`, `actor_user_id`, `correlation_id`, `event_seq`, and `created_at`.
- Match-scoped audit views exist (`/api/v1/matches/:matchId/audit-log` and `MatchAuditLogPage`), but no global cross-entity `/api/v1/admin/audit-logs` search or `/admin/audit-logs` dashboard existed yet.

## 2. RM-15 Closure Scope
1. **RM-15-P1 — Global Paginated/Filterable Audit Search & CSV Export API:**
   - `GET /api/v1/admin/audit-logs` — supports `entityType`, `entityId`, `action`, `actorRole`, `hasReason`, `search`, `limit`, `offset`, returning paginated `rows`, `totalCount`, and `summary`.
   - `GET /api/v1/admin/audit-logs/export.csv` — authorized RFC 4180 CSV export of filtered audit entries.
2. **RM-15-P2 — Global Audit Log Dashboard UI (`/admin/audit-logs`):**
   - `AdminGlobalAuditLogPage.tsx` with KPI summary, multi-filter toolbar, match replay/audit cross-links, pagination, and CSV download button (strictly read-only).
