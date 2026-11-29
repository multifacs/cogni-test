import { clampScore, timingInvalidReason } from '$lib/cognitive/quality';
import type { NBackTrialRow } from './types';

export function evaluateNBack(
	answers: { correct: boolean; matches: boolean; rt: number }[],
	n: number
) {
	const minimumAccuracy = n === 1 ? 0.7 : 0.5;
	const correct = answers.filter((answer) => answer.correct).length;
	const invalidReason =
		answers.length < 12
			? `Не хватает ответов (${answers.length} из 12).`
			: correct / answers.length <= minimumAccuracy
				? `Точность должна быть выше ${minimumAccuracy * 100}%.`
				: timingInvalidReason(
						answers.map((answer) => answer.rt),
						300,
						0.85,
						0.6
					);
	const matches = answers.filter((answer) => answer.matches);
	const nonMatches = answers.filter((answer) => !answer.matches);
	const score =
		!invalidReason && matches.length && nonMatches.length
			? clampScore(
					50 *
						(matches.filter((answer) => answer.correct).length / matches.length +
							nonMatches.filter((answer) => answer.correct).length /
								nonMatches.length)
				)
			: null;
	return { valid: invalidReason === null, invalidReason, score };
}

export function evaluateNBackRows(rows: NBackTrialRow[]) {
	const n = rows[0]?.nBack ?? 1;
	return evaluateNBack(
		rows.map((row) => ({
			correct: row.isCorrect,
			matches: row.truth,
			rt: row.rtMs
		})),
		n
	);
}
