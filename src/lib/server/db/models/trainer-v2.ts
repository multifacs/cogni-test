import { integer, real, sqliteTable, text, primaryKey } from 'drizzle-orm/sqlite-core';
import { session } from '../schema';
import type { StreamStimulus } from '$lib/cognitive/stream';
import type { SearchBoard } from '$lib/cognitive/search';

const attemptKey = () => ({
	sessionId: text('session_id')
		.notNull()
		.references(() => session.id, { onDelete: 'cascade' }),
	trialIndex: integer('trial_index').notNull()
});

export const trainerResponseV2 = sqliteTable(
	'trainer_response_v2',
	{
		...attemptKey(),
		part: integer('part').notNull(),
		stimulusText: text('stimulus_text').notNull(),
		rule: text('rule').notNull(),
		word: text('word'),
		stimulusColor: text('stimulus_color'),
		condition: text('condition'),
		operation: text('operation'),
		difficulty: integer('difficulty'),
		stimulusTruth: integer('stimulus_truth', { mode: 'boolean' }),
		expectedAnswer: text('expected_answer').notNull(),
		answer: text('answer'),
		reactionMs: real('reaction_ms'),
		correct: integer('correct', { mode: 'boolean' }).notNull(),
		timedOut: integer('timed_out', { mode: 'boolean' }).notNull(),
		deadlineMs: integer('deadline_ms').notNull(),
		options: text('options', { mode: 'json' }).$type<string[]>().notNull(),
		stimulusDetails: text('stimulus_details', { mode: 'json' })
			.$type<Omit<StreamStimulus, 'text' | 'rule' | 'expected' | 'options'>>()
			.notNull()
	},
	(t) => [primaryKey({ columns: [t.sessionId, t.trialIndex] })]
);

type WordFinding = { target: number; time: number };

export const munsterbergFieldV2 = sqliteTable(
	'munsterberg_field_v2',
	{
		...attemptKey(),
		rows: integer('rows').notNull(),
		columns: integer('columns').notNull(),
		cells: text('cells', { mode: 'json' }).$type<SearchBoard['cells']>().notNull(),
		targets: text('targets', { mode: 'json' }).$type<SearchBoard['targets']>().notNull(),
		findings: text('findings', { mode: 'json' }).$type<WordFinding[]>().notNull(),
		targetCount: integer('target_count').notNull(),
		foundCount: integer('found_count').notNull(),
		elapsedMs: real('elapsed_ms').notNull(),
		deadlineMs: integer('deadline_ms').notNull()
	},
	(t) => [primaryKey({ columns: [t.sessionId, t.trialIndex] })]
);

export const campimetryAttemptV2 = sqliteTable(
	'campimetry_attempt_v2',
	{
		...attemptKey(),
		attempt: integer('attempt'),
		stage: integer('stage'),
		silhouette: text('silhouette'),
		color: text('color'),
		channel: text('channel'),
		direction: text('direction'),
		delta: real('delta'),
		maxDelta: real('max_delta'),
		reactionMs: real('reaction_ms'),
		extra: text('extra', { mode: 'json' }).$type<Record<string, unknown>>().notNull()
	},
	(t) => [primaryKey({ columns: [t.sessionId, t.trialIndex] })]
);
