import type { NBackTrialRow } from './types';
import * as m from '$lib/paraglide/messages.js';

export type { NBackTrialRow } from './types';

export function formatMs(ms: number): string {
	if (!Number.isFinite(ms)) return '—';
	if (ms < 1000) return `${Math.round(ms)} ${m.chart_unit_ms()}`;
	return `${(ms / 1000).toFixed(1)} ${m.chart_unit_sec()}`;
}

export function summary(trials: NBackTrialRow[]) {
	const totalClicks = trials.length;
	const correctCount = trials.filter((t) => t.isCorrect).length;
	const incorrectCount = totalClicks - correctCount;
	const accuracy = totalClicks ? correctCount / totalClicks : 0;
	const totalDurationMs = trials.reduce((sum, t) => sum + t.rtMs, 0);
	const averageResponseTimeMs = totalClicks ? Math.round(totalDurationMs / totalClicks) : 0;

	const domain = trials.length > 0 ? trials[0].domain : 'figures';
	const nBack = trials.length > 0 ? trials[0].nBack : 1;
	const target = trials.length > 0 ? trials[0].target : 'shape';
	const durationMs = trials.length > 0 ? trials[0].durationMs : 0;
	const totalStimuli = trials.length > 0 ? trials[0].totalStimuli : 0;

	return {
		totalClicks,
		correctCount,
		incorrectCount,
		accuracy,
		totalDurationMs,
		averageResponseTimeMs,
		domain,
		nBack,
		target,
		durationMs,
		totalStimuli
	};
}

export function domainLabel(domain: string): string {
	return domain === 'figures'
		? m.mat_figures()
		: domain === 'emoji'
			? m.mat_emoji()
			: m.mat_numbers();
}

export function targetLabel(target: string): string {
	switch (target) {
		case 'shape':
			return m.nbs_target_shape();
		case 'color':
			return m.nbs_target_color();
		case 'number':
			return m.nbs_target_number();
		default:
			return target;
	}
}
