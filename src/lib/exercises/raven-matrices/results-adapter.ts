import type { TaskClass, RavenAttemptRow } from './types';
import * as m from '$lib/paraglide/messages.js';

export type { RavenAttemptRow, TaskClass } from './types';

/**
 * RU-подписи классов задач — WIRE-значение: серверный контроллер ГТО
 * (gto.ts) вшивает их в метрики, разъезжающиеся на клиент (label в
 * byTaskClass). НЕ локализовать.
 */
export const TASK_CLASS_LABELS: Record<TaskClass, string> = {
	attribute_reasoning: 'Признаки',
	row_column_factorization: 'Строки/столбцы',
	quantity_reasoning: 'Количество',
	spatial_movement: 'Движение',
	grid_bitmask: 'Сетка',
	logical_set_reasoning: 'Логика',
	structural_composition: 'Сборка фигур',
	regional_texture_reasoning: 'Области',
	vector_primitive_reasoning: 'Дуги/линии'
};

// Локализованные подписи классов задач (display-only) — для рендера
// по текущей локали; серверные метрики используют TASK_CLASS_LABELS.
export function taskClassLabel(taskClass: string): string {
	switch (taskClass) {
		case 'attribute_reasoning':
			return m.rvn_class_attributes();
		case 'row_column_factorization':
			return m.rvn_class_row_column();
		case 'quantity_reasoning':
			return m.rvn_class_quantity();
		case 'spatial_movement':
			return m.rvn_class_spatial();
		case 'grid_bitmask':
			return m.rvn_class_grid();
		case 'logical_set_reasoning':
			return m.rvn_class_logical();
		case 'structural_composition':
			return m.rvn_class_composition();
		case 'regional_texture_reasoning':
			return m.rvn_class_regions();
		case 'vector_primitive_reasoning':
			return m.rvn_class_vectors();
		default:
			return taskClass;
	}
}

export function formatMs(ms: number): string {
	if (!Number.isFinite(ms)) return '—';
	if (ms < 1000) return `${Math.round(ms)} ${m.chart_unit_ms()}`;
	return `${(ms / 1000).toFixed(1)} ${m.chart_unit_sec()}`;
}

export function summary(attempts: RavenAttemptRow[]) {
	const totalQuestions = attempts.length;
	const correctCount = attempts.filter((a) => a.isCorrect).length;
	const accuracy = totalQuestions ? correctCount / totalQuestions : 0;
	const totalDurationMs = attempts.reduce((sum, a) => sum + a.responseTimeMs, 0);
	const averageResponseTimeMs = totalQuestions ? Math.round(totalDurationMs / totalQuestions) : 0;
	return { totalQuestions, correctCount, accuracy, totalDurationMs, averageResponseTimeMs };
}

export function resultRows(attempts: RavenAttemptRow[]) {
	return attempts.map((answer, index) => ({
		index: index + 1,
		isCorrect: answer.isCorrect,
		responseTimeMs: answer.responseTimeMs,
		difficultyLevel: answer.difficultyLevel,
		taskClassLabel: taskClassLabel(answer.taskClass)
	}));
}
