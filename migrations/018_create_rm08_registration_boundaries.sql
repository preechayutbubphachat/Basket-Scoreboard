-- RM-08 Task007 scope amendment 001
-- Source: SRC-NPC-2569-D1-MEN-001, P0-03 and P0-08
-- Additive only: no existing roster or match-event rows are rewritten.

CREATE TABLE IF NOT EXISTS competition_divisions (
  division_id CHAR(36) NOT NULL,
  competition_id CHAR(36) NOT NULL,
  division_code VARCHAR(80) NOT NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (division_id),
  UNIQUE KEY uq_competition_division_code (competition_id, division_code),
  UNIQUE KEY uq_competition_division_identity (competition_id, division_id),
  CONSTRAINT fk_competition_divisions_competition
    FOREIGN KEY (competition_id) REFERENCES tournaments (tournament_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS team_division_registrations (
  team_division_registration_id CHAR(36) NOT NULL,
  competition_id CHAR(36) NOT NULL,
  division_id CHAR(36) NOT NULL,
  team_id CHAR(36) NOT NULL,
  status VARCHAR(20) NOT NULL DEFAULT 'ACTIVE',
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (team_division_registration_id),
  UNIQUE KEY uq_team_division_registration (competition_id, division_id, team_id),
  KEY idx_team_division_registrations_team (team_id),
  CONSTRAINT fk_team_division_registrations_competition_division
    FOREIGN KEY (competition_id, division_id)
    REFERENCES competition_divisions (competition_id, division_id),
  CONSTRAINT fk_team_division_registrations_team
    FOREIGN KEY (team_id) REFERENCES teams (team_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS player_division_registrations (
  player_division_registration_id CHAR(36) NOT NULL,
  competition_id CHAR(36) NOT NULL,
  division_id CHAR(36) NOT NULL,
  team_division_registration_id CHAR(36) NOT NULL,
  player_id CHAR(36) NOT NULL,
  team_id CHAR(36) NOT NULL,
  status VARCHAR(20) NOT NULL DEFAULT 'ACTIVE',
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (player_division_registration_id),
  UNIQUE KEY uq_player_one_team_per_competition_division (competition_id, division_id, player_id),
  KEY idx_player_division_registrations_team (team_id),
  CONSTRAINT fk_player_division_registrations_team_division
    FOREIGN KEY (team_division_registration_id) REFERENCES team_division_registrations (team_division_registration_id),
  CONSTRAINT fk_player_division_registrations_player
    FOREIGN KEY (player_id) REFERENCES players (player_id),
  CONSTRAINT fk_player_division_registrations_team
    FOREIGN KEY (team_id) REFERENCES teams (team_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS team_official_registrations (
  team_official_registration_id CHAR(36) NOT NULL,
  team_division_registration_id CHAR(36) NOT NULL,
  official_id CHAR(36) NOT NULL,
  display_name VARCHAR(200) NOT NULL,
  role_code VARCHAR(40) NULL,
  status VARCHAR(20) NOT NULL DEFAULT 'ACTIVE',
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (team_official_registration_id),
  UNIQUE KEY uq_team_official_registration_identity (team_division_registration_id, official_id),
  KEY idx_team_official_registrations_parent (team_division_registration_id),
  CONSTRAINT fk_team_official_registrations_parent
    FOREIGN KEY (team_division_registration_id) REFERENCES team_division_registrations (team_division_registration_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
