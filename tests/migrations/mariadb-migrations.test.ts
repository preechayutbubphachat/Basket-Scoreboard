import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const migrationsDir = join(process.cwd(), "migrations");

function readMigration(fileName: string) {
  return readFileSync(join(migrationsDir, fileName), "utf8");
}

function compact(sql: string) {
  return sql.replace(/\s+/g, " ").toLowerCase();
}

describe("MariaDB migration foundation", () => {
  it("keeps migration files ordered by version", () => {
    expect(readdirSync(migrationsDir).filter((file) => file.endsWith(".sql"))).toEqual([
      "001_create_auth_tables.sql",
      "002_create_competition_tables.sql",
      "003_create_match_tables.sql",
      "004_create_event_store_tables.sql",
      "005_create_projection_tables.sql",
      "006_create_audit_tables.sql",
      "007_create_user_sessions_table.sql",
      "008_create_match_officials_table.sql",
      "009_create_match_roster_tables.sql",
      "010_create_match_roster_confirmations_table.sql",
      "011_create_venues_courts_tables.sql",
      "012_create_display_theme_tables.sql",
      "013_create_display_screen_tables.sql",
      "014_allow_multi_event_commands.sql",
      "015_create_match_head_coach_designations.sql",
      "016_create_match_assistant_coach_designations.sql",
      "017_create_match_roster_baseline_snapshots.sql",
      "018_create_rm08_registration_boundaries.sql",
      "019_create_tournament_team_management.sql",
      "020_limit_tournament_athlete_to_one_team.sql",
      "021_user_identity_profile.sql",
      "022_tournament_athlete_temporary.sql",
      "023_allow_tournament_athletes_in_match_roster.sql"
    ]);
  });

  it("creates required MVP tables with MariaDB InnoDB settings", () => {
    const allSql = compact(
      readdirSync(migrationsDir)
        .filter((file) => file.endsWith(".sql"))
        .map(readMigration)
        .join("\n")
    );

    for (const tableName of [
      "users",
      "roles",
      "permissions",
      "user_roles",
      "user_sessions",
      "match_officials",
      "match_roster_players",
      "match_roster_confirmations",
      "match_roster_baseline_snapshots",
      "venues",
      "courts",
      "tournament_display_themes",
      "team_display_profiles",
      "match_display_overrides",
      "display_screens",
      "display_scenes",
      "display_screen_active_scenes",
      "tournaments",
      "teams",
      "players",
      "matches",
      "match_streams",
      "match_events",
      "command_deduplication",
      "match_projections",
      "audit_logs"
    ]) {
      expect(allSql).toContain(`create table if not exists ${tableName}`);
    }

    expect(allSql).toContain("engine=innodb");
    expect(allSql).toContain("default charset=utf8mb4");
    expect(allSql).not.toContain("serial");
    expect(allSql).not.toContain("jsonb");
  });

  it("adds production session storage without raw tokens", () => {
    const sessionSql = compact(readMigration("007_create_user_sessions_table.sql"));

    expect(sessionSql).toContain("create table if not exists user_sessions");
    expect(sessionSql).toContain("session_token_hash varchar(128) not null");
    expect(sessionSql).toContain("csrf_token_hash varchar(128) not null");
    expect(sessionSql).toContain("unique key uq_user_sessions_token_hash");
    expect(sessionSql).toContain("key idx_user_sessions_user_id");
    expect(sessionSql).toContain("key idx_user_sessions_expires_at");
    expect(sessionSql).toContain("key idx_user_sessions_status");
    expect(sessionSql).toContain("engine=innodb");
    expect(sessionSql).not.toContain("session_token varchar");
    expect(sessionSql).not.toContain("csrf_token varchar");
  });

  it("adds explicit match official assignments", () => {
    const assignmentSql = compact(readMigration("008_create_match_officials_table.sql"));

    expect(assignmentSql).toContain("create table if not exists match_officials");
    expect(assignmentSql).toContain("match_id char(36) not null");
    expect(assignmentSql).toContain("user_id char(36) not null");
    expect(assignmentSql).toContain("role_code varchar(40) not null");
    expect(assignmentSql).toContain("assignment_status varchar(40) not null default 'active'");
    expect(assignmentSql).toContain("assigned_by_user_id char(36) null");
    expect(assignmentSql).toContain("revoked_by_user_id char(36) null");
    expect(assignmentSql).toContain("unique key uq_match_officials_match_user_role");
    expect(assignmentSql).toContain("key idx_match_officials_match_id");
    expect(assignmentSql).toContain("key idx_match_officials_user_id");
    expect(assignmentSql).toContain("key idx_match_officials_role_code");
    expect(assignmentSql).toContain("key idx_match_officials_assignment_status");
    expect(assignmentSql).toContain("engine=innodb");
  });

  it("adds match roster player assignments without mutating match events", () => {
    const rosterSql = compact(readMigration("009_create_match_roster_tables.sql"));

    expect(rosterSql).toContain("create table if not exists match_roster_players");
    expect(rosterSql).toContain("match_id char(36) not null");
    expect(rosterSql).toContain("team_side enum('home', 'away') not null");
    expect(rosterSql).toContain("player_id char(36) not null");
    expect(rosterSql).toContain("display_name_snapshot varchar(200) not null");
    expect(rosterSql).toContain("jersey_number_snapshot varchar(12) null");
    expect(rosterSql).toContain("unique key uq_match_roster_players_match_player");
    expect(rosterSql).toContain("key idx_match_roster_players_match_side");
    expect(rosterSql).toContain("foreign key (match_id) references matches");
    expect(rosterSql).toContain("foreign key (player_id) references players");
    expect(rosterSql).toContain("engine=innodb");
    expect(rosterSql).not.toContain(["update", "match_events"].join(" "));
    expect(rosterSql).not.toContain(["delete", "from", "match_events"].join(" "));
  });

  it("adds match roster confirmations without mutating match events", () => {
    const confirmationSql = compact(readMigration("010_create_match_roster_confirmations_table.sql"));

    expect(confirmationSql).toContain("create table if not exists match_roster_confirmations");
    expect(confirmationSql).toContain("match_id char(36) not null");
    expect(confirmationSql).toContain("team_side enum('home', 'away') not null");
    expect(confirmationSql).toContain("confirmed_at timestamp not null");
    expect(confirmationSql).toContain("confirmed_by_user_id char(36) null");
    expect(confirmationSql).toContain("unique key uq_match_roster_confirmations_match_side");
    expect(confirmationSql).toContain("key idx_match_roster_confirmations_match_id");
    expect(confirmationSql).toContain("foreign key (match_id) references matches");
    expect(confirmationSql).toContain("engine=innodb");
    expect(confirmationSql).not.toContain(["update", "match_events"].join(" "));
    expect(confirmationSql).not.toContain(["delete", "from", "match_events"].join(" "));
  });

  it("adds venue and court setup tables without mutating match events", () => {
    const venueSql = compact(readMigration("011_create_venues_courts_tables.sql"));

    expect(venueSql).toContain("create table if not exists venues");
    expect(venueSql).toContain("venue_id char(36) not null");
    expect(venueSql).toContain("name varchar(200) not null");
    expect(venueSql).toContain("short_name varchar(80) null");
    expect(venueSql).toContain("address varchar(500) null");
    expect(venueSql).toContain("active tinyint(1) not null default 1");
    expect(venueSql).toContain("unique key uq_venues_name");
    expect(venueSql).toContain("create table if not exists courts");
    expect(venueSql).toContain("court_id char(36) not null");
    expect(venueSql).toContain("venue_id char(36) not null");
    expect(venueSql).toContain("label varchar(80) not null");
    expect(venueSql).toContain("display_name varchar(120) null");
    expect(venueSql).toContain("unique key uq_courts_venue_label");
    expect(venueSql).toContain("foreign key (venue_id) references venues");
    expect(venueSql).toContain("engine=innodb");
    expect(venueSql).not.toContain(["update", "match_events"].join(" "));
    expect(venueSql).not.toContain(["delete", "from", "match_events"].join(" "));
  });

  it("adds display theme configuration tables without mutating match events", () => {
    const displayThemeSql = compact(readMigration("012_create_display_theme_tables.sql"));

    expect(displayThemeSql).toContain("create table if not exists tournament_display_themes");
    expect(displayThemeSql).toContain("tournament_id char(36) not null");
    expect(displayThemeSql).toContain("display_name varchar(120) null");
    expect(displayThemeSql).toContain("logo_url varchar(1024) null");
    expect(displayThemeSql).toContain("background_style enum('default_arena', 'solid', 'dark_gradient', 'high_contrast')");
    expect(displayThemeSql).toContain("show_tournament_logo tinyint(1) not null default 1");
    expect(displayThemeSql).toContain("foreign key (tournament_id) references tournaments");
    expect(displayThemeSql).toContain("create table if not exists team_display_profiles");
    expect(displayThemeSql).toContain("team_id char(36) not null");
    expect(displayThemeSql).toContain("display_name varchar(80) null");
    expect(displayThemeSql).toContain("show_team_logo tinyint(1) not null default 1");
    expect(displayThemeSql).toContain("foreign key (team_id) references teams");
    expect(displayThemeSql).toContain("create table if not exists match_display_overrides");
    expect(displayThemeSql).toContain("match_id char(36) not null");
    expect(displayThemeSql).toContain("neutral_high_contrast tinyint(1) not null default 0");
    expect(displayThemeSql).toContain("emergency_override_enabled tinyint(1) not null default 0");
    expect(displayThemeSql).toContain("emergency_reason varchar(255) null");
    expect(displayThemeSql).toContain("foreign key (match_id) references matches");
    expect(displayThemeSql).toContain("created_by_user_id char(36) null");
    expect(displayThemeSql).toContain("updated_by_user_id char(36) null");
    expect(displayThemeSql).toContain("foreign key (created_by_user_id) references users");
    expect(displayThemeSql).toContain("foreign key (updated_by_user_id) references users");
    expect(displayThemeSql).toContain("engine=innodb");
    expect(displayThemeSql).not.toContain(["scoreboard", "state"].join("_"));
    expect(displayThemeSql).not.toContain(["public", "display", "state"].join("_"));
    expect(displayThemeSql).not.toContain(["update", "match_events"].join(" "));
    expect(displayThemeSql).not.toContain(["delete", "from", "match_events"].join(" "));
    expect(displayThemeSql).not.toContain(["truncate", "match_events"].join(" "));
  });

  it("adds display screen scene tables without event-store mutation", () => {
    const displayScreenSql = compact(readMigration("013_create_display_screen_tables.sql"));

    expect(displayScreenSql).toContain("create table if not exists display_screens");
    expect(displayScreenSql).toContain("screen_id char(36) not null");
    expect(displayScreenSql).toContain("screen_slug varchar(80) not null");
    expect(displayScreenSql).toContain("display_name varchar(120) not null");
    expect(displayScreenSql).toContain("tournament_id char(36) null");
    expect(displayScreenSql).toContain("public_enabled tinyint(1) not null default 1");
    expect(displayScreenSql).toContain("unique key uq_display_screens_slug");
    expect(displayScreenSql).toContain("foreign key (tournament_id) references tournaments");

    expect(displayScreenSql).toContain("create table if not exists display_scenes");
    expect(displayScreenSql).toContain("scene_id char(36) not null");
    expect(displayScreenSql).toContain("scene_type varchar(32) not null");
    expect(displayScreenSql).toContain("scene_config json not null");
    expect(displayScreenSql).toContain("unique key uq_display_scenes_screen_scene (screen_id, scene_id)");
    expect(displayScreenSql).toContain("foreign key (screen_id) references display_screens");

    expect(displayScreenSql).toContain("create table if not exists display_screen_active_scenes");
    expect(displayScreenSql).toContain("primary key (screen_id)");
    expect(displayScreenSql).toContain("foreign key (screen_id, scene_id) references display_scenes (screen_id, scene_id)");
    expect(displayScreenSql).toContain("assigned_by_user_id char(36) null");
    expect(displayScreenSql).toContain("foreign key (assigned_by_user_id) references users");
    expect(displayScreenSql).toContain("engine=innodb");
    expect(displayScreenSql).toContain("default charset=utf8mb4");
    expect(displayScreenSql).not.toContain(["scoreboard", "state"].join("_"));
    expect(displayScreenSql).not.toContain(["public", "display", "state"].join("_"));
    expect(displayScreenSql).not.toContain(["update", "match_events"].join(" "));
    expect(displayScreenSql).not.toContain(["delete", "from", "match_events"].join(" "));
    expect(displayScreenSql).not.toContain(["drop table", "match_events"].join(" "));
    expect(displayScreenSql).not.toContain(["truncate", "match_events"].join(" "));
  });

  it("defines the critical append-only event store columns and constraints", () => {
    const eventStoreSql = compact(readMigration("004_create_event_store_tables.sql"));

    for (const columnName of [
      "event_id",
      "match_id",
      "seq_no",
      "event_type",
      "payload json",
      "actor_user_id",
      "actor_role",
      "device_id",
      "occurred_at",
      "recorded_at",
      "command_id",
      "expected_seq",
      "correlation_id",
      "causation_id",
      "reason",
      "rule_profile_id"
    ]) {
      expect(eventStoreSql).toContain(columnName);
    }

    expect(eventStoreSql).toContain("unique key uq_match_events_event_id");
    expect(eventStoreSql).toContain("unique key uq_match_events_match_seq");
    expect(eventStoreSql).toContain("unique key uq_match_events_match_command");
    expect(eventStoreSql).toContain("unique key uq_command_deduplication_match_command");
    expect(eventStoreSql).toContain("last_seq_no");
    expect(eventStoreSql).toContain("idx_match_events_match_seq");
  });

  it("allows one command to emit multiple events while retaining command deduplication", () => {
    const migrationSql = compact(readMigration("014_allow_multi_event_commands.sql"));

    expect(migrationSql).toContain("drop index if exists uq_match_events_match_command on match_events");
    expect(migrationSql).toContain("create index if not exists idx_match_events_match_command on match_events (match_id, command_id)");
    expect(compact(readMigration("004_create_event_store_tables.sql"))).toContain(
      "unique key uq_command_deduplication_match_command"
    );
  });

  it("adds match head coach designations table for bounded head-coach technical slice", () => {
    const migrationSql = compact(readMigration("015_create_match_head_coach_designations.sql"));

    expect(migrationSql).toContain("create table if not exists match_head_coach_designations");
    expect(migrationSql).toContain("designation_id char(36) not null");
    expect(migrationSql).toContain("match_id char(36) not null");
    expect(migrationSql).toContain("team_side enum('home', 'away') not null");
    expect(migrationSql).toContain("display_name varchar(200) not null");
    expect(migrationSql).toContain("external_reference varchar(200) null");
    expect(migrationSql).toContain("designated_at timestamp(3) not null default current_timestamp(3)");
    expect(migrationSql).toContain("designated_by char(36) not null");
    expect(migrationSql).toContain("unique key uq_match_head_coach_designation (match_id, team_side)");
    expect(migrationSql).toContain("foreign key (match_id) references matches");
    expect(migrationSql).toContain("foreign key (designated_by) references users");
    expect(migrationSql).toContain("engine=innodb");
    expect(migrationSql).not.toContain(["update", "match_events"].join(" "));
    expect(migrationSql).not.toContain(["delete", "from", "match_events"].join(" "));
  });

  it("adds a create-only assistant-coach designation table without event-store mutation", () => {
    const migrationSql = compact(readMigration("016_create_match_assistant_coach_designations.sql"));
    expect(migrationSql).toContain("create table if not exists match_assistant_coach_designations");
    expect(migrationSql).toContain("unique key uq_match_assistant_coach_designation (match_id, team_side)");
    expect(migrationSql).toContain("foreign key (match_id) references matches");
    expect(migrationSql).toContain("foreign key (designated_by) references users");
    expect(migrationSql).not.toContain(["update", "match_events"].join(" "));
    expect(migrationSql).not.toContain(["delete", "from", "match_events"].join(" "));
  });

  it("adds an append-only derived roster baseline snapshot without a competing roster source", () => {
    const migrationSql = compact(readMigration("017_create_match_roster_baseline_snapshots.sql"));
    expect(migrationSql).toContain("create table if not exists match_roster_baseline_snapshots");
    expect(migrationSql).toContain("event_seq bigint unsigned not null");
    expect(migrationSql).toContain("event_id char(36) not null");
    expect(migrationSql).toContain("canonical_payload_hash char(64) not null");
    expect(migrationSql).toContain("projection_data json not null");
    expect(migrationSql).toContain("unique key uq_match_roster_baseline_snapshots_match_side_seq");
    expect(migrationSql).toContain("foreign key (match_id) references matches");
    expect(migrationSql).not.toContain(["update", "match_events"].join(" "));
    expect(migrationSql).not.toContain(["delete", "from", "match_events"].join(" "));
  });

  it("stores projections and audit traces outside match_events", () => {
    const projectionSql = compact(readMigration("005_create_projection_tables.sql"));
    const auditSql = compact(readMigration("006_create_audit_tables.sql"));

    expect(projectionSql).toContain("create table if not exists match_projections");
    expect(projectionSql).toContain("projection_data json");
    expect(projectionSql).toContain("last_event_seq");
    expect(projectionSql).toContain("unique key uq_match_projections_match_type");

    for (const columnName of [
      "audit_id",
      "entity_type",
      "entity_id",
      "action",
      "actor_user_id",
      "actor_role",
      "device_id",
      "old_value json",
      "new_value json",
      "reason",
      "correlation_id",
      "causation_id",
      "event_seq",
      "created_at"
    ]) {
      expect(auditSql).toContain(columnName);
    }
  });
});
