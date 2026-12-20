CREATE TABLE `gto_scoring` (
	`key` text PRIMARY KEY NOT NULL,
	`config` text NOT NULL,
	`revision` integer DEFAULT 0 NOT NULL,
	`draft` text,
	`published` text
);
--> statement-breakpoint
INSERT INTO gto_scoring (key,config) SELECT id, CASE WHEN id=(SELECT id FROM gto_session ORDER BY created_at DESC,rowid DESC LIMIT 1) THEN 'exclude-logic' ELSE 'standard' END FROM gto_session;
