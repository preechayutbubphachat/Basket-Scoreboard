-- A match roster may contain either a legacy players.player_id or an active
-- tournament_team_athletes.athlete_user_id. Team and tournament membership is
-- validated by the roster repository before this row is created.
ALTER TABLE match_roster_players
  DROP FOREIGN KEY fk_match_roster_players_player;
