import { timingQuality, clampScore } from '$lib/cognitive/quality';
import type { ProtocolType } from './config';
import type { ProtocolTrial, SumRound } from './types';
export function hasOvershoot(round: SumRound): boolean {
	return round.events.some((e) => Number(e.selected_sum_after) > round.target_sum);
}
export function evaluateProtocol(type: ProtocolType, trials: ProtocolTrial[], completed: boolean) {
	const times = trials.flatMap((t) => (t.response_time_ms === null ? [] : [t.response_time_ms]));
	const correct = trials.filter((t) => t.is_correct);
	let valid = completed;
	let score: number | null = null;
	if (type === 'verbal_classification') {
		valid &&= timingQuality(times, 2000, 0.85, undefined, true);
		score = 10 * correct.length;
	} else if (type === 'anti_munsterberg') {
		const ratios = trials.map(
			(t) =>
				t.events.filter((e) => e.is_correct && !e.is_duplicate).length /
				(t.stimulus.expected_paths?.length || 1)
		);
		valid &&= trials.length === 3 && ratios[0] === 1;
		score = (100 * ratios.reduce((a, b) => a + b, 0)) / 3;
	} else if (type === 'sum_matrix') {
		const solved = trials.flatMap((t) => t.rounds ?? []).filter((r) => r.status === 'solved');
		valid &&= solved.length >= 3;
		score = 10 * solved.reduce((n, r) => n + (hasOvershoot(r) ? 0.75 : 1), 0);
	} else if (type === 'memory_matrix') {
		valid &&= [1, 2].every((level) => correct.some((t) => t.difficulty_level === level));
		score = 10 * Math.max(0, ...correct.map((t) => t.difficulty_level));
	} else if (type === 'motor_button') {
		const t = trials[0];
		valid &&=
			!!t?.is_correct &&
			!t.is_false_start &&
			!t.is_timeout &&
			(t.response_time_ms ?? 0) >= 150;
		score =
			t?.response_time_ms === null
				? null
				: (100 * (600 - (t?.response_time_ms ?? 600))) / 450;
	} else if (type.startsWith('color_')) {
		valid &&= timingQuality(times, 300, 0.85, 0.8);
		score = (100 * (2 * correct.length - 10)) / 10;
	} else if (type === 'lexical_decision') {
		valid &&=
			correct.length >= 6 &&
			timingQuality(times, 300, 0.85, 0.6) &&
			trials.every((t) => t.stimulus.dictionary_provisional === false);
		score = 10 * correct.length;
	}
	return { valid, score: valid && score !== null ? clampScore(score) : null };
}
