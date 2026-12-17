import { defaults as scoringDefaults } from '$lib/gto/scoring';
import { gtoScoring } from '$lib/server/db/models/gto';
import { readTrainerTrials } from '$lib/server/db/trainer-v2';
import type { StreamTrial } from '$lib/cognitive/stream';
import { db } from '$lib/server/db';
import { session, user, profileSurvey } from '$lib/server/db/schema';
import {
	gtoSession,
	gtoSessionParticipant,
	gtoEditableMetric,
	gtoWordSet
} from '$lib/server/db/models/gto';
import {
	stroopAttempt,
	mathAttempt,
	munsterbergAttempt,
	campimetryAttempt,
	memoryAttempt,
	swallowAttempt
} from '$lib/server/db/models/tests';
import { ravenAttempt } from '$lib/server/db/models/exercises';
import { TASK_CLASS_LABELS } from '$lib/exercises/raven-matrices/results-adapter';
import type { TaskClass } from '$lib/exercises/raven-matrices/types';
import { generate } from 'short-uuid';
import { eq, and, asc, desc, sql, inArray, isNull } from 'drizzle-orm';
import { computeRemainingMs, GTO_WORDS_COOLDOWN_MS } from '$lib/gto/words-cooldown';
import { missingFieldLabels } from '$lib/survey-field-labels';
import type { GtoVerdict } from '$lib/gto/norms';
import { randomFromSeed, shuffle } from '$lib/exercises/protocol/generators';
import { enLexicon } from '$lib/lexicon-en';

export { missingFieldLabels as computeMissingSurveyFieldLabels };

// ─── Survey field list (mirrors user.ts) ────────────────────────────

const SURVEY_FIELDS = [
	'birthCity',
	'currentCityType',
	'education',
	'yearsNotQualified',
	'yearsQualifiedApplied',
	'yearsQualifiedNonApplied',
	'yearsProfessional',
	'yearsHighResponsibility',
	'currentOccupation',
	'jobPosition',
	'weeklyReading',
	'weeklyHousework',
	'weeklyHobby',
	'weeklyTech',
	'monthlySocial',
	'monthlyCulture',
	'monthlyGardening',
	'monthlyCaring',
	'monthlyVolunteer',
	'monthlyArtistic',
	'yearlyEvents',
	'yearlyTravel',
	'yearlyBookReading',
	'height',
	'weight',
	'dominantHand',
	'isAmbidextrous',
	'chronicDiseases',
	'smoking',
	'alcohol',
	'sports',
	'isGamer',
	'gtoId'
] as const;

function mean(arr: number[]): number | null {
	if (arr.length === 0) return null;
	return arr.reduce((sum, v) => sum + v, 0) / arr.length;
}

function stdDev(arr: number[]): number | null {
	if (arr.length < 2) return null;
	const avg = mean(arr)!;
	const variance = arr.reduce((sum, v) => sum + (v - avg) ** 2, 0) / arr.length;
	return Math.sqrt(variance);
}

function accuracy(correct: boolean[], total: number): number {
	if (total === 0) return 0;
	return correct.filter(Boolean).length / total;
}

function calculateAge(birthday: Date): number {
	const today = new Date();
	let age = today.getFullYear() - birthday.getFullYear();
	const m = today.getMonth() - birthday.getMonth();
	if (m < 0 || (m === 0 && today.getDate() < birthday.getDate())) age--;
	return age;
}

export function computeMissingSurveyFields(survey: Record<string, unknown> | null): string[] {
	if (!survey) return [...SURVEY_FIELDS];
	const missing: string[] = [];
	for (const field of SURVEY_FIELDS) {
		if (survey[field] === null || survey[field] === undefined || (typeof survey[field]==='string' && !String(survey[field]).trim())) {
			missing.push(field);
		}
	}
	return missing;
}

// ─── 1. createGtoSession ────────────────────────────────────────────

export async function createGtoSession(
	name: string,
	type: string,
	participantIds: string[]
): Promise<string> {
	return await db.transaction(async (tx) => {
		const gtoSessionId = generate();

		await tx.insert(gtoSession).values({
			id: gtoSessionId,
			name,
			type
		});

		const [template] = await tx.select().from(gtoScoring).where(eq(gtoScoring.key, "defaults"));
		await tx.insert(gtoScoring).values({key:gtoSessionId,config:template?.config??JSON.stringify(scoringDefaults())});
		if (participantIds.length > 0) {
			const surveys = await tx
				.select({ userId: profileSurvey.userId, gtoId: profileSurvey.gtoId })
				.from(profileSurvey)
				.where(inArray(profileSurvey.userId, participantIds));
			const ids = new Map(surveys.map((survey) => [survey.userId, survey.gtoId]));
			const participantRows = participantIds.map((userId) => ({
				id: generate(),
				gtoSessionId,
				userId,
				gtoId: ids.get(userId) ?? null,
				hasCompletedTests: false,
				hasSubmittedWords: false
			}));
			await tx.insert(gtoSessionParticipant).values(participantRows);

			await tx.insert(gtoEditableMetric).values(
				participantRows.map((p) => ({
					id: generate(),
					participantId: p.id
				}))
			);
		}

		return gtoSessionId;
	});
}

// ─── 2. getGtoSessions ─────────────────────────────────────────────

export type GtoSessionListItem = {
	id: string;
	name: string;
	type: string;
	status: string;
	createdAt: string;
	participantCount: number;
};

export async function getGtoSessions(): Promise<GtoSessionListItem[]> {
	const sessions = await db.select().from(gtoSession).orderBy(desc(gtoSession.createdAt));

	const counts = await db
		.select({
			gtoSessionId: gtoSessionParticipant.gtoSessionId,
			count: sql<number>`count(*)`.as('count')
		})
		.from(gtoSessionParticipant)
		.where(eq(gtoSessionParticipant.hasCompletedTests,true))
		.groupBy(gtoSessionParticipant.gtoSessionId);

	const countMap = new Map(counts.map((c) => [c.gtoSessionId, c.count]));

	return sessions.map((s) => ({
		id: s.id,
		name: s.name,
		type: s.type,
		status: s.status,
		createdAt: s.createdAt,
		participantCount: countMap.get(s.id) ?? 0
	}));
}

// ─── 3. getGtoSessionById ──────────────────────────────────────────

export type GtoSessionDetail = {
	id: string;
	name: string;
	type: string;
	status: string;
	createdAt: string;
	participants: GtoSessionParticipantDetail[];
};

export type GtoSessionParticipantDetail = {
	id: string;
	userId: string;
	gtoId: string | null;
	firstname: string;
	lastname: string;
	birthday: Date;
	sex: 'male' | 'female';
	hasCompletedTests: boolean;
	hasSubmittedWords: boolean;
	currentTestIndex: number;
	wordScore: number | null;
	submittedWords: string[] | null;
	wordSetId: string | null;
	wordSetSelectedAt: string | null;
	editableMetrics: GtoEditableMetricDetail;
};

export type GtoEditableMetricDetail = {
	id: string | null;
	balanceTest: string | null;
	mazeQ1: number | null;
	mazeQ2: number | null;
	mazeQ3: number | null;
	mazeVRNumber: number | null;
	mazeVRFileName: string | null;
	buttonTestNumber: number | null;
	buttonTestFileName: string | null;
	logic: number | null;
	wordSetNumber: number | null;
	verdict: GtoVerdict | null;
};

export async function getGtoSessionById(id: string): Promise<GtoSessionDetail> {
	const [gtoSessionRow] = await db.select().from(gtoSession).where(eq(gtoSession.id, id));

	if (!gtoSessionRow) {
		throw new Error(`GTO session not found: ${id}`);
	}

	// Participants + user info + editable metrics
	const participantRows = await db
		.select({
			participantId: gtoSessionParticipant.id,
			userId: gtoSessionParticipant.userId,
			gtoId: gtoSessionParticipant.gtoId,
			hasCompletedTests: gtoSessionParticipant.hasCompletedTests,
			hasSubmittedWords: gtoSessionParticipant.hasSubmittedWords,
			currentTestIndex: gtoSessionParticipant.currentTestIndex,
			wordScore: gtoSessionParticipant.wordScore,
			submittedWords: gtoSessionParticipant.submittedWords,
			wordSetId: gtoSessionParticipant.wordSetId,
			wordSetSelectedAt: gtoSessionParticipant.wordSetSelectedAt,
			firstname: user.firstname,
			lastname: user.lastname,
			birthday: user.birthday,
			sex: user.sex,
			metricId: gtoEditableMetric.id,
			balanceTest: gtoEditableMetric.balanceTest,
			mazeQ1: gtoEditableMetric.mazeQ1,
			mazeQ2: gtoEditableMetric.mazeQ2,
			mazeQ3: gtoEditableMetric.mazeQ3,
			mazeVRNumber: gtoEditableMetric.mazeVRNumber,
			mazeVRFileName: gtoEditableMetric.mazeVRFileName,
			buttonTestNumber: gtoEditableMetric.buttonTestNumber,
			buttonTestFileName: gtoEditableMetric.buttonTestFileName,
			logic: gtoEditableMetric.logic,
			wordSetNumber: gtoEditableMetric.wordSetNumber,
			verdict: gtoEditableMetric.verdict
		})
		.from(gtoSessionParticipant)
		.innerJoin(user, eq(user.id, gtoSessionParticipant.userId))
		.leftJoin(gtoEditableMetric, eq(gtoEditableMetric.participantId, gtoSessionParticipant.id))
		.where(eq(gtoSessionParticipant.gtoSessionId, id));

	const participants: GtoSessionParticipantDetail[] = participantRows.map((row) => ({
		id: row.participantId,
		userId: row.userId,
		gtoId: row.gtoId,
		firstname: row.firstname,
		lastname: row.lastname,
		birthday: row.birthday,
		sex: row.sex,
		hasCompletedTests: row.hasCompletedTests,
		hasSubmittedWords: row.hasSubmittedWords,
		currentTestIndex: row.currentTestIndex,
		wordScore: row.wordScore,
		submittedWords: row.submittedWords ? JSON.parse(row.submittedWords) : null,
		wordSetId: row.wordSetId,
		wordSetSelectedAt: row.wordSetSelectedAt,
		editableMetrics: {
			id: row.metricId,
			balanceTest: row.balanceTest,
			mazeQ1: row.mazeQ1,
			mazeQ2: row.mazeQ2,
			mazeQ3: row.mazeQ3,
			mazeVRNumber: row.mazeVRNumber,
			mazeVRFileName: row.mazeVRFileName,
			buttonTestNumber: row.buttonTestNumber,
			buttonTestFileName: row.buttonTestFileName,
			logic: row.logic,
			wordSetNumber: row.wordSetNumber,
			verdict: row.verdict
		}
	}));

	// Words
	return {
		id: gtoSessionRow.id,
		name: gtoSessionRow.name,
		type: gtoSessionRow.type,
		status: gtoSessionRow.status,
		createdAt: gtoSessionRow.createdAt,
		participants
	};
}

// ─── 4. updateGtoSessionName ───────────────────────────────────────

export async function updateGtoSessionName(id: string, name: string): Promise<void> {
	const result = await db.update(gtoSession).set({ name }).where(eq(gtoSession.id, id));

	if (result.rowsAffected === 0) {
		throw new Error(`GTO session not found: ${id}`);
	}
}

// ─── 5. completeGtoSession ────────────────────────────────────────

export async function completeGtoSession(id: string): Promise<void> {
	const result = await db
		.update(gtoSession)
		.set({ status: 'completed' })
		.where(eq(gtoSession.id, id));

	if (result.rowsAffected === 0) {
		throw new Error(`GTO session not found: ${id}`);
	}
}

export async function pauseGtoSession(id: string): Promise<void> {
	const result = await db
		.update(gtoSession)
		.set({ status: 'paused' })
		.where(eq(gtoSession.id, id));

	if (result.rowsAffected === 0) {
		throw new Error(`GTO session not found: ${id}`);
	}
}

export async function resumeGtoSession(id: string): Promise<void> {
	const result = await db
		.update(gtoSession)
		.set({ status: 'active' })
		.where(eq(gtoSession.id, id));

	if (result.rowsAffected === 0) {
		throw new Error(`GTO session not found: ${id}`);
	}
}

// ─── 6. getActiveGtoSessionsForUser ────────────────────────────────

export type ActiveGtoSessionForUser = {
	isMemorizingWords: boolean;
	wordSetId: string | null;
	wordSetSelectedAt: string | null;
	gtoSessionId: string;
	gtoId: string | null;
	name: string;
	status: string;
	hasCompletedTests: boolean;
	hasSubmittedWords: boolean;
	currentTestIndex: number;
};

export async function getActiveGtoSessionsForUser(
	userId: string
): Promise<ActiveGtoSessionForUser[]> {
	const rows = await db
		.select({
			gtoSessionId: gtoSessionParticipant.gtoSessionId,
			gtoId: gtoSessionParticipant.gtoId,
			name: gtoSession.name,
			status: gtoSession.status,
			hasCompletedTests: gtoSessionParticipant.hasCompletedTests,
			hasSubmittedWords: gtoSessionParticipant.hasSubmittedWords,
			currentTestIndex: gtoSessionParticipant.currentTestIndex,
			wordSetId: gtoSessionParticipant.wordSetId,
			wordSetSelectedAt: gtoSessionParticipant.wordSetSelectedAt,
			isMemorizingWords: gtoSessionParticipant.isMemorizingWords
		})
		.from(gtoSessionParticipant)
		.innerJoin(gtoSession, eq(gtoSession.id, gtoSessionParticipant.gtoSessionId))
		.where(
			and(
				eq(gtoSessionParticipant.userId, userId),
				inArray(gtoSession.status, ['active', 'paused'])
			)
		);

	return rows;
}

// ─── 6b. getCompletedGtoSessionsForUser ────────────────────────────

export type CompletedGtoSessionForUser = {
	gtoSessionId: string;
	gtoId: string | null;
	name: string;
	status: string;
	createdAt: string;
	hasCompletedTests: boolean;
	hasSubmittedWords: boolean;
	currentTestIndex: number;
	wordScore: number | null;
};

export async function getCompletedGtoSessionsForUser(
	userId: string
): Promise<CompletedGtoSessionForUser[]> {
	const rows = await db
		.select({
			gtoSessionId: gtoSessionParticipant.gtoSessionId,
			gtoId: gtoSessionParticipant.gtoId,
			name: gtoSession.name,
			status: gtoSession.status,
			createdAt: gtoSession.createdAt,
			hasCompletedTests: gtoSessionParticipant.hasCompletedTests,
			hasSubmittedWords: gtoSessionParticipant.hasSubmittedWords,
			currentTestIndex: gtoSessionParticipant.currentTestIndex,
			wordScore: gtoSessionParticipant.wordScore
		})
		.from(gtoSessionParticipant)
		.innerJoin(gtoSession, eq(gtoSession.id, gtoSessionParticipant.gtoSessionId))
		.where(and(eq(gtoSessionParticipant.userId, userId), eq(gtoSession.status, 'completed')))
		.orderBy(desc(gtoSession.createdAt));

	return rows;
}

// ─── 7. markParticipantTestsCompleted ──────────────────────────────

export async function markParticipantTestsCompleted(
	gtoSessionId: string,
	userId: string
): Promise<void> {
	const result = await db
		.update(gtoSessionParticipant)
		.set({ hasCompletedTests: true })
		.where(
			and(
				eq(gtoSessionParticipant.gtoSessionId, gtoSessionId),
				eq(gtoSessionParticipant.userId, userId),
				eq(gtoSessionParticipant.hasCompletedTests, false)
			)
		);

	if (result.rowsAffected === 0) {
		const [participant] = await db
			.select()
			.from(gtoSessionParticipant)
			.where(
				and(
					eq(gtoSessionParticipant.gtoSessionId, gtoSessionId),
					eq(gtoSessionParticipant.userId, userId)
				)
			);

		if (!participant) {
			throw new Error(`Participant not found for session ${gtoSessionId} and user ${userId}`);
		}
		if (participant.hasCompletedTests) {
			throw new Error('Tests already marked as completed for this participant');
		}
	}
}

// ─── 8. submitWordScore ───────────────────────────────────────────

export async function submitWordScore(
	gtoSessionId: string,
	userId: string,
	score: number
): Promise<void> {
	if (score < 0 || score > 5) {
		throw new Error('Word score must be between 0 and 5');
	}

	const result = await db
		.update(gtoSessionParticipant)
		.set({ wordScore: score, hasSubmittedWords: true })
		.where(
			and(
				eq(gtoSessionParticipant.gtoSessionId, gtoSessionId),
				eq(gtoSessionParticipant.userId, userId),
				eq(gtoSessionParticipant.hasSubmittedWords, false)
			)
		);

	if (result.rowsAffected === 0) {
		const [participant] = await db
			.select()
			.from(gtoSessionParticipant)
			.where(
				and(
					eq(gtoSessionParticipant.gtoSessionId, gtoSessionId),
					eq(gtoSessionParticipant.userId, userId)
				)
			);

		if (!participant) {
			throw new Error(`Participant not found for session ${gtoSessionId} and user ${userId}`);
		}
		if (participant.hasSubmittedWords) {
			throw new Error('Word score already submitted for this participant');
		}
	}
}

// ─── 8b. saveSubmittedWords ──────────────────────────────────────
// Stores the participant's typed words. If a word set is assigned, also scores them.
// If no word set is assigned yet, stores words for later scoring.

export async function saveSubmittedWords(
	gtoSessionId: string,
	userId: string,
	words: string[]
): Promise<{ score: number | null; pending: boolean }> {
	const [participant] = await db
		.select()
		.from(gtoSessionParticipant)
		.where(
			and(
				eq(gtoSessionParticipant.gtoSessionId, gtoSessionId),
				eq(gtoSessionParticipant.userId, userId)
			)
		);

	if (!participant) {
		throw new Error(`Participant not found for session ${gtoSessionId} and user ${userId}`);
	}
	if (participant.hasSubmittedWords) {
		throw new Error('Words already submitted for this participant');
	}

	const wordsJson = JSON.stringify(words);

	if (participant.wordSetId) {
		// Word set already assigned — score now
		const { words: sessionWords, wordsEn } = await getScorableWordSet(participant.wordSetId);
		function normalize(w: string): string {
			return w.toLowerCase().replace(/ё/g, 'е').trim();
		}
		let score = 0;
		for (let i = 0; i < sessionWords.length; i++) {
			const submitted = normalize(words[i] || '');
			// Участник запоминал в той локали, в которой играл: позиция
			// засчитывается при совпадении с RU или EN вариантом слова.
			if (normalize(sessionWords[i]) === submitted) score++;
			else {
				const en = wordsEn[i];
				if (en && normalize(en) === submitted) score++;
			}
		}

		await db
			.update(gtoSessionParticipant)
			.set({
				submittedWords: wordsJson,
				wordScore: score,
				hasSubmittedWords: true
			})
			.where(eq(gtoSessionParticipant.id, participant.id));

		return { score, pending: false };
	} else {
		// No word set yet — store words, mark as submitted but score is pending
		await db
			.update(gtoSessionParticipant)
			.set({
				submittedWords: wordsJson,
				hasSubmittedWords: true
			})
			.where(eq(gtoSessionParticipant.id, participant.id));

		return { score: null, pending: true };
	}
}

// ─── 8c. rescoreSubmittedWords ───────────────────────────────────
// Called when admin assigns a word set to a participant who already submitted words.
// Computes and saves the score.

export async function rescoreSubmittedWords(
	participantId: string,
	wordSetId: string
): Promise<number> {
	const [participant] = await db
		.select()
		.from(gtoSessionParticipant)
		.where(eq(gtoSessionParticipant.id, participantId));

	if (!participant || !participant.submittedWords) {
		return 0;
	}

	const words: string[] = JSON.parse(participant.submittedWords);
	const { words: sessionWords, wordsEn } = await getScorableWordSet(wordSetId);

	function normalize(w: string): string {
		return w.toLowerCase().replace(/ё/g, 'е').trim();
	}
	let score = 0;
	for (let i = 0; i < sessionWords.length; i++) {
		const submitted = normalize(words[i] || '');
		if (normalize(sessionWords[i]) === submitted) score++;
		else {
			const en = wordsEn[i];
			if (en && normalize(en) === submitted) score++;
		}
	}

	await db
		.update(gtoSessionParticipant)
		.set({ wordScore: score, wordSetId })
		.where(eq(gtoSessionParticipant.id, participantId));

	return score;
}

// ─── 9. updateEditableMetrics ──────────────────────────────────────

export type EditableMetricUpdate = Partial<{
	balanceTest: string;
	mazeQ1: number;
	mazeQ2: number;
	mazeQ3: number;
	mazeVRNumber: number;
	mazeVRFileName: string;
	buttonTestNumber: number;
	buttonTestFileName: string;
	logic: number;
	wordSetNumber: number;
	verdict: GtoVerdict | null;
}>;

export async function updateEditableMetrics(
	participantId: string,
	metrics: EditableMetricUpdate
): Promise<void> {
	const result = await db
		.update(gtoEditableMetric)
		.set(metrics)
		.where(eq(gtoEditableMetric.participantId, participantId));

	if (result.rowsAffected === 0) {
		throw new Error(`Editable metrics not found for participant: ${participantId}`);
	}
}

// ─── 10. getGtoSessionMetrics ──────────────────────────────────────

export type StroopStageMetrics = {
	meanTime: number | null;
	stdDevTime: number | null;
	accuracy: number;
};

export type SimpleTestMetrics = {
	meanTime: number | null;
	stdDevTime: number | null;
	accuracy: number;
};

export type MunsterbergMetrics = {
 table?: number;
	meanTime: number | null;
	stdDevTime: number | null;
	fractionGuessed: number;
	totalWordsHidden: number;
};

export type CampimetryStageMetrics = {
	meanTime: number | null;
	stdDevTime: number | null;
	meanDelta: number | null;
};

export type CampimetryBreakdown = {
	underPress: number;
	exact: number;
	overPress: number;
};

export type CampimetryMetrics = {
	stage1: CampimetryStageMetrics;
	stage2: CampimetryStageMetrics;
	stage2Breakdown: CampimetryBreakdown;
};

export type RavenDifficultyLevelMetrics = {
	correct: number;
	total: number;
	accuracy: number;
};

export type RavenDifficultyBreakdown = {
	level1: RavenDifficultyLevelMetrics;
	level2: RavenDifficultyLevelMetrics;
	level3: RavenDifficultyLevelMetrics;
};

export type RavenTaskClassBreakdown = Record<
	string,
	{ correct: number; total: number; label: string }
>;

export type RavenMetrics = {
	totalQuestions: number;
	correctCount: number;
	accuracy: number;
	averageResponseTimeMs: number;
	byDifficulty: RavenDifficultyBreakdown;
	byTaskClass: RavenTaskClassBreakdown;
};

export type ParticipantMetrics = {
	participantId: string;
	userId: string;
	firstname: string;
	lastname: string;
	email: string | null;
	sex: string;
	age: number;
	missingSurveyFields: string[];
	stroop: { stage1: StroopStageMetrics; stage2: StroopStageMetrics; stage3: StroopStageMetrics };
	math: SimpleTestMetrics;
	munsterberg: MunsterbergMetrics;
	campimetry: CampimetryMetrics;
	memory: SimpleTestMetrics;
	swallow: SimpleTestMetrics & { totalTime: number };
	raven: RavenMetrics;
	editableMetrics: GtoEditableMetricDetail;
	wordScore: number | null;
	submittedWords: string[] | null;
};

export type GtoTestSessionRow = {
	id: string;
	testType: string;
	meta: string | null;
	userId: string;
	gtoSessionId: string | null;
	createdAt: string;
	rowid: number;
};

export function latestTestSessionByType<
	T extends { testType: string; createdAt: string; rowid: number }
>(sessions: T[]): Map<string, T> {
	const map = new Map<string, T>();
	for (const s of sessions) {
		const existing = map.get(s.testType);
		if (!existing) {
			map.set(s.testType, s);
			continue;
		}
		// Sort by createdAt desc, then rowid desc
		if (
			s.createdAt > existing.createdAt ||
			(s.createdAt === existing.createdAt && s.rowid > existing.rowid)
		) {
			map.set(s.testType, s);
		}
	}
	return map;
}

export async function getGtoSessionMetrics(gtoSessionId: string, table = 1): Promise<ParticipantMetrics[]> {
	const sessionDetail = await getGtoSessionById(gtoSessionId);

	if (sessionDetail.participants.length === 0) {
		return [];
	}

	const userIds = sessionDetail.participants.map((p) => p.userId);

	// Batch load surveys
	const surveyRows = userIds.length
		? await db.select().from(profileSurvey).where(inArray(profileSurvey.userId, userIds))
		: [];
	const surveyMap = new Map(surveyRows.map((s) => [s.userId, s]));

	// Batch load all test sessions for this GTO session
	const allTestSessions = await db
		.select({
			id: session.id,
			testType: session.testType,
			meta: session.meta,
			userId: session.userId,
			gtoSessionId: session.gtoSessionId,
			createdAt: session.createdAt,
			rowid: sql<number>`rowid`.as('rowid')
		})
		.from(session)
		.where(and(eq(session.gtoSessionId, gtoSessionId), inArray(session.userId, userIds)));

	const versionedBySession = await readTrainerTrials(
		db,
		allTestSessions.filter((run) => {
			try {
				return run.meta && JSON.parse(run.meta).catalog_version === '1';
			} catch {
				return false;
			}
		})
	);
	const versionedStats = (trials: StreamTrial[]) => {
		const times = trials.flatMap((t) =>
			t.correct && t.rt !== null && t.rt >= 300 ? [t.rt] : []
		);
		return {
			meanTime: mean(times),
			stdDevTime: stdDev(times),
			accuracy: trials.length ? trials.filter((t) => t.correct).length / trials.length : 0
		};
	};

	const testSessionsByUser = new Map<string, (typeof allTestSessions)[number][]>();
	for (const ts of allTestSessions) {
		const list = testSessionsByUser.get(ts.userId) ?? [];
		list.push(ts);
		testSessionsByUser.set(ts.userId, list);
	}

	// Collect all session IDs for each test type
	const stroopSessionIds: string[] = [];
	const mathSessionIds: string[] = [];
	const munsterbergSessionIds: string[] = [];
	const campimetrySessionIds: string[] = [];
	const memorySessionIds: string[] = [];
	const swallowSessionIds: string[] = [];
	const ravenSessionIds: string[] = [];

	for (const ts of allTestSessions) {
		switch (ts.testType) {
			case 'stroop':
				stroopSessionIds.push(ts.id);
				break;
			case 'math':
				mathSessionIds.push(ts.id);
				break;
			case 'munsterberg':
				munsterbergSessionIds.push(ts.id);
				break;
			case 'campimetry':
				campimetrySessionIds.push(ts.id);
				break;
			case 'memory':
				memorySessionIds.push(ts.id);
				break;
			case 'swallow':
				swallowSessionIds.push(ts.id);
				break;
			case 'ravenMatrices':
				ravenSessionIds.push(ts.id);
				break;
		}
	}

	// Batch load attempts
	const [
		stroopAttempts,
		mathAttempts,
		munsterbergAttempts,
		campimetryAttempts,
		memoryAttempts,
		swallowAttempts,
		ravenAttempts
	] = await Promise.all([
		stroopSessionIds.length
			? db
					.select()
					.from(stroopAttempt)
					.where(inArray(stroopAttempt.sessionId, stroopSessionIds))
			: [],
		mathSessionIds.length
			? db.select().from(mathAttempt).where(inArray(mathAttempt.sessionId, mathSessionIds))
			: [],
		munsterbergSessionIds.length
			? db
					.select()
					.from(munsterbergAttempt)
					.where(inArray(munsterbergAttempt.sessionId, munsterbergSessionIds))
			: [],
		campimetrySessionIds.length
			? db
					.select()
					.from(campimetryAttempt)
					.where(inArray(campimetryAttempt.sessionId, campimetrySessionIds))
			: [],
		memorySessionIds.length
			? db
					.select()
					.from(memoryAttempt)
					.where(inArray(memoryAttempt.sessionId, memorySessionIds))
			: [],
		swallowSessionIds.length
			? db
					.select()
					.from(swallowAttempt)
					.where(inArray(swallowAttempt.sessionId, swallowSessionIds))
			: [],
		ravenSessionIds.length
			? db.select().from(ravenAttempt).where(inArray(ravenAttempt.sessionId, ravenSessionIds))
			: []
	]);

	// Index attempts by sessionId
	function indexBySessionId<T extends { sessionId: string }>(rows: T[]): Map<string, T[]> {
		const map = new Map<string, T[]>();
		for (const row of rows) {
			const list = map.get(row.sessionId) ?? [];
			list.push(row);
			map.set(row.sessionId, list);
		}
		return map;
	}

	const stroopAttemptsMap = indexBySessionId(stroopAttempts);
	const mathAttemptsMap = indexBySessionId(mathAttempts);
	const munsterbergAttemptsMap = indexBySessionId(munsterbergAttempts);
	const campimetryAttemptsMap = indexBySessionId(campimetryAttempts);
	const memoryAttemptsMap = indexBySessionId(memoryAttempts);
	const swallowAttemptsMap = indexBySessionId(swallowAttempts);
	const ravenAttemptsMap = indexBySessionId(ravenAttempts);

	// Build per-user metrics
	const metrics: ParticipantMetrics[] = [];

	for (const participant of sessionDetail.participants) {
		const age = calculateAge(participant.birthday);

		const survey = surveyMap.get(participant.userId);
		const missingSurveyFields = computeMissingSurveyFields(survey ?? null);

		const testSessions = testSessionsByUser.get(participant.userId) ?? [];
		const latestByType = latestTestSessionByType(testSessions);

		// ─── Stroop ─────────────────────────────────────────────
		const stroopSession = latestByType.get('stroop');
		const stroopMetrics: ParticipantMetrics['stroop'] = {
			stage1: { meanTime: null, stdDevTime: null, accuracy: 0 },
			stage2: { meanTime: null, stdDevTime: null, accuracy: 0 },
			stage3: { meanTime: null, stdDevTime: null, accuracy: 0 }
		};

		if (stroopSession) {
			const attempts = stroopAttemptsMap.get(stroopSession.id) ?? [];
			for (const stage of [1, 2, 3] as const) {
				const stageAttempts = attempts.filter((a) => a.stage === stage);
				const times = stageAttempts.map((a) => a.time);
				const correctness = stageAttempts.map((a) => a.isCorrect);
				stroopMetrics[`stage${stage as 1 | 2 | 3}`] = {
					meanTime: mean(times),
					stdDevTime: stdDev(times),
					accuracy: accuracy(correctness, stageAttempts.length)
				};
			}
		}

		// ─── Math ───────────────────────────────────────────────
		const mathSession = latestByType.get('math');
		let mathMetrics: SimpleTestMetrics = { meanTime: null, stdDevTime: null, accuracy: 0 };

		if (mathSession) {
			const attempts = mathAttemptsMap.get(mathSession.id) ?? [];
			const times = attempts.map((a) => a.time);
			const correctness = attempts.map((a) => a.isCorrect);
			mathMetrics = {
				meanTime: mean(times),
				stdDevTime: stdDev(times),
				accuracy: accuracy(correctness, attempts.length)
			};
		}

		// ─── Munsterberg ────────────────────────────────────────
		const munsterbergSession = latestByType.get('munsterberg');
		let munsterbergMetrics: MunsterbergMetrics = {
			meanTime: null,
			stdDevTime: null,
			fractionGuessed: 0,
			totalWordsHidden: 0
		};

		if (munsterbergSession && table === 1) {
			const attempts = munsterbergAttemptsMap.get(munsterbergSession.id) ?? [];
			const times = attempts.map((a) => a.time);
			const guessedCount = attempts.filter((a) => a.guessed).length;
			const totalWordsHidden = attempts.length;
			munsterbergMetrics = {
				meanTime: mean(times),
				stdDevTime: stdDev(times),
				fractionGuessed: totalWordsHidden > 0 ? guessedCount / totalWordsHidden : 0,
				totalWordsHidden
			};
		}

		// ─── Campimetry ────────────────────────────────────────
		const campimetrySession = latestByType.get('campimetry');
		const campimetryMetrics: CampimetryMetrics = {
			stage1: { meanTime: null, stdDevTime: null, meanDelta: null },
			stage2: { meanTime: null, stdDevTime: null, meanDelta: null },
			stage2Breakdown: { underPress: 0, exact: 0, overPress: 0 }
		};

		if (campimetrySession) {
			const attempts = campimetryAttemptsMap.get(campimetrySession.id) ?? [];

			// Stage 1
			const stage1Attempts = attempts.filter((a) => a.stage === 1);
			const stage1Times = stage1Attempts.map((a) => a.time);
			const stage1Deltas = stage1Attempts.map((a) => a.delta);
			campimetryMetrics.stage1 = {
				meanTime: mean(stage1Times),
				stdDevTime: stdDev(stage1Times),
				meanDelta: mean(stage1Deltas)
			};

			// Stage 2
			const stage2Attempts = attempts.filter((a) => a.stage === 2);
			const stage2Times = stage2Attempts.map((a) => a.time);
			const stage2Deltas = stage2Attempts.map((a) => a.delta);
			campimetryMetrics.stage2 = {
				meanTime: mean(stage2Times),
				stdDevTime: stdDev(stage2Times),
				meanDelta: mean(stage2Deltas)
			};

			// Stage 2 breakdown
			campimetryMetrics.stage2Breakdown = {
				underPress: stage2Attempts.filter((a) => a.delta > 0).length,
				exact: stage2Attempts.filter((a) => a.delta === 0).length,
				overPress: stage2Attempts.filter((a) => a.delta < 0).length
			};
		}

		// ─── Memory ─────────────────────────────────────────────
		const memorySession = latestByType.get('memory');
		let memoryMetrics: SimpleTestMetrics = { meanTime: null, stdDevTime: null, accuracy: 0 };

		if (memorySession) {
			const attempts = memoryAttemptsMap.get(memorySession.id) ?? [];
			const times = attempts.map((a) => a.time);
			const correctness = attempts.map((a) => a.isCorrect);
			memoryMetrics = {
				meanTime: mean(times),
				stdDevTime: stdDev(times),
				accuracy: accuracy(correctness, attempts.length)
			};
		}

		// ─── Swallow ────────────────────────────────────────────
		const swallowSession = latestByType.get('swallow');
		let swallowMetrics: SimpleTestMetrics & { totalTime: number } = {
			meanTime: null,
			stdDevTime: null,
			accuracy: 0,
			totalTime: 0
		};

		if (swallowSession) {
			const attempts = swallowAttemptsMap.get(swallowSession.id) ?? [];
			const times = attempts.map((a) => a.time);
			const correctness = attempts.map((a) => a.isCorrect);
			swallowMetrics = {
				meanTime: mean(times),
				stdDevTime: stdDev(times),
				accuracy: accuracy(correctness, attempts.length),
				totalTime: times.reduce((sum, v) => sum + v, 0)
			};
		}

		// ─── Raven ──────────────────────────────────────────────
		const ravenSession = latestByType.get('ravenMatrices');
		let ravenMetrics: RavenMetrics = {
			totalQuestions: 0,
			correctCount: 0,
			accuracy: 0,
			averageResponseTimeMs: 0,
			byDifficulty: {
				level1: { correct: 0, total: 0, accuracy: 0 },
				level2: { correct: 0, total: 0, accuracy: 0 },
				level3: { correct: 0, total: 0, accuracy: 0 }
			},
			byTaskClass: {}
		};

		if (ravenSession) {
			const attempts = ravenAttemptsMap.get(ravenSession.id) ?? [];
			const totalQuestions = attempts.length;
			const correctCount = attempts.filter((a) => a.isCorrect).length;
			const totalDurationMs = attempts.reduce((sum, a) => sum + a.responseTimeMs, 0);
			const avgTime = totalQuestions ? Math.round(totalDurationMs / totalQuestions) : 0;

			const byDifficulty: RavenDifficultyBreakdown = {
				level1: { correct: 0, total: 0, accuracy: 0 },
				level2: { correct: 0, total: 0, accuracy: 0 },
				level3: { correct: 0, total: 0, accuracy: 0 }
			};

			for (const a of attempts) {
				const lvl = a.difficultyLevel as 1 | 2 | 3;
				if (lvl >= 1 && lvl <= 3) {
					const key = `level${lvl}` as const;
					byDifficulty[key].total++;
					if (a.isCorrect) byDifficulty[key].correct++;
				}
			}

			for (const key of ['level1', 'level2', 'level3'] as const) {
				const d = byDifficulty[key];
				d.accuracy = d.total > 0 ? d.correct / d.total : 0;
			}

			const byTaskClass: RavenTaskClassBreakdown = {};
			for (const a of attempts) {
				const label = TASK_CLASS_LABELS[a.taskClass as TaskClass] ?? a.taskClass;
				if (!byTaskClass[a.taskClass]) {
					byTaskClass[a.taskClass] = { correct: 0, total: 0, label };
				}
				byTaskClass[a.taskClass].total++;
				if (a.isCorrect) byTaskClass[a.taskClass].correct++;
			}

			ravenMetrics = {
				totalQuestions,
				correctCount,
				accuracy: totalQuestions ? correctCount / totalQuestions : 0,
				averageResponseTimeMs: avgTime,
				byDifficulty,
				byTaskClass
			};
		}

		// New protocols are read from their own tables and adapted only for this report.
		for (const [type, current] of latestByType) {
			const trials = versionedBySession.get(current.id);
			if (!trials) continue;
			const stats = versionedStats(trials);
			if (type === 'stroop')
				for (const part of [1, 2, 3] as const)
					stroopMetrics[`stage${part}`] = versionedStats(
						trials.filter((t) => t.part === part)
					);
			else if (type === 'math') mathMetrics = stats;
			else if (type === 'memory') memoryMetrics = stats;
			else if (type === 'swallow') swallowMetrics = { ...stats, totalTime: 60000 };
			else if (type === 'munsterberg') {
				const selected = trials.filter(t => t.trial === table);
				const boards = selected.map(
					(t) => t.stimulus.board as import('$lib/cognitive/search').SearchBoard
				);
				const total = boards.reduce((n, b) => n + b.targets.length, 0);
				const found = selected.reduce(
					(n, t) => n + (JSON.parse(t.response ?? '[]') as unknown[]).length,
					0
				);
				munsterbergMetrics = {
					meanTime: mean(selected.map((t) => t.rt ?? 0)),
					stdDevTime: stdDev(selected.map((t) => t.rt ?? 0)),
					fractionGuessed: total ? found / total : 0,
					totalWordsHidden: total
				};
			} else if (type === 'campimetry') {
				const raw = trials.map((t) => t.stimulus.nativeRow as Record<string, unknown>);
				for (const stage of [1, 2] as const) {
					const rows = raw.filter((r) => r.stage === stage);
					campimetryMetrics[`stage${stage}`] = {
						meanTime: mean(rows.map((r) => Number(r.time))),
						stdDevTime: stdDev(rows.map((r) => Number(r.time))),
						meanDelta: mean(rows.map((r) => Number(r.delta)))
					};
				}
				const rows = raw.filter((r) => r.stage === 2);
				campimetryMetrics.stage2Breakdown = {
					underPress: rows.filter((r) => Number(r.delta) > 0).length,
					exact: rows.filter((r) => Number(r.delta) === 0).length,
					overPress: rows.filter((r) => Number(r.delta) < 0).length
				};
			} else if (type === 'ravenMatrices') {
				ravenMetrics.totalQuestions = trials.length;
				ravenMetrics.correctCount = trials.filter((t) => t.correct).length;
				ravenMetrics.accuracy = stats.accuracy;
				ravenMetrics.averageResponseTimeMs = stats.meanTime ?? 0;
				for (const level of [1, 2, 3] as const) {
					const group = trials.filter((t) => t.stimulus.level === level);
					ravenMetrics.byDifficulty[`level${level}`] = {
						total: group.length,
						correct: group.filter((t) => t.correct).length,
						accuracy: versionedStats(group).accuracy
					};
				}
			}
		}

		metrics.push({
			participantId: participant.id,
			userId: participant.userId,
			firstname: participant.firstname,
			lastname: participant.lastname,
			email: survey?.email ?? null,
			sex: participant.sex,
			age,
			missingSurveyFields,
			stroop: stroopMetrics,
			math: mathMetrics,
			munsterberg: { ...munsterbergMetrics, table },
			campimetry: campimetryMetrics,
			memory: memoryMetrics,
			swallow: swallowMetrics,
			raven: ravenMetrics,
			editableMetrics: participant.editableMetrics,
			wordScore: participant.wordScore,
			submittedWords: participant.submittedWords
		});
	}

	return metrics;
}

// ─── 11. getAuthorizedUsers ────────────────────────────────────────

export type AuthorizedUser = {
	id: string;
	firstname: string;
	lastname: string;
	sex: string;
	age: number;
	createdAt: string;
	lastActiveAt: string | null;
	gtoId: string | null;
	missingSurveyFields: string[];
};

export async function getAuthorizedUsers(): Promise<AuthorizedUser[]> {
	const rows = await db
		.select({
			userId: user.id,
			firstname: user.firstname,
			lastname: user.lastname,
			sex: user.sex,
			birthday: user.birthday,
			createdAt: user.createdAt,
			lastActiveAt: user.lastActiveAt,
			gtoId: profileSurvey.gtoId,
			survey: profileSurvey
		})
		.from(user)
		.leftJoin(profileSurvey, eq(profileSurvey.userId, user.id))
		.orderBy(desc(user.createdAt));

	return rows.map((row) => ({
		id: row.userId,
		firstname: row.firstname,
		lastname: row.lastname,
		sex: row.sex,
		age: calculateAge(row.birthday),
		createdAt: row.createdAt,
		lastActiveAt: row.lastActiveAt,
		gtoId: row.gtoId,
		missingSurveyFields: computeMissingSurveyFields(
			row.survey as Record<string, unknown> | null
		)
	}));
}

// ─── 12. Word set helpers ─────────────────────────────────────────

export type GtoWordSetListItem = {
	id: string;
	setNumber: number;
	/** RU-слова (wire, обязательны). */
	words: string[];
	/** Параллельный EN-контент, заданный администратором. */
	wordsEn: (string | null)[];
	createdAt: string;
};

/** EN-поля строки набора в порядке word1..word5. */
function rowWordsEn(r: typeof gtoWordSet.$inferSelect): (string | null)[] {
	return [r.word1En, r.word2En, r.word3En, r.word4En, r.word5En];
}

export async function getWordSets(): Promise<GtoWordSetListItem[]> {
	const rows = await db.select().from(gtoWordSet).orderBy(desc(gtoWordSet.createdAt));
	return rows.map((r) => ({
		id: r.id,
		setNumber: r.setNumber,
		words: [r.word1, r.word2, r.word3, r.word4, r.word5],
		wordsEn: rowWordsEn(r),
		createdAt: r.createdAt
	}));
}

export function getWordSetOptions() {
	return db
		.select({ id: gtoWordSet.id, number: gtoWordSet.setNumber })
		.from(gtoWordSet)
		.orderBy(asc(gtoWordSet.setNumber));
}

export async function selectParticipantWordSet(
	sessionId: string,
	userId: string,
	wordSetId: string
) {
	const result = await db
		.update(gtoSessionParticipant)
		.set({ wordSetId, isMemorizingWords: true })
		.where(
			and(
				eq(gtoSessionParticipant.gtoSessionId, sessionId),
				eq(gtoSessionParticipant.userId, userId),
				eq(gtoSessionParticipant.hasSubmittedWords, false),
				isNull(gtoSessionParticipant.wordSetSelectedAt),
				eq(gtoSessionParticipant.isMemorizingWords, false),
				inArray(
					gtoSessionParticipant.gtoSessionId,
					db
						.select({ id: gtoSession.id })
						.from(gtoSession)
						.where(inArray(gtoSession.status, ['active', 'paused']))
				),
				inArray(sql`${wordSetId}`, db.select({ id: gtoWordSet.id }).from(gtoWordSet))
			)
		);
	return result.rowsAffected > 0;
}

export async function finishMemorizingGtoWords(sessionId: string, userId: string) {
	const result = await db
		.update(gtoSessionParticipant)
		.set({ isMemorizingWords: false, wordSetSelectedAt: new Date().toISOString() })
		.where(
			and(
				eq(gtoSessionParticipant.gtoSessionId, sessionId),
				eq(gtoSessionParticipant.userId, userId),
				eq(gtoSessionParticipant.isMemorizingWords, true),
				inArray(
					gtoSessionParticipant.gtoSessionId,
					db
						.select({ id: gtoSession.id })
						.from(gtoSession)
						.where(inArray(gtoSession.status, ['active', 'paused']))
				)
			)
		);
	return result.rowsAffected > 0;
}

export async function shortenGtoWordTimers(userId: string): Promise<void> {
	const now = Date.now();
	const shortenedStart = new Date(now - GTO_WORDS_COOLDOWN_MS + 5000).toISOString();
	await db.update(gtoSessionParticipant)
		.set({ wordSetSelectedAt: shortenedStart })
		.where(and(
			eq(gtoSessionParticipant.userId, userId),
			eq(gtoSessionParticipant.hasSubmittedWords, false),
			sql`${gtoSessionParticipant.wordSetId} is not null`,
			sql`julianday(${gtoSessionParticipant.wordSetSelectedAt}) > julianday(${shortenedStart})`,
			sql`julianday(${gtoSessionParticipant.wordSetSelectedAt}) <= julianday(${new Date(now).toISOString()})`,
			inArray(gtoSessionParticipant.gtoSessionId,
				db.select({ id: gtoSession.id }).from(gtoSession)
					.where(inArray(gtoSession.status, ['active', 'paused']))
			)
		));
}

export function canEnterGtoWords(
	status: string,
	participant: Pick<
		GtoSessionParticipantDetail,
		'hasSubmittedWords' | 'wordSetId' | 'wordSetSelectedAt'
	>
) {
	return (
		(status === 'active' || status === 'paused') &&
		!participant.hasSubmittedWords &&
		!!participant.wordSetId &&
		!!participant.wordSetSelectedAt &&
		computeRemainingMs(participant.wordSetSelectedAt, Date.now()) === 0
	);
}

export async function generateWordSets(
	count: number,
	allWords: string[],
	/** EN-банк (static/words-en). NULL/пусто — наборы без EN-варианта. */
	allWordsEn: string[] | null = null
): Promise<void> {
	function pickRandom(arr: string[], n: number): string[] {
		const shuffled = [...arr].sort(() => 0.5 - Math.random());
		return shuffled.slice(0, n);
	}

	const existing = await db
		.select({ max: sql<number>`COALESCE(MAX(${gtoWordSet.setNumber}), 0)` })
		.from(gtoWordSet);
	const startNumber = (existing[0]?.max ?? 0) + 1;

	// EN-банк обязателен для каждого варианта набора: частичный перевод
	// снизит валидность теста — RU и EN внутри одного набора независимы
	// (участник запоминает только «свой» язык).
	const useEn = (allWordsEn?.length ?? 0) >= 5;

	const toInsert = [];
	for (let i = 0; i < count; i++) {
		const words = pickRandom(allWords, 5);
		const en = useEn ? pickRandom(allWordsEn!, 5) : null;
		toInsert.push({
			id: generate(),
			setNumber: startNumber + i,
			word1: words[0],
			word2: words[1],
			word3: words[2],
			word4: words[3],
			word5: words[4],
			word1En: en?.[0] ?? null,
			word2En: en?.[1] ?? null,
			word3En: en?.[2] ?? null,
			word4En: en?.[3] ?? null,
			word5En: en?.[4] ?? null
		});
	}

	if (toInsert.length > 0) {
		await db.insert(gtoWordSet).values(toInsert);
	}
}

/** Нормализует EN-поля для insert/update: ровно 5 слов или все NULL. */
function normalizeWordsEn(wordsEn: string[] | null): {
	word1En: string | null;
	word2En: string | null;
	word3En: string | null;
	word4En: string | null;
	word5En: string | null;
} {
	const empty = {
		word1En: null,
		word2En: null,
		word3En: null,
		word4En: null,
		word5En: null
	};
	if (!wordsEn || wordsEn.length === 0) return empty;
	if (wordsEn.length !== 5 || wordsEn.some((w) => !w.trim())) {
		throw new Error('English words must be exactly 5 non-empty words or empty');
	}
	const [a, b, c, d, e] = wordsEn.map((w) => w.trim().toLowerCase());
	return { word1En: a, word2En: b, word3En: c, word4En: d, word5En: e };
}

export async function createWordSet(
	words: string[],
	wordsEn: string[] | null = null
): Promise<GtoWordSetListItem> {
	if (words.length !== 5 || words.some((w) => !w.trim())) {
		throw new Error('Word set must have exactly 5 non-empty words');
	}
	const existing = await db
		.select({ max: sql<number>`COALESCE(MAX(${gtoWordSet.setNumber}), 0)` })
		.from(gtoWordSet);
	const setNumber = (existing[0]?.max ?? 0) + 1;
	const [row] = await db
		.insert(gtoWordSet)
		.values({
			id: generate(),
			setNumber,
			word1: words[0].trim().toLowerCase(),
			word2: words[1].trim().toLowerCase(),
			word3: words[2].trim().toLowerCase(),
			word4: words[3].trim().toLowerCase(),
			word5: words[4].trim().toLowerCase(),
			...normalizeWordsEn(wordsEn)
		})
		.returning();
	return {
		id: row.id,
		setNumber: row.setNumber,
		words: [row.word1, row.word2, row.word3, row.word4, row.word5],
		wordsEn: rowWordsEn(row),
		createdAt: row.createdAt
	};
}

export async function updateWordSet(
	id: string,
	words: string[],
	wordsEn: string[] | null = null
): Promise<GtoWordSetListItem> {
	if (words.length !== 5 || words.some((w) => !w.trim())) {
		throw new Error('Word set must have exactly 5 non-empty words');
	}
	const [row] = await db
		.update(gtoWordSet)
		.set({
			word1: words[0].trim().toLowerCase(),
			word2: words[1].trim().toLowerCase(),
			word3: words[2].trim().toLowerCase(),
			word4: words[3].trim().toLowerCase(),
			word5: words[4].trim().toLowerCase(),
			...normalizeWordsEn(wordsEn)
		})
		.where(eq(gtoWordSet.id, id))
		.returning();
	if (!row) throw new Error('Word set not found');
	return {
		id: row.id,
		setNumber: row.setNumber,
		words: [row.word1, row.word2, row.word3, row.word4, row.word5],
		wordsEn: rowWordsEn(row),
		createdAt: row.createdAt
	};
}

export async function deleteWordSet(id: string): Promise<void> {
	// Check if any participant references this word set
	const [referenced] = await db
		.select({ id: gtoSessionParticipant.id })
		.from(gtoSessionParticipant)
		.where(eq(gtoSessionParticipant.wordSetId, id))
		.limit(1);
	if (referenced) {
		throw new Error('Cannot delete word set: it is assigned to one or more participants');
	}
	await db.delete(gtoWordSet).where(eq(gtoWordSet.id, id));
}

export async function assignWordSet(participantId: string, wordSetId: string): Promise<void> {
	await db
		.update(gtoSessionParticipant)
		.set({ wordSetId })
		.where(eq(gtoSessionParticipant.id, participantId));
}

type GtoTransaction = Parameters<Parameters<typeof db.transaction>[0]>[0];

async function insertParticipant(
	tx: GtoTransaction,
	sessionId: string,
	userId: string,
	gtoId: string | null
): Promise<string> {
	const participantId = generate();
	await tx.insert(gtoSessionParticipant).values({
		id: participantId,
		gtoSessionId: sessionId,
		userId,
		gtoId
	});
	await tx.insert(gtoEditableMetric).values({ participantId });
	return participantId;
}

export async function addParticipant(sessionId: string, userId: string): Promise<string> {
	return db.transaction(async (tx) => {
		const survey = await tx.query.profileSurvey.findFirst({
			where: (fields, { eq }) => eq(fields.userId, userId)
		});
		return insertParticipant(tx, sessionId, userId, survey?.gtoId ?? null);
	});
}

export async function removeParticipant(participantId: string): Promise<void> {
	await db.transaction(async (tx) => {
		await tx
			.delete(gtoEditableMetric)
			.where(eq(gtoEditableMetric.participantId, participantId));
		await tx.delete(gtoSessionParticipant).where(eq(gtoSessionParticipant.id, participantId));
	});
}

// ─── 13. deleteGtoSession ─────────────────────────────────────────

/** Machine-readable error thrown by deleteGtoSession; map by `code`, never by message text. */
export class GtoSessionDeleteError extends Error {
	code: 'not_found' | 'not_completed';

	constructor(code: 'not_found' | 'not_completed', message: string) {
		super(message);
		this.name = 'GtoSessionDeleteError';
		this.code = code;
	}
}

export async function deleteGtoSession(id: string): Promise<void> {
	const [gtoSessionRow] = await db.select().from(gtoSession).where(eq(gtoSession.id, id));

	if (!gtoSessionRow) {
		throw new GtoSessionDeleteError('not_found', `GTO session not found: ${id}`);
	}
	if (gtoSessionRow.status !== 'completed') {
		throw new GtoSessionDeleteError('not_completed', `GTO session is not completed: ${id}`);
	}

	// SQLite FKs are NOT enforced (no PRAGMA foreign_keys=ON), so this manual
	// ordered cleanup inside a single transaction is the only correctness guarantee.
	await db.transaction(async (tx) => {
		// 1. Unlink test sessions — they must survive the GTO session deletion.
		await tx.update(session).set({ gtoSessionId: null }).where(eq(session.gtoSessionId, id));

		// 2. Collect participant ids and delete their editable metrics.
		const participants = await tx
			.select({ id: gtoSessionParticipant.id })
			.from(gtoSessionParticipant)
			.where(eq(gtoSessionParticipant.gtoSessionId, id));
		const participantIds = participants.map((p) => p.id);
		if (participantIds.length > 0) {
			await tx
				.delete(gtoEditableMetric)
				.where(inArray(gtoEditableMetric.participantId, participantIds));
		}

		// 3. Delete participants.
		await tx.delete(gtoSessionParticipant).where(eq(gtoSessionParticipant.gtoSessionId, id));

		// 4. Delete the GTO session itself.
		await tx.delete(gtoScoring).where(eq(gtoScoring.key,id));
		await tx.delete(gtoSession).where(eq(gtoSession.id, id));
	});
}

export async function getWordSetVariants(
	wordSetId: string
): Promise<{ words: string[]; wordsEn: (string | null)[] }> {
	const [set] = await db.select().from(gtoWordSet).where(eq(gtoWordSet.id, wordSetId));
	if (!set) return { words: [], wordsEn: [] };
	return {
		words: [set.word1, set.word2, set.word3, set.word4, set.word5],
		wordsEn: rowWordsEn(set)
	};
}

async function getScorableWordSet(wordSetId: string) {
	const { words, wordsEn } = await getWordSetVariants(wordSetId);
	const configured = wordsEn.map((word) => {
		const trimmed = word?.trim();
		return trimmed && !/\p{Script=Cyrillic}/u.test(trimmed) ? trimmed : null;
	});
	// The set ID keeps older RU-only sets stable across reloads and scoring.
	if (configured.every((word) => word !== null)) return { words, wordsEn: configured };

	const used = new Set(configured.flatMap((word) => (word ? [word.toLowerCase()] : [])));
	const fallback = shuffle(enLexicon, randomFromSeed(wordSetId)).filter((word) => !used.has(word));
	let next = 0;
	return { words, wordsEn: configured.map((word) => word ?? fallback[next++]) };
}

export async function getWordSetWords(
	wordSetId: string,
	locale: 'ru' | 'en' = 'ru'
): Promise<string[]> {
	if (locale === 'en') return (await getScorableWordSet(wordSetId)).wordsEn;
	return (await getWordSetVariants(wordSetId)).words;
}

export function resolveParticipantGtoId(
	gtoId: string | null,
	survey?: { gtoId: string | null; gtoIds: string[] | null } | null
): string | null {
	return gtoId ?? (survey?.gtoIds === null ? survey.gtoId : null);
}

export async function setGtoIdAndAutoAdd(userId: string, gtoId: string, email?: string | null): Promise<void> {
	await db.transaction(async (tx) => {
		const previous = await tx.query.profileSurvey.findFirst({
			where: (fields, { eq }) => eq(fields.userId, userId)
		});
		const gtoIds = [
			...new Set([
				...(previous?.gtoIds ?? []),
				...(previous?.gtoId ? [previous.gtoId] : []),
				gtoId
			])
		];

		// Older participations used the previous profile ID. Preserve it before changing the profile.
		if (previous?.gtoId && previous.gtoIds === null) {
			await tx
				.update(gtoSessionParticipant)
				.set({ gtoId: previous.gtoId })
				.where(
					and(
						eq(gtoSessionParticipant.userId, userId),
						isNull(gtoSessionParticipant.gtoId)
					)
				);
		}

		const now = new Date().toISOString();
		if (previous) {
			await tx
				.update(profileSurvey)
				.set({ gtoId, gtoIds, email, updatedAt: now })
				.where(eq(profileSurvey.id, previous.id));
		} else {
			await tx
				.insert(profileSurvey)
				.values({ userId, gtoId, gtoIds, email, createdAt: now, updatedAt: now });
		}

		const [active] = await tx
			.select({ id: gtoSession.id })
			.from(gtoSession)
			.where(eq(gtoSession.status, 'active'))
			.orderBy(desc(gtoSession.createdAt), desc(sql`rowid`))
			.limit(1);
		if (!active) return;

		const existing = await tx.query.gtoSessionParticipant.findFirst({
			where: (fields, { and, eq }) =>
				and(eq(fields.userId, userId), eq(fields.gtoSessionId, active.id))
		});
		if (!existing) {
			await insertParticipant(tx, active.id, userId, gtoId);
		} else if (!existing.gtoId) {
			await tx
				.update(gtoSessionParticipant)
				.set({ gtoId })
				.where(eq(gtoSessionParticipant.id, existing.id));
		}
	});
}

// ─── Words cooldown ───────────────────────────────────────────────────

/**
 * Raw `createdAt` of the participant's most recent test result within a GTO
 * session (CURRENT_TIMESTAMP format, "YYYY-MM-DD HH:MM:SS" UTC), or null when
 * they have no results there. Used to compute the words-input cooldown.
 */
export async function getParticipantLastResultAt(
	gtoSessionId: string,
	userId: string
): Promise<string | null> {
	const rows = await db
		.select({ createdAt: session.createdAt })
		.from(session)
		.where(and(eq(session.userId, userId), eq(session.gtoSessionId, gtoSessionId)))
		.orderBy(desc(session.createdAt))
		.limit(1);

	return rows.length > 0 ? rows[0].createdAt : null;
}
