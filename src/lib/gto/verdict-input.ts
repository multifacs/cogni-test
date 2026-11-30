/**
 * Адаптер между метриками участника из контроллера и входом движка вердикта.
 *
 * Импорт типа серверного контроллера — только `import type`, в рантайм
 * серверный модуль не попадает.
 */
import type { ParticipantMetrics } from '$lib/server/db/controllers/gto';
import type { VerdictInput } from './verdict';

export type MotorHandResult = {
	avgReaction: number | null;
};

export type MotorResults = {
	left: MotorHandResult | null;
	right: MotorHandResult | null;
};

/** Сумма лабиринтов Q1–Q3; пустые значения считаются нулём, как в экспорте. */
function mazeScore(m: ParticipantMetrics): number {
	const em = m.editableMetrics;
	return (em.mazeQ1 ?? 0) + (em.mazeQ2 ?? 0) + (em.mazeQ3 ?? 0);
}

/**
 * Контроллер возвращает `averageResponseTimeMs: 0` для участника без попыток
 * Равена. Ноль — sentinel «нет данных», а не реальное время ответа.
 */
function responseTimeMs(value: number | null): number | null {
	return value === null || value === 0 ? null : value;
}

export function buildVerdictInput(m: ParticipantMetrics, motor: MotorResults): VerdictInput {
	return {
		id: m.participantId,
		age: m.age,
		sex: m.sex,
		decision: {
			timeMs: m.stroop.stage2.meanTime,
			accuracy: m.stroop.stage2.accuracy
		},
		conflict: {
			timeMs: m.stroop.stage3.meanTime,
			accuracy: m.stroop.stage3.accuracy
		},
		shortMemory: {
			timeMs: m.memory.meanTime,
			accuracy: m.memory.accuracy
		},
		figures: {
			timeMs: responseTimeMs(m.raven.averageResponseTimeMs),
			accuracy: m.raven.accuracy
		},
		motorRightMs: motor.right?.avgReaction ?? null,
		motorLeftMs: motor.left?.avgReaction ?? null,
		delayedWords: m.wordScore,
		balance: m.editableMetrics.balanceTest,
		maze: mazeScore(m),
		munsterberg: m.munsterberg.fractionGuessed,
		logic: m.editableMetrics.logic
	};
}
