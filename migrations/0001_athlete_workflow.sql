CREATE TABLE IF NOT EXISTS athlete_workflows (
  tournament_id TEXT PRIMARY KEY CHECK (tournament_id = 'default'),
  version INTEGER NOT NULL,
  payload TEXT NOT NULL CHECK (json_valid(payload)),
  updated_at INTEGER NOT NULL,
  updated_by TEXT NOT NULL,
  operation TEXT NOT NULL CHECK (json_valid(operation)),
  draw_event TEXT,
  draw_record TEXT CHECK (draw_record IS NULL OR json_valid(draw_record))
);

CREATE TABLE IF NOT EXISTS athlete_workflow_audit (
  tournament_id TEXT NOT NULL REFERENCES athlete_workflows(tournament_id),
  version INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  updated_by TEXT NOT NULL,
  operation TEXT NOT NULL CHECK (json_valid(operation)),
  PRIMARY KEY (tournament_id, version)
);

CREATE TRIGGER IF NOT EXISTS athlete_workflow_change
AFTER UPDATE ON athlete_workflows
BEGIN
  INSERT INTO athlete_workflow_audit VALUES
    (NEW.tournament_id, NEW.version, NEW.updated_at, NEW.updated_by, NEW.operation);
  INSERT INTO tournaments (id, payload, updated_at, updated_by)
  SELECT NEW.tournament_id,
    json_set('{"events":{}}', '$.events.' || NEW.draw_event || '.real', json(NEW.draw_record)),
    NEW.updated_at, NEW.updated_by
  WHERE NEW.draw_event IS NOT NULL
  ON CONFLICT(id) DO UPDATE SET
    payload = CASE WHEN json_type(tournaments.payload, '$.events') = 'object'
      THEN json_set(tournaments.payload, '$.events.' || NEW.draw_event || '.real', json(NEW.draw_record))
      ELSE json_set(tournaments.payload, '$.' || NEW.draw_event || '.real', json(NEW.draw_record))
    END,
    updated_at = NEW.updated_at,
    updated_by = NEW.updated_by;
END;
