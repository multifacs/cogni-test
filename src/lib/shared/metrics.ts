import { getCognitiveProfile } from '$lib/server/db/controllers/cognitive';
import { isProtocolType } from '$lib/exercises/protocol/config';
import type { SkillMetric } from '$lib/types';
import { tests } from '$lib/tests';
import { exercises, EXERCISE_SLUG_TO_TEST_TYPE } from '$lib/exercises';
import { getResults } from '$lib/server/db/controllers/result';
import type { TestType } from '$lib/tests/types';
import { SKILL_METRICS } from './metricShares.js';
import { clamp, getMedian } from '$lib/utils/index.js';
import { validateSession } from './validation.js';

type AttemptLike = {
	isCorrect?: boolean;
	guessed?: boolean;
	stage?: number;
	efficiency?: number;
	time?: number; // читает getFeaturesFromDB (munsterberg/stroop/swallow)
	background?: string; // читает getFeaturesFromDB (swallow)
};

export type SessionResult = {
	sessionId: string;
	createdAt: string;
	attempts: AttemptLike[];
	meta?: unknown;
};

export function computeReactionSpeed(attempts: AttemptLike[]): number {
	const correctTimes = attempts
		.filter((a) => a.isCorrect === true)
		.map((a) => a.time)
		.filter((t): t is number => t !== undefined);

	if (!correctTimes.length) return 0;

	const medianCorrectRt = getMedian(correctTimes);
	const effectiveRt = Math.max(medianCorrectRt, 400);
	return Math.round(clamp((100 * (2400 - effectiveRt)) / 2000, 0, 100));
}

export function computeSessionScore(
	sessionType: string,
	attempts: AttemptLike[],
	metric?: string
): number {
	if (!attempts?.length) return 0;

	// this still kinda sucks, especially will be in the future
	// when there will be more metrics computed
	if (metric === 'reaction_speed') return computeReactionSpeed(attempts);

	switch (sessionType) {
		// Accuracy-based tests
		case 'math':
		case 'stroop':
		case 'memory':
		case 'swallow':
		case 'numericStroop':
		case 'attention':
		case 'emoji':
		case 'flanker':
		case 'letters':
		case 'numbers':
		case 'pictures':
		case 'ravenMatrices':
		case 'origamiExercise':
		case 'rotation':
		case 'wordMorphingExercise':
		case 'nbackExercise':
		case 'syllableFormation': {
			const correct = attempts.filter((a) => a.isCorrect).length;
			return Math.round((correct / attempts.length) * 100);
		}

		case 'munsterberg': {
			const guessed = attempts.filter((a) => a.guessed).length;
			return Math.round((guessed / attempts.length) * 100);
		}

		case 'campimetry':
		case 'campimetryExercise': {
			const maxStage = Math.max(...attempts.map((a) => a.stage ?? 0));
			return Math.min(100, Math.round((maxStage / 2) * 100));
		}

		case 'memoryMatchExercise': {
			return Math.round(attempts[attempts.length - 1]?.efficiency ?? 0);
		}

		default:
			return 0;
	}
}

export type MetricScores = Record<SkillMetric, number>;

/**
 * Пользовательские метрики доната на /home.
 * Порядок фиксирован и совпадает с USER_METRICS в тестах и фикстурах.
 * memory — составная: round(mean(админских working/short/long_memory)).
 */
export const USER_METRICS = [
	'executive_function',
	'attention',
	'color_perception',
	'reaction_speed',
	'spacial_perception',
	'memory'
] as const;

export type UserMetric = (typeof USER_METRICS)[number];
export type UserMetricScores = Record<UserMetric, number>;

// Прямые (несоставные) пользовательские метрики — всё, кроме композита memory.
const DIRECT_USER_METRICS = USER_METRICS.filter((m) => m !== 'memory');

type MetricSource = {
	name: string;
	admin_metrics?: SkillMetric[];
	user_metrics?: SkillMetric[];
};

/**
 * Собирает скоры сессий по выбранному набору метрик (admin или user).
 * Общая механика для getMetricScores и getUserMetricScores — без дублирования.
 */
async function gatherSessionScores(
	userId: string,
	pick: (source: MetricSource) => SkillMetric[] | undefined,
	allowed: readonly string[]
): Promise<Record<string, number[]>> {
	const buckets: Record<string, number[]> = Object.fromEntries(allowed.map((m) => [m, []]));
	const allowSet = new Set(allowed);

	const testPromises = tests
		.filter((test) => pick(test)?.length)
		.map(async (test) => {
			const sessions = await getResults(test.name as TestType, userId);
			for (const session of sessions) {
				const metrics = pick(test);
				if (!metrics) continue;

				if (
					session.meta &&
					typeof session.meta === 'object' &&
					('catalog_version' in session.meta || 'protocol_version' in session.meta)
				)
					continue;
				if (!validateSession(session.attempts)) continue;
				for (const metric of metrics) {
					if (!allowSet.has(metric)) continue;

					const score = computeSessionScore(test.name, session.attempts, metric);
					buckets[metric].push(score);
				}
			}
		});

	const exercisePromises = exercises
		.filter((ex) => pick(ex)?.length && !isProtocolType(ex.name))
		.map(async (ex) => {
			const sessionType = EXERCISE_SLUG_TO_TEST_TYPE[ex.name];
			if (!sessionType) return;
			const sessions = await getResults(sessionType, userId);
			for (const session of sessions) {
				const metrics = pick(ex);
				if (!metrics) continue;

				if (
					session.meta &&
					typeof session.meta === 'object' &&
					('catalog_version' in session.meta || 'protocol_version' in session.meta)
				)
					continue;
				if (!validateSession(session.attempts)) continue;
				for (const metric of metrics) {
					if (!allowSet.has(metric)) continue;

					const score = computeSessionScore(sessionType, session.attempts, metric);
					buckets[metric].push(score);
				}
			}
		});

	await Promise.all([...testPromises, ...exercisePromises]);
	return buckets;
}

export async function getMetricScores(userId: string): Promise<MetricScores> {
	const scores = await gatherSessionScores(userId, (s) => s.admin_metrics, SKILL_METRICS);

	const result = {} as MetricScores;
	for (const metric of SKILL_METRICS) {
		const arr = scores[metric];
		result[metric] = arr.length ? Math.round(arr.reduce((a, b) => a + b, 0) / arr.length) : 0;
	}
	const profile = await getCognitiveProfile(userId);
	for (const state of profile.skills)
		if (state.score !== null) result[state.skill as keyof typeof result] = state.score;
	return result;
}

/**
 * Пользовательские скоры для доната на /home.
 *
 * - 5 прямых метрик — среднее скоров сессий тестов/упражнений с этой user-метрикой;
 * - memory — композит от АДМИНСКИХ значений: round((working + short + long) / 3);
 * - без данных — 0; ключи — ровно 6 в порядке USER_METRICS.
 *
 * @param adminScores Предвычисленные админские скоры. Позволяет переиспользовать
 * уже сделанный getMetricScores-проход вместо повторного обхода результатов
 * (например, /home: один getMetricScores и для композита memory, и для рекомендаций).
 * Если не передан — собираются внутренним вызовом getMetricScores.
 */
export async function getUserMetricScores(
	userId: string,
	adminScores?: MetricScores
): Promise<UserMetricScores> {
	const directMetrics = DIRECT_USER_METRICS;
	const scores = await gatherSessionScores(userId, (s) => s.user_metrics, directMetrics);
	const resolvedAdminScores = adminScores ?? (await getMetricScores(userId));

	const result = {} as UserMetricScores;
	for (const metric of USER_METRICS) {
		if (metric === 'memory') {
			result.memory = Math.round(
				(resolvedAdminScores.working_memory +
					resolvedAdminScores.short_memory +
					resolvedAdminScores.long_memory) /
					3
			);
			continue;
		}
		const arr = scores[metric];
		result[metric] = arr.length ? Math.round(arr.reduce((a, b) => a + b, 0) / arr.length) : 0;
	}
	const profile = await getCognitiveProfile(userId);
	for (const state of profile.skills)
		if (state.score !== null) result[state.skill as keyof typeof result] = state.score;
	return result;
}

export function getRecommendations(
	metricScores: MetricScores
): Array<{ name: string; title: string; path: string; img: string }> {
	const entries = Object.entries(metricScores) as [SkillMetric, number][];
	entries.sort((a, b) => a[1] - b[1] || a[0].localeCompare(b[0]));

	const recommendations: Array<{ name: string; title: string; path: string; img: string }> = [];
	const seenNames = new Set<string>();

	for (const [weakMetric] of entries) {
		if (recommendations.length >= 3) break;

		const testMatch = tests.find(
			(t) => t.user_metrics?.includes(weakMetric) && !seenNames.has(t.name)
		);
		if (testMatch) {
			recommendations.push({
				name: testMatch.name,
				title: testMatch.title,
				path: testMatch.path,
				img: testMatch.img
			});
			seenNames.add(testMatch.name);
			continue;
		}

		const exMatch = exercises.find(
			(e) => e.user_metrics?.includes(weakMetric) && !seenNames.has(e.name)
		);
		if (exMatch) {
			recommendations.push({
				name: exMatch.name,
				title: exMatch.title,
				path: exMatch.path,
				img: exMatch.img
			});
			seenNames.add(exMatch.name);
			continue;
		}
	}

	return recommendations;
}
