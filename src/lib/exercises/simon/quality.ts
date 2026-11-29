import { clampScore, timingInvalidReason } from '$lib/cognitive/quality';
import type { SimonResult } from './types';

type Answer = { part: number; correct: boolean; rt: number };

export function evaluateSimon(answers: Answer[], completed: boolean) {
	let invalidReason = completed ? null : 'Попытка не завершена.';
	const minimum = [5, 6, 12];
	for (const [index, limit] of minimum.entries()) {
		if (invalidReason) break;
		const part = index + 1;
		const rows = answers.filter((answer) => answer.part === part);
		const accuracy = rows.filter((answer) => answer.correct).length / rows.length;
		const reason =
			rows.length < limit
				? `Не хватает ответов (${rows.length} из ${limit}).`
				: accuracy <= 0.7
					? 'Точность должна быть выше 70%.'
					: timingInvalidReason(
							rows.map((row) => row.rt),
							300,
							0.85,
							0.6
						);
		if (reason) invalidReason = `Часть ${part}. ${reason}`;
	}
	const speed = answers.reduce(
		(sum, answer) =>
			answer.correct && answer.rt >= 300 && answer.part !== 1
				? sum + (answer.part === 2 ? 2 : 1)
				: sum,
		0
	);
	return {
		valid: invalidReason === null,
		invalidReason,
		score: invalidReason ? null : clampScore((100 * speed) / 120)
	};
}

export function evaluateSimonRows(rows: SimonResult[]) {
	return evaluateSimon(
		rows
			.filter((row) => !row.timedOut)
			.map((row) => ({
				part: row.block,
				correct: row.isCorrect,
				rt: row.responseTimeMs
			})),
		true
	);
}
