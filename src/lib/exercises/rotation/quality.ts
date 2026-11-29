import type { RotationAttemptRow } from './results-adapter';

export function rotationScore(
	rows: { difficultyLevel?: number; isCorrect?: boolean; timedOut?: boolean }[]
) {
	let total = 0;
	let correct = 0;
	for (const row of rows) {
		const weight = row.difficultyLevel ?? 1;
		total += weight;
		if (row.isCorrect && !row.timedOut) correct += weight;
	}
	return total ? Math.round((100 * correct) / total) : 0;
}

export function evaluateRotationRows(rows: RotationAttemptRow[]) {
	const answered = rows.filter((row) => !row.timedOut);
	const measured = answered.filter((row) => row.responseTimeMs >= 300);
	let invalidReason = null;
	if (!answered.some((row) => row.difficultyLevel === 1 && row.isCorrect)) {
		invalidReason = 'Нужен хотя бы один верный ответ на первом уровне сложности.';
	} else if (measured.length * 100 <= answered.length * 85) {
		invalidReason = 'Более 85% данных ответов должны быть даны за 300 мс или дольше.';
	}
	return { invalidReason, score: invalidReason ? null : rotationScore(rows) };
}
