-- Tournament-specific team details and registered account membership.
-- Existing teams, players, match rosters and match events are not modified.
CREATE TABLE IF NOT EXISTS tournament_team_profiles (
  tournament_id CHAR(36) NOT NULL,
  team_id CHAR(36) NOT NULL,
  display_name VARCHAR(200) NOT NULL,
  logo MEDIUMTEXT NULL,
  coach_user_id CHAR(36) NULL,
  version INT UNSIGNED NOT NULL DEFAULT 0,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (tournament_id, team_id),
  CONSTRAINT fk_ttm_profile_tournament FOREIGN KEY (tournament_id) REFERENCES tournaments (tournament_id) ON DELETE CASCADE,
  CONSTRAINT fk_ttm_profile_team FOREIGN KEY (team_id) REFERENCES teams (team_id),
  CONSTRAINT fk_ttm_profile_coach FOREIGN KEY (coach_user_id) REFERENCES users (user_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS tournament_team_athletes (
  tournament_id CHAR(36) NOT NULL,
  team_id CHAR(36) NOT NULL,
  athlete_user_id CHAR(36) NOT NULL,
  jersey_number VARCHAR(12) NULL,
  active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (tournament_id, team_id, athlete_user_id),
  CONSTRAINT fk_ttm_athlete_profile FOREIGN KEY (tournament_id, team_id) REFERENCES tournament_team_profiles (tournament_id, team_id) ON DELETE CASCADE,
  CONSTRAINT fk_ttm_athlete_user FOREIGN KEY (athlete_user_id) REFERENCES users (user_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS tournament_team_commands (
  command_id CHAR(36) NOT NULL,
  tournament_id CHAR(36) NOT NULL,
  team_id CHAR(36) NOT NULL,
  actor_user_id CHAR(36) NOT NULL,
  payload_hash CHAR(64) NOT NULL,
  result_version INT UNSIGNED NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (command_id),
  CONSTRAINT fk_ttm_command_profile FOREIGN KEY (tournament_id, team_id) REFERENCES tournament_team_profiles (tournament_id, team_id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
