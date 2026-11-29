import { clamp, getMedian } from '$lib/utils/index.js';

import { rotationScore } from '$lib/exercises/rotation/quality';

export type AttemptLike = {
	difficultyLevel?: number;
	timedOut?: boolean;
	isCorrect?: boolean;
	guessed?: boolean;
	stage?: number;
	efficiency?: number;
	time?: number; // читает getFeaturesFromDB (munsterberg/stroop/swallow)
	background?: string; // читает getFeaturesFromDB (swallow)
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
		case 'rotation':
			return rotationScore(attempts);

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
