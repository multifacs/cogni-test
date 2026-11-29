import { timingInvalidReason, clampScore } from '$lib/cognitive/quality';
import type { ProtocolType } from './config';
import type { ProtocolTrial, SumRound } from './types';
export function hasOvershoot(round: SumRound): boolean {
	return round.events.some((e) => Number(e.selected_sum_after) > round.target_sum);
}
export function evaluateProtocol(type: ProtocolType, trials: ProtocolTrial[], completed: boolean) {
	const times = trials.flatMap((t) => (t.response_time_ms === null ? [] : [t.response_time_ms]));
	const correct = trials.filter((t) => t.is_correct);
	let invalidReason = completed ? null : 'Попытка не завершена.';
	let score: number | null = null;
	if (type === 'verbal_classification') {
		invalidReason ??= timingInvalidReason(times, 2000, 0.85, undefined, true);
		score = 10 * correct.length;
	} else if (type === 'anti_munsterberg') {
		const ratios = trials.map(
			(t) =>
				t.events.filter((e) => e.is_correct && !e.is_duplicate).length /
				(t.stimulus.expected_paths?.length || 1)
		);
		if (trials.length !== 3) invalidReason ??= 'Пройдены не все три поля.';
		else if (ratios[0] !== 1)
			invalidReason ??= 'На первом поле найдены не все вхождения слова.';
		score = (100 * ratios.reduce((a, b) => a + b, 0)) / 3;
	} else if (type === 'sum_matrix') {
		const solved = trials.flatMap((t) => t.rounds ?? []).filter((r) => r.status === 'solved');
		invalidReason ??= solved.length >= 3 ? null : 'Решено меньше трёх сумм.';
		score = 10 * solved.reduce((n, r) => n + (hasOvershoot(r) ? 0.75 : 1), 0);
	} else if (type === 'memory_matrix') {
		invalidReason ??= [1, 2].every((level) => correct.some((t) => t.difficulty_level === level))
			? null
			: 'На первом или втором уровне нет правильно воспроизведённой матрицы.';
		score = 10 * Math.max(0, ...correct.map((t) => t.difficulty_level));
	} else if (type === 'motor_button') {
		const t = trials[0];
		if (!t) invalidReason ??= 'Нет записанной пробы.';
		else if (t.is_false_start) invalidReason ??= 'Кнопка нажата до сигнала.';
		else if (t.is_timeout) invalidReason ??= 'Сигнал пропущен.';
		else if (!t.is_correct || !((t.response_time_ms ?? 0) >= 150))
			invalidReason ??= 'Время реакции меньше 150 мс.';
		score =
			t?.response_time_ms === null
				? null
				: (100 * (600 - (t?.response_time_ms ?? 600))) / 450;
	} else if (type.startsWith('color_')) {
		invalidReason ??= timingInvalidReason(times, 300, 0.85, 0.8);
		score = (100 * (2 * correct.length - 10)) / 10;
	} else if (type === 'lexical_decision') {
		if (correct.length < 6) invalidReason ??= 'Меньше шести правильных ответов.';
		else invalidReason ??= timingInvalidReason(times, 300, 0.85, 0.6);
		if (trials.some((t) => t.stimulus.dictionary_provisional !== false))
			invalidReason ??=
				'В попытке использован предварительный словарь. Для зачёта нужен утверждённый список псевдослов.';
		score = 10 * correct.length;
	}
	const valid = invalidReason === null;
	return { valid, invalidReason, score: valid && score !== null ? clampScore(score) : null };
}
