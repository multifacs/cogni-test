import { evaluateNBackRows } from '$lib/exercises/nback-stream/quality';
import { validateNBackHistory } from '$lib/exercises/nback-stream/validate-history';
import type { NBackTrialRow } from '$lib/exercises/nback-stream/types';
import { isAgeResult, isTrainerResult, type Battery } from './test';
import { isCatalogType, sessionToTask } from '$lib/cognitive/tasks';
import { validateStream, historicalSplitMeta } from '$lib/cognitive/validation';
import type { StreamPayload } from '$lib/cognitive/stream';
import { isVersionedResult, trainerTests } from '$lib/cognitive/versions';
import { readTrainerTrials, writeTrainerV2 } from '../trainer-v2';
import { cognitiveTrialNew } from '../models/cognitive-new';
import { protocolTrialNew } from '../models/cognitive-new';
import { protocolTrial } from '../models/protocol';
import { protocolTypes, isProtocolType } from '$lib/exercises/protocol/config';
import { validateProtocolPayload } from '$lib/exercises/protocol/validation';
import { db } from '$lib/server/db';
import { session } from '$lib/server/db/schema';
import {
	mathAttempt,
	stroopAttempt,
	memoryAttempt,
	swallowAttempt,
	munsterbergAttempt,
	campimetryAttempt,
	numericStroopAttempt
} from '$lib/server/db/models/tests';
import {
	attentionAttempt,
	campimetryExerciseAttempt,
	corsiBlockAttempt,
	dotPositionAttempt,
	emojiAttempt,
	flankerAttempt,
	lettersAttempt,
	memoryMatchExerciseAttempt,
	nbackExerciseAttempt,
	numbersAttempt,
	origamiAttempt,
	picturesAttempt,
	ravenAttempt,
	rhythmAttempt,
	rotationAttempt,
	simonTaskAttempt,
	syllableFormationAttempt,
	wordMorphingExerciseAttempt
} from '$lib/server/db/models/exercises';
import type { MetaResult as TestMetaResult, RegularResults, TestType } from '$lib/tests/types';
import type {
	ExerciseResults,
	ExerciseType,
	MetaResult as ExerciseMetaResult
} from '$lib/exercises/types';

import { generate } from 'short-uuid';

import { eq, asc, type AnyColumn, type SQL } from 'drizzle-orm';
import type { SessionResult } from '$lib/shared/metrics';

export type AnySessionType = TestType | ExerciseType;
type AnyMetaResult = TestMetaResult | ExerciseMetaResult;

// Реестр из 17 гетерогенных drizzle-таблиц: дженерики PgTableWithColumns
// не сводятся к одному типу, а union ломает перегрузки db.insert/.findMany.
/* eslint-disable @typescript-eslint/no-explicit-any */
type AnyAttemptTable = any;
type AnyRelationalTable = any;
/* eslint-enable @typescript-eslint/no-explicit-any */

const attemptTableMap: Record<string, AnyAttemptTable> = {
	...Object.fromEntries(protocolTypes.map((type) => [type, protocolTrial])),
	math: mathAttempt,
	stroop: stroopAttempt,
	memory: memoryAttempt,
	swallow: swallowAttempt,
	munsterberg: munsterbergAttempt,
	campimetry: campimetryAttempt,
	numericStroop: numericStroopAttempt,
	attention: attentionAttempt,
	emoji: emojiAttempt,
	flanker: flankerAttempt,
	letters: lettersAttempt,
	memoryMatchExercise: memoryMatchExerciseAttempt,
	nbackExercise: nbackExerciseAttempt,
	numbers: numbersAttempt,
	origamiExercise: origamiAttempt,
	pictures: picturesAttempt,
	campimetryExercise: campimetryExerciseAttempt,
	ravenMatrices: ravenAttempt,
	wordMorphingExercise: wordMorphingExerciseAttempt,
	rhythm: rhythmAttempt,
	dotPosition: dotPositionAttempt,
	rotation: rotationAttempt,
	corsiBlock: corsiBlockAttempt,
	simonTask: simonTaskAttempt,
	syllableFormation: syllableFormationAttempt
};

function getQueryTableMap(): Record<string, AnyRelationalTable> {
	return {
		...Object.fromEntries(protocolTypes.map((type) => [type, db.query.protocolTrial])),
		math: db.query.mathAttempt,
		stroop: db.query.stroopAttempt,
		memory: db.query.memoryAttempt,
		swallow: db.query.swallowAttempt,
		munsterberg: db.query.munsterbergAttempt,
		campimetry: db.query.campimetryAttempt,
		numericStroop: db.query.numericStroopAttempt,
		attention: db.query.attentionAttempt,
		emoji: db.query.emojiAttempt,
		flanker: db.query.flankerAttempt,
		letters: db.query.lettersAttempt,
		memoryMatchExercise: db.query.memoryMatchExerciseAttempt,
		nbackExercise: db.query.nbackExerciseAttempt,
		numbers: db.query.numbersAttempt,
		origamiExercise: db.query.origamiAttempt,
		pictures: db.query.picturesAttempt,
		ravenMatrices: db.query.ravenAttempt,
		campimetryExercise: db.query.campimetryExerciseAttempt,
		wordMorphingExercise: db.query.wordMorphingExerciseAttempt,
		rhythm: db.query.rhythmAttempt,
		dotPosition: db.query.dotPositionAttempt,
		rotation: db.query.rotationAttempt,
		corsiBlock: db.query.corsiBlockAttempt,
		simonTask: db.query.simonTaskAttempt,
		syllableFormation: db.query.syllableFormationAttempt
	};
}

const orderByMap: Record<string, (fields: Record<string, AnyColumn>) => SQL> = {
	...Object.fromEntries(
		protocolTypes.map((type) => [type, (f: Record<string, AnyColumn>) => asc(f.trialIndex)])
	),
	math: (f) => asc(f.attempt),
	stroop: (f) => asc(f.attempt),
	memory: (f) => asc(f.attempt),
	swallow: (f) => asc(f.attempt),
	munsterberg: (f) => asc(f.attempt),
	campimetry: (f) => asc(f.attempt),
	numericStroop: (f) => asc(f.attempt),
	attention: (f) => asc(f.clickIndex),
	emoji: (f) => asc(f.trialIndex),
	flanker: (f) => asc(f.trialIndex),
	letters: (f) => asc(f.roundIndex),
	memoryMatchExercise: (f) => asc(f.attempt),
	nbackExercise: (f) => asc(f.clickIndex),
	numbers: (f) => asc(f.levelIndex),
	origamiExercise: (f) => asc(f.taskIndex),
	pictures: (f) => asc(f.questionIndex),
	campimetryExercise: (f) => asc(f.attempt),
	ravenMatrices: (f) => asc(f.taskIndex),
	wordMorphingExercise: (f) => asc(f.comboIndex),
	rhythm: (f) => asc(f.attempt),
	dotPosition: (f) => asc(f.attempt),
	rotation: (f) => asc(f.taskIndex),
	corsiBlock: (f) => asc(f.attempt),
	simonTask: (f) => asc(f.trialIndex),
	syllableFormation: (f) => asc(f.pairIndex)
};

function isUniqueConstraintError(err: unknown): boolean {
	let current: unknown = err;
	while (current) {
		const candidate = current as { code?: unknown; cause?: unknown };
		if (candidate && typeof candidate === 'object' && candidate.code === 'UNIQUE_CONSTRAINT')
			return true;
		const msg = current instanceof Error ? current.message : String(current);
		if (msg.includes('UNIQUE constraint failed')) return true;
		current = candidate?.cause;
	}
	return false;
}

async function insertAttempts(
	sessionId: string,
	sessionType: AnySessionType,
	attempts: object[]
): Promise<void> {
	const insertAttempt = attemptTableMap[sessionType];
	if (!insertAttempt) throw new Error(`Unknown session type: ${sessionType}`);
	if (!attempts.length) return;
	await db.insert(insertAttempt).values(
		attempts.map((attempt) => ({
			...attempt,
			sessionId
		}))
	);
}

export class SessionOwnershipError extends Error {
	constructor(public readonly sessionId: string) {
		super(`Session ${sessionId} belongs to a different user`);
		this.name = 'SessionOwnershipError';
	}
}

export async function postResult(
	results: RegularResults | ExerciseResults | AnyMetaResult | StreamPayload,
	sessionType: AnySessionType,
	userId: string,
	providedSessionId?: string,
	battery?: 'age'
): Promise<string> {
	const catalogTask = sessionToTask[sessionType] ?? sessionType;
	if (isCatalogType(catalogTask) && 'meta' in results && 'catalog_version' in results.meta) {
		const payload = validateStream(catalogTask, results);
		// Its origin is assigned by the endpoint, never by client metadata.
		delete (payload.meta as Record<string, unknown>).battery;
		if (battery) Object.assign(payload.meta, { battery });
		const id = providedSessionId ?? generate();
		await db.transaction(async (tx) => {
			const existing = await tx.query.session.findFirst({
				where: (f, { eq }) => eq(f.id, id)
			});
			if (existing) {
				const existingBattery = JSON.parse(existing.meta ?? '{}')?.battery;
				if (
					existing.userId !== userId ||
					existing.testType !== sessionType ||
					existingBattery !== battery
				)
					throw new SessionOwnershipError(id);
				return;
			}
			await tx
				.insert(session)
				.values({ id, testType: sessionType, userId, meta: JSON.stringify(payload.meta) });
			if (trainerTests.includes(sessionType)) {
				await writeTrainerV2(tx, id, sessionType, payload.results);
			} else if (payload.results.length) {
				await tx.insert(cognitiveTrialNew).values(
					payload.results.map((t) => ({
						sessionId: id,
						trialIndex: t.trial,
						data: t
					}))
				);
			}
		});
		return id;
	}
	if (isProtocolType(sessionType)) {
		const payload = validateProtocolPayload(sessionType, results);
		const id = providedSessionId ?? generate();
		await db.transaction(async (tx) => {
			const existing = await tx.query.session.findFirst({
				where: (f, { eq }) => eq(f.id, id)
			});
			if (existing) {
				if (existing.userId !== userId || existing.testType !== sessionType)
					throw new SessionOwnershipError(id);
				return;
			}
			await tx
				.insert(session)
				.values({ id, testType: sessionType, userId, meta: JSON.stringify(payload.meta) });
			if (payload.results.length)
				await tx.insert(protocolTrialNew).values(
					payload.results.map((t) => ({
						sessionId: id,
						trialIndex: t.trial_index,
						data: t
					}))
				);
		});
		return id;
	}
	const hasMeta = 'meta' in results;
	const attempts = (hasMeta ? results.results : results) as RegularResults | ExerciseResults;
	const meta = hasMeta ? JSON.stringify(results.meta) : undefined;
	if (sessionType === 'nbackExercise') {
		const rows = attempts as NBackTrialRow[];
		const evidence = validateNBackHistory(
			rows,
			hasMeta && !Array.isArray(results.meta) ? results.meta : undefined
		);
		const evaluation = evaluateNBackRows(rows);
		const id = providedSessionId ?? generate();
		await db.transaction(async (tx) => {
			const existing = await tx.query.session.findFirst({
				where: (s, { eq }) => eq(s.id, id)
			});
			if (existing) {
				if (existing.userId !== userId || existing.testType !== sessionType)
					throw new SessionOwnershipError(id);
				return;
			}
			await tx.insert(session).values({
				id,
				userId,
				testType: sessionType,
				meta: JSON.stringify({
					...evidence,
					nback_version: '1',
					eligible_for_profile: String(evaluation.valid),
					score: JSON.stringify(evaluation.score)
				})
			});
			for (let i = 0; i < rows.length; i += 50)
				await tx
					.insert(nbackExerciseAttempt)
					.values(rows.slice(i, i + 50).map((row) => ({ ...row, sessionId: id })));
		});
		return id;
	}

	const sessionId = providedSessionId ?? generate();

	try {
		await db.insert(session).values({
			id: sessionId,
			testType: sessionType,
			userId,
			meta
		});
	} catch (err) {
		if (isUniqueConstraintError(err)) {
			const existing = await db.query.session.findFirst({
				where: (fields, { eq }) => eq(fields.id, sessionId)
			});
			if (existing && existing.userId !== userId) {
				throw new SessionOwnershipError(sessionId);
			}
			if (existing) {
				const queryTableMap = getQueryTableMap();
				const attemptTable = queryTableMap[sessionType];
				if (!attemptTable)
					throw new Error(`Unknown session type: ${sessionType}`, { cause: err });
				const existingAttempts = await attemptTable.findMany({
					where: (fields: Record<string, AnyColumn>) => eq(fields.sessionId, sessionId)
				});
				if (existingAttempts.length > 0) {
					return sessionId;
				}
				// half-crash: session row inserted, attempts weren't → backfill
				await insertAttempts(sessionId, sessionType, attempts);
				return sessionId;
			}
		}
		throw err;
	}

	await insertAttempts(sessionId, sessionType, attempts);
	return sessionId;
}

export async function getSessionList(
	testType: AnySessionType,
	userId: string
): Promise<{ id: string; meta: string | null; createdAt: string }[]> {
	return db.query.session.findMany({
		columns: { id: true, meta: true, createdAt: true },
		where: (fields, { eq, and }) =>
			and(eq(fields.testType, testType), eq(fields.userId, userId)),
		orderBy: (fields, { desc }) => desc(fields.createdAt)
	});
}

export async function getResults(
	sessionType: AnySessionType,
	userId: string,
	battery?: Battery,
	sessionId?: string
): Promise<SessionResult[]> {
	const sessions = await db.query.session.findMany({
		where: (fields, { eq, and }) =>
			and(
				eq(fields.testType, sessionType),
				eq(fields.userId, userId),
				sessionId === undefined ? undefined : eq(fields.id, sessionId),
				battery === 'age'
					? isAgeResult
					: battery === 'trainer'
						? isTrainerResult
						: undefined
			),
		orderBy: (fields, { desc }) => desc(fields.createdAt)
	});

	const queryTableMap = getQueryTableMap();
	const attemptTable = queryTableMap[sessionType];
	if (!attemptTable) throw new Error(`Unknown session type: ${sessionType}`);

	const orderBy = orderByMap[sessionType];
	if (!orderBy) throw new Error(`Unknown session type: ${sessionType}`);

	const runs = sessions.map((run) => ({
		...run,
		parsedMeta: run.meta ? JSON.parse(run.meta) : undefined
	}));
	const versioned = await readTrainerTrials(
		db,
		runs.filter((run) => run.parsedMeta?.catalog_version === '1')
	);
	const results = [];

	for (const s of runs) {
		const sessionMeta = s.parsedMeta;
		if (sessionMeta?.catalog_version === '1') {
			results.push({
				sessionId: s.id,
				createdAt: s.createdAt,
				attempts: versioned.get(s.id) ?? [],
				meta: historicalSplitMeta(
					sessionToTask[sessionType] ?? sessionType,
					sessionMeta,
					versioned.get(s.id) ?? []
				)
			});
			continue;
		}
		const selectedTable =
			isProtocolType(sessionType) && sessionMeta?.protocol_version === '2'
				? db.query.protocolTrialNew
				: attemptTable;
		const attempts = await selectedTable.findMany({
			where: (fields: Record<string, AnyColumn>) => eq(fields.sessionId, s.id),
			orderBy
		});

		results.push({
			sessionId: s.id,
			createdAt: s.createdAt,
			attempts: isProtocolType(sessionType)
				? attempts.map((row: { data: unknown }) => row.data)
				: attempts,
			meta: sessionMeta
		});
	}

	return results;
}

export async function getLastResult(
	sessionType: AnySessionType,
	userId: string
): Promise<SessionResult | null> {
	const all = await getResults(sessionType, userId, 'age');
	return all.find(isVersionedResult) ?? all[0] ?? null;
}
