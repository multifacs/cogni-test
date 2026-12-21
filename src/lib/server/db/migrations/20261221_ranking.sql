CREATE TABLE ranking_membership (
	user_id TEXT NOT NULL REFERENCES user(id) ON DELETE CASCADE,
	week TEXT NOT NULL,
	league INTEGER NOT NULL,
	group_number INTEGER NOT NULL,
	slot INTEGER NOT NULL,
	PRIMARY KEY (user_id, week)
);
CREATE UNIQUE INDEX ranking_membership_group_slot ON ranking_membership(week, league, group_number, slot);
CREATE TABLE ranking_training (
	session_id TEXT PRIMARY KEY NOT NULL REFERENCES session(id) ON DELETE CASCADE,
	user_id TEXT NOT NULL REFERENCES user(id) ON DELETE CASCADE,
	exercise_type TEXT NOT NULL,
	score INTEGER,
	completed_at TEXT NOT NULL,
	daily_goal_completed INTEGER DEFAULT false NOT NULL
);
CREATE INDEX ranking_training_user_date ON ranking_training(user_id, completed_at);
