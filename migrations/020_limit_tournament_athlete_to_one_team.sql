-- Only active membership is unique. Historical inactive team records remain.
-- If duplicate active memberships already exist, the unique index fails and
-- requires an explicit data decision; this migration does not remove records.
ALTER TABLE tournament_team_athletes
  ADD COLUMN active_athlete_user_id VARCHAR(36)
    GENERATED ALWAYS AS (CASE WHEN active = 1 THEN RTRIM(athlete_user_id) ELSE NULL END) STORED,
  ADD UNIQUE KEY uq_tournament_one_active_team (tournament_id, active_athlete_user_id);
