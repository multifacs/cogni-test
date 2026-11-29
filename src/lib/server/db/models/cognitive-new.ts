import { sqliteTable, text, integer, uniqueIndex } from 'drizzle-orm/sqlite-core';
import { sql } from 'drizzle-orm';
import { generate } from 'short-uuid';
import { user, session } from '../schema';
import type { ProtocolTrial } from '$lib/exercises/protocol/types';
export const protocolTrialNew = sqliteTable(
	'protocol_trial_new',
	{
		id: text('id').primaryKey().$defaultFn(generate),
		sessionId: text('session_id')
			.notNull()
			.references(() => session.id, { onDelete: 'cascade' }),
		trialIndex: integer('trial_index').notNull(),
		data: text('data', { mode: 'json' }).$type<ProtocolTrial>().notNull(),
		createdAt: text('created_at')
			.notNull()
			.default(sql`CURRENT_TIMESTAMP`)
	},
	(t) => [uniqueIndex('protocol_trial_new_session_index').on(t.sessionId, t.trialIndex)]
);
export type DailyItem = {
	id: string;
	section: string;
	title: string;
	skill: string;
	reason: 'Низкий скор' | 'Давно не обновлялся' | 'Первый замер';
	completedAt: string | null;
	completedSessionId?: string;
	cycleSummary?: import('$lib/cognitive/daily').CycleSummary;
};
export const dailyTrainingNew = sqliteTable(
	'daily_training_new',
	{
		id: text('id').primaryKey().$defaultFn(generate),
		userId: text('user_id')
			.notNull()
			.references(() => user.id),
		day: text('day').notNull(),
		timezone: text('timezone').notNull(),
		items: text('items', { mode: 'json' }).$type<DailyItem[]>().notNull(),
		createdAt: text('created_at')
			.notNull()
			.default(sql`CURRENT_TIMESTAMP`)
	},
	(t) => [uniqueIndex('daily_training_new_user_day').on(t.userId, t.day)]
);
export const cognitiveTrialNew = sqliteTable(
	'cognitive_trial_new',
	{
		id: text('id').primaryKey().$defaultFn(generate),
		sessionId: text('session_id')
			.notNull()
			.references(() => session.id, { onDelete: 'cascade' }),
		trialIndex: integer('trial_index').notNull(),
		data: text('data', { mode: 'json' })
			.$type<import('$lib/cognitive/stream').StreamTrial>()
			.notNull()
	},
	(t) => [uniqueIndex('cognitive_trial_new_session_index').on(t.sessionId, t.trialIndex)]
);
