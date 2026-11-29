import { asc, eq, inArray } from 'drizzle-orm';
import type { LibSQLDatabase } from 'drizzle-orm/libsql';
import type * as schema from './schema';
import { session } from './schema';
import { cognitiveTrialNew } from './models/cognitive-new';
import { campimetryAttemptV2, munsterbergFieldV2, trainerResponseV2 } from './models/trainer-v2';
import { trainerTests } from '$lib/cognitive/versions';
import type { SearchBoard } from '$lib/cognitive/search';
import type { StreamTrial } from '$lib/cognitive/stream';

type Db = LibSQLDatabase<typeof schema>;
type Tx = Parameters<Parameters<Db['transaction']>[0]>[0];

const fieldTypes = ['munsterberg'];
const colorTypes = ['campimetry'];
const responseTypes = trainerTests.filter(
	(type) => !fieldTypes.includes(type) && !colorTypes.includes(type)
);
const number = (value: unknown) => (typeof value === 'number' ? value : null);
const string = (value: unknown) => (typeof value === 'string' ? value : null);

export async function writeTrainerV2(
	tx: Tx,
	sessionId: string,
	type: string,
	trials: StreamTrial[]
) {
	if (!trials.length) return;
	if (fieldTypes.includes(type)) {
		await tx
			.insert(munsterbergFieldV2)
			.values(
				trials.map((trial) => {
					const board = trial.stimulus.board as SearchBoard;
					const findings = JSON.parse(trial.response ?? '[]') as {
						target: number;
						time: number;
					}[];
					return {
						sessionId,
						trialIndex: trial.trial,
						...board,
						findings,
						targetCount: board.targets.length,
						foundCount: findings.length,
						elapsedMs: trial.rt!,
						deadlineMs: trial.deadline
					};
				})
			)
			.onConflictDoNothing();
	} else if (colorTypes.includes(type)) {
		await tx
			.insert(campimetryAttemptV2)
			.values(
				trials.map((trial) => {
					const {
						attempt,
						stage,
						silhouette,
						color,
						channel,
						op,
						delta,
						maxDelta,
						time,
						...extra
					} = trial.stimulus.nativeRow as Record<string, unknown>;
					return {
						sessionId,
						trialIndex: trial.trial,
						attempt: number(attempt),
						stage: number(stage),
						silhouette: string(silhouette),
						color: string(color),
						channel: string(channel),
						direction: string(op),
						delta: number(delta),
						maxDelta: number(maxDelta),
						reactionMs: number(time),
						extra
					};
				})
			)
			.onConflictDoNothing();
	} else {
		for (let offset = 0; offset < trials.length; offset += 50) {
			await tx
				.insert(trainerResponseV2)
				.values(
					trials.slice(offset, offset + 50).map((trial) => {
						const {
							text,
							rule,
							expected,
							options,
							word,
							color,
							condition,
							operation,
							difficulty,
							truth,
							...stimulusDetails
						} = trial.stimulus;
						return {
							sessionId,
							trialIndex: trial.trial,
							part: trial.part,
							stimulusText: text,
							rule,
							expectedAnswer: expected,
							answer: trial.response,
							reactionMs: trial.rt,
							correct: trial.correct,
							timedOut: trial.timeout,
							deadlineMs: trial.deadline,
							options,
							word,
							stimulusColor: color,
							condition,
							operation: string(operation),
							difficulty: number(difficulty),
							stimulusTruth: truth,
							stimulusDetails
						};
					})
				)
				.onConflictDoNothing();
		}
	}
}

export async function readTrainerTrials(db: Db, sessions: { id: string; testType: string }[]) {
	const trials = new Map<string, StreamTrial[]>();
	const add = (id: string, trial: StreamTrial) => {
		const rows = trials.get(id);
		if (rows) rows.push(trial);
		else trials.set(id, [trial]);
	};
	// Keep each IN clause below the SQLite parameter limit, including large GTO sessions.
	for (let offset = 0; offset < sessions.length; offset += 400) {
		const batch = sessions.slice(offset, offset + 400);
		const idsFor = (types: readonly string[]) =>
			batch.filter((run) => types.includes(run.testType)).map((run) => run.id);
		const fields = idsFor(fieldTypes);
		const colors = idsFor(colorTypes);
		const responses = idsFor(responseTypes);
		const [fieldRows, colorRows, responseRows] = await Promise.all([
			fields.length
				? db
						.select()
						.from(munsterbergFieldV2)
						.where(inArray(munsterbergFieldV2.sessionId, fields))
				: [],
			colors.length
				? db
						.select()
						.from(campimetryAttemptV2)
						.where(inArray(campimetryAttemptV2.sessionId, colors))
				: [],
			responses.length
				? db
						.select()
						.from(trainerResponseV2)
						.where(inArray(trainerResponseV2.sessionId, responses))
				: []
		]);
		for (const row of fieldRows) {
			add(row.sessionId, {
				trial: row.trialIndex,
				part: 1,
				stimulus: {
					text: `Поле ${row.trialIndex}`,
					rule: 'munsterberg',
					expected: '',
					options: [],
					board: {
						rows: row.rows,
						columns: row.columns,
						cells: row.cells,
						targets: row.targets
					}
				},
				response: JSON.stringify(row.findings),
				rt: row.elapsedMs,
				correct: row.foundCount === row.targetCount,
				timeout: false,
				deadline: row.deadlineMs
			});
		}
		for (const row of colorRows) {
			const native = {
				...row.extra,
				attempt: row.attempt,
				stage: row.stage,
				silhouette: row.silhouette,
				color: row.color,
				channel: row.channel,
				op: row.direction,
				delta: row.delta,
				...(row.maxDelta !== null && { maxDelta: row.maxDelta }),
				time: row.reactionMs
			};
			add(row.sessionId, {
				trial: row.trialIndex,
				part: 1,
				stimulus: {
					text: row.color ?? `Проба ${row.trialIndex}`,
					rule: 'campimetry-test',
					expected: '',
					options: [],
					nativeRow: native
				},
				response: '',
				rt: row.reactionMs,
				correct: false,
				timeout: false,
				deadline: 120000
			});
		}
		for (const row of responseRows) {
			add(row.sessionId, {
				trial: row.trialIndex,
				part: row.part,
				stimulus: {
					...row.stimulusDetails,
					text: row.stimulusText,
					rule: row.rule,
					expected: row.expectedAnswer,
					options: row.options,
					...(row.word !== null && { word: row.word }),
					...(row.stimulusColor !== null && { color: row.stimulusColor }),
					...(row.condition !== null && { condition: row.condition }),
					...(row.operation !== null && { operation: row.operation }),
					...(row.difficulty !== null && { difficulty: row.difficulty }),
					...(row.stimulusTruth !== null && { truth: row.stimulusTruth })
				},
				response: row.answer,
				rt: row.reactionMs,
				correct: row.correct,
				timeout: row.timedOut,
				deadline: row.deadlineMs
			});
		}
		const fallback = batch
			.filter((run) => !trainerTests.includes(run.testType))
			.map((run) => run.id);
		if (fallback.length) {
			const rows = await db
				.select()
				.from(cognitiveTrialNew)
				.where(inArray(cognitiveTrialNew.sessionId, fallback));
			for (const row of rows) add(row.sessionId, row.data);
		}
	}
	for (const rows of trials.values()) rows.sort((a, b) => a.trial - b.trial);
	return trials;
}

export async function migrateTrainerTrials(db: Db) {
	for (;;) {
		const moved = await db.transaction(async (tx) => {
			const batch = await tx
				.select({
					id: cognitiveTrialNew.id,
					sessionId: cognitiveTrialNew.sessionId,
					testType: session.testType,
					trial: cognitiveTrialNew.data
				})
				.from(cognitiveTrialNew)
				.innerJoin(session, eq(cognitiveTrialNew.sessionId, session.id))
				.where(inArray(session.testType, [...trainerTests]))
				.orderBy(asc(cognitiveTrialNew.sessionId), asc(cognitiveTrialNew.trialIndex))
				.limit(200);
			const bySession = new Map<string, { testType: string; trials: StreamTrial[] }>();
			for (const row of batch) {
				const run = bySession.get(row.sessionId);
				if (run) run.trials.push(row.trial);
				else bySession.set(row.sessionId, { testType: row.testType, trials: [row.trial] });
			}
			for (const [id, run] of bySession)
				await writeTrainerV2(tx, id, run.testType, run.trials);
			if (batch.length) {
				await tx.delete(cognitiveTrialNew).where(
					inArray(
						cognitiveTrialNew.id,
						batch.map((row) => row.id)
					)
				);
			}
			return batch.length;
		});
		if (!moved) return;
	}
}
