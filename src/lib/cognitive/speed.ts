import type { StreamTrial } from './stream';
import { median, timingInvalidReason } from './quality';
import * as m from '$lib/paraglide/messages.js';

export const speedTasks = ['stroop', 'simon', 'flanker', 'swallow', 'numericStroop'];
export const measuresSpeed = (type: string) => speedTasks.includes(type);
export const splitVersion = 'split-1.1';

export function splitMetrics(type: string, trials: StreamTrial[], completed: boolean) {
	const phased = type === 'stroop' || type === 'simon';
	const minimum = type === 'stroop' ? [5, 12, 12] : type === 'simon' ? [5, 6, 12] : [12];
	const answered = trials.filter((t) => !t.timeout && t.response !== null);
	let invalidReason: string | null = completed ? null : m.attempt_incomplete();
	let speedReason: string | null = null;
	for (const [index, min] of minimum.entries()) {
		const rows = answered.filter((t) => t.part === index + 1);
		const times = rows.map((t) => t.rt ?? NaN);
		if (rows.length < min) invalidReason ??= m.speed_few_answers();
		invalidReason ??= timingInvalidReason(times);
		if (rows.filter((t) => t.correct).length <= 0.7 * rows.length)
			speedReason ??= m.speed_accuracy_required();
		speedReason ??= timingInvalidReason(times, 300, 0.85, 0.6);
	}
	const work = answered.filter((t) => !phased || t.part > 1);
	const byRule = new Map<string, StreamTrial[]>();
	for (const t of work) {
		const key = phased
			? m.speed_part({ part: String(t.part) })
			: type === 'math'
				? m.speed_answers()
				: t.stimulus.rule;
		if (!byRule.has(key)) byRule.set(key, []);
		byRule.get(key)!.push(t);
	}
	const groups = Array.from(byRule, ([label, rows]) => {
		const times = rows
			.filter((t) => t.correct && t.rt !== null && t.rt >= 300)
			.map((t) => t.rt!);
		return {
			label,
			count: times.length,
			median: times.length ? median(times) : null,
			accuracy: rows.filter((t) => t.correct).length / rows.length
		};
	});
	if (groups.length !== (type === 'math' ? 1 : 2))
		invalidReason ??= m.speed_no_answers_rule();
	const accuracy = groups.length
		? (100 * groups.reduce((n, g) => n + g.accuracy, 0)) / groups.length
		: null;
	if (groups.some((g) => g.count < 5))
		speedReason ??= m.speed_five_per_rule();
	speedReason = invalidReason ?? speedReason;
	const time = groups.reduce((n, g) => n + (g.median ?? 0), 0) / groups.length;
	const speed =
		measuresSpeed(type) && !speedReason
			? Math.min(100, Math.max(0, (100 * (1800 - time)) / 1200))
			: null;
	return {
		valid: !invalidReason,
		invalidReason,
		score: invalidReason ? null : accuracy,
		speed,
		speedReason,
		groups
	};
}
