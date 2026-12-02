import * as m from '$lib/paraglide/messages.js';
import type { PicturesTrialRow } from './types';

export type { PicturesTrialRow } from './types';

export function formatMs(ms: number): string {
	if (!Number.isFinite(ms)) return '—';
	if (ms < 1000) return `${Math.round(ms)} ${m.chart_unit_ms()}`;
	return `${(ms / 1000).toFixed(1)} ${m.chart_unit_sec()}`;
}

export function summary(trials: PicturesTrialRow[]) {
	const scoredTrials = trials.filter((t) => t.scored);
	const totalQuestions = trials.length;
	const scoredCount = scoredTrials.length;
	const correctCount = scoredTrials.filter((t) => t.isCorrect === true).length;
	const maxScore = scoredCount;
	const accuracy = maxScore ? correctCount / maxScore : 0;
	const totalDurationMs = trials.reduce((sum, t) => sum + t.reactionTimeMs, 0);
	const averageResponseTimeMs = totalQuestions ? Math.round(totalDurationMs / totalQuestions) : 0;

	return {
		totalQuestions,
		scoredCount,
		correctCount,
		maxScore,
		accuracy,
		totalDurationMs,
		averageResponseTimeMs
	};
}

export function kindLabel(kind: string): string {
	switch (kind) {
		case 'binary':
			return m.pic_kind_binary();
		case 'choice':
			return m.pic_kind_choice();
		case 'observe':
			return m.pic_kind_observe();
		default:
			return kind;
	}
}
