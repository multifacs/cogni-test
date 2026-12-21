import {
	index,
	integer,
	primaryKey,
	sqliteTable,
	text,
	uniqueIndex
} from 'drizzle-orm/sqlite-core';
import { session, user } from '../schema';

export const rankingTraining = sqliteTable(
	'ranking_training',
	{
		sessionId: text('session_id')
			.primaryKey()
			.references(() => session.id, { onDelete: 'cascade' }),
		userId: text('user_id')
			.notNull()
			.references(() => user.id, { onDelete: 'cascade' }),
		exerciseType: text('exercise_type').notNull(),
		score: integer('score'),
		completedAt: text('completed_at').notNull(),
		dailyGoalCompleted: integer('daily_goal_completed', { mode: 'boolean' })
			.notNull()
			.default(false)
	},
	(t) => [index('ranking_training_user_date').on(t.userId, t.completedAt)]
);

export const rankingMembership = sqliteTable(
	'ranking_membership',
	{
		userId: text('user_id')
			.notNull()
			.references(() => user.id, { onDelete: 'cascade' }),
		week: text('week').notNull(),
		league: integer('league').notNull(),
		groupNumber: integer('group_number').notNull(),
		slot: integer('slot').notNull()
	},
	(t) => [
		primaryKey({ columns: [t.userId, t.week] }),
		uniqueIndex('ranking_membership_group_slot').on(t.week, t.league, t.groupNumber, t.slot)
	]
);
