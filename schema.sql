CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  username TEXT UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'admin',
  created_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS tournaments (
  id TEXT PRIMARY KEY,
  payload TEXT NOT NULL,
  updated_at INTEGER NOT NULL,
  updated_by TEXT NOT NULL
);

INSERT OR IGNORE INTO users (id, username, password_hash, role, created_at)
VALUES (
  'btc-admin-01',
  'btcvqbadminton',
  'pbkdf2$50000$bc5464dfdb9586e5c4cee00a7408f105$764d725570e9785380e6ca57eb6111017a70d98d8c2f285f9dd6dc32c8b94072',
  'admin',
  1795876127
);
