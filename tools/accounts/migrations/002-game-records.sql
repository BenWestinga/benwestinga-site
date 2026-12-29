-- What the server itself worked out about a player in a game, such as achievements and records.
-- Kept apart from game_saves, because a save is only what the player's browser says.
CREATE TABLE game_records (
  user_id TEXT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  game_id TEXT NOT NULL REFERENCES games (id) ON DELETE RESTRICT,
  data_json TEXT NOT NULL,
  updated_at INTEGER NOT NULL,
  PRIMARY KEY (user_id, game_id)
) STRICT;
CREATE INDEX records_by_game ON game_records (game_id);
