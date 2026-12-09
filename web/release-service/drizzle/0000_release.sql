CREATE TABLE IF NOT EXISTS studio_release (id INTEGER PRIMARY KEY CHECK(id=1), version TEXT NOT NULL, current_json TEXT NOT NULL, previous_json TEXT, changed_at TEXT NOT NULL);
--> statement-breakpoint
INSERT OR IGNORE INTO studio_release(id,version,current_json,previous_json,changed_at) VALUES(1,'base','{"schema":1,"objects":{},"clips":{}}',NULL,'');
