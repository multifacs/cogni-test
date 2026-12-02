import * as m from '$lib/paraglide/messages.js';
import type { EmojiTrialRow } from './types';

export type { EmojiTrialRow } from './types';

export function formatMs(ms: number): string {
	if (!Number.isFinite(ms)) return '—';
	if (ms < 1000) return `${Math.round(ms)} ${m.chart_unit_ms()}`;
	return `${(ms / 1000).toFixed(1)} ${m.chart_unit_sec()}`;
}

export function summary(trials: EmojiTrialRow[]) {
	const totalTrials = trials.length;
	const correctCount = trials.filter((t) => t.isCorrect).length;
	const accuracy = totalTrials ? correctCount / totalTrials : 0;
	const totalDurationMs = trials.reduce((sum, t) => sum + t.reactionTimeMs, 0);
	const averageResponseTimeMs = totalTrials ? Math.round(totalDurationMs / totalTrials) : 0;
	return { totalTrials, correctCount, accuracy, totalDurationMs, averageResponseTimeMs };
}

export function choiceLabel(userSaidChanged: boolean): string {
	return userSaidChanged ? m.emj_changed() : m.emj_not_changed();
}
