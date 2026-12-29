-- Times are whole milliseconds in UTC. The server turns them into ISO 8601.
CREATE TABLE users (
  id TEXT PRIMARY KEY,
  username TEXT NOT NULL,
  username_key TEXT NOT NULL UNIQUE,
  email TEXT,
  email_key TEXT UNIQUE,
  email_verified_at INTEGER CHECK (email_verified_at IS NULL), -- nobody checks mailboxes in this version
  password_hash TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  password_changed_at INTEGER NOT NULL,
  auth_version INTEGER NOT NULL DEFAULT 1 CHECK (auth_version >= 1)
) STRICT;
CREATE INDEX users_by_date ON users (created_at, id);

CREATE TABLE profiles (
  user_id TEXT PRIMARY KEY REFERENCES users (id) ON DELETE CASCADE,
  avatar_key TEXT NOT NULL,
  updated_at INTEGER NOT NULL
) STRICT;

CREATE TABLE site_owner (
  slot INTEGER PRIMARY KEY CHECK (slot = 1),
  user_id TEXT NOT NULL UNIQUE REFERENCES users (id) ON DELETE RESTRICT,
  bound_at INTEGER NOT NULL
) STRICT;

CREATE TABLE sessions (
  token_digest TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  auth_version INTEGER NOT NULL,
  context_id TEXT NOT NULL UNIQUE,
  created_at INTEGER NOT NULL,
  last_seen_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL
) STRICT;
CREATE INDEX sessions_by_user ON sessions (user_id);
CREATE INDEX sessions_by_expiry ON sessions (expires_at);

CREATE TABLE games (
  id TEXT PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  enabled INTEGER NOT NULL CHECK (enabled IN (0, 1))
) STRICT;

CREATE TABLE game_saves (
  user_id TEXT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  game_id TEXT NOT NULL REFERENCES games (id) ON DELETE RESTRICT,
  schema_version INTEGER NOT NULL CHECK (schema_version >= 1),
  revision INTEGER NOT NULL CHECK (revision >= 1),
  state_json TEXT NOT NULL,
  summary_json TEXT NOT NULL,
  updated_at INTEGER NOT NULL,
  PRIMARY KEY (user_id, game_id)
) STRICT;
CREATE INDEX saves_by_date ON game_saves (user_id, updated_at DESC, game_id);

CREATE TABLE save_receipts (
  user_id TEXT NOT NULL,
  game_id TEXT NOT NULL,
  request_id TEXT NOT NULL,
  request_digest TEXT NOT NULL,
  accepted_revision INTEGER NOT NULL,
  accepted_at INTEGER NOT NULL,
  PRIMARY KEY (user_id, game_id, request_id),
  FOREIGN KEY (user_id, game_id) REFERENCES game_saves (user_id, game_id) ON DELETE CASCADE
) STRICT;
CREATE INDEX receipts_by_date ON save_receipts (accepted_at);

CREATE TABLE admin_events (
  id INTEGER PRIMARY KEY,
  at INTEGER NOT NULL,
  action TEXT NOT NULL CHECK (action IN ('owner_create', 'owner_transfer', 'password_reset', 'account_delete')),
  outcome TEXT NOT NULL CHECK (outcome IN ('ok', 'refused'))
) STRICT;
