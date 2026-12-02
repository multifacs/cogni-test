import type { FoldSpec, OrigamiAttemptRow, OrigamiDifficulty } from './types';
import * as m from '$lib/paraglide/messages.js';

export type { OrigamiAttemptRow } from './types';

// Локализованные подписи сложности (display-only): функция, а не константа,
// чтобы лейбл брался по текущей локали на момент рендера.
export function difficultyLabel(difficulty: OrigamiDifficulty): string {
	switch (difficulty) {
		case 'simple':
			return m.or_difficulty_simple();
		case 'medium':
			return m.or_difficulty_medium();
		case 'hard':
			return m.or_difficulty_hard();
		default:
			return difficulty;
	}
}

export function formatMs(ms: number): string {
	if (!Number.isFinite(ms)) return '—';
	if (ms < 1000) return `${Math.round(ms)} ${m.chart_unit_ms()}`;
	return `${(ms / 1000).toFixed(1)} ${m.chart_unit_sec()}`;
}

/** folds хранится в БД как JSON-строка; некорректное значение → пустой список. */
export function parseFolds(folds: string): FoldSpec[] {
	try {
		const parsed = JSON.parse(folds);
		return Array.isArray(parsed) ? (parsed as FoldSpec[]) : [];
	} catch {
		return [];
	}
}

export type DifficultySummary = {
	difficulty: OrigamiDifficulty;
	total: number;
	correct: number;
	accuracy: number;
};

export type OrigamiSummary = {
	totalQuestions: number;
	correctCount: number;
	accuracy: number;
	totalDurationMs: number;
	averageResponseTimeMs: number;
	byDifficulty: DifficultySummary[];
};

const DIFFICULTY_ORDER: OrigamiDifficulty[] = ['simple', 'medium', 'hard'];

export function summary(attempts: OrigamiAttemptRow[]): OrigamiSummary {
	const totalQuestions = attempts.length;
	const correctCount = attempts.filter((a) => a.isCorrect).length;
	const accuracy = totalQuestions ? correctCount / totalQuestions : 0;
	const totalDurationMs = attempts.reduce((sum, a) => sum + a.responseTimeMs, 0);
	const averageResponseTimeMs = totalQuestions ? Math.round(totalDurationMs / totalQuestions) : 0;

	const byDifficulty = DIFFICULTY_ORDER.map((difficulty) => {
		const rows = attempts.filter((a) => a.difficulty === difficulty);
		const correct = rows.filter((a) => a.isCorrect).length;
		return {
			difficulty,
			total: rows.length,
			correct,
			accuracy: rows.length ? correct / rows.length : 0
		};
	});

	return {
		totalQuestions,
		correctCount,
		accuracy,
		totalDurationMs,
		averageResponseTimeMs,
		byDifficulty
	};
}

export function resultRows(attempts: OrigamiAttemptRow[]) {
	return attempts.map((answer, index) => ({
		index: index + 1,
		difficultyLabel: difficultyLabel(answer.difficulty),
		foldsCount: parseFolds(answer.folds).length,
		selectedIndex: answer.selectedIndex,
		correctIndex: answer.correctIndex,
		isCorrect: answer.isCorrect,
		responseTimeMs: answer.responseTimeMs
	}));
}
