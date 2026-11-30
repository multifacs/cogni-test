import { describe, expect, test } from 'vitest';
import {
	computeVerdicts,
	evaluateMedals,
	NO_MEDALS_WARNING,
	pointsOf,
	verdictForPosition,
	type VerdictInput
} from './verdict';

/** Значения, которые проходят золото в любой возрастной группе. */
function goldInput(id: string, overrides: Partial<VerdictInput> = {}): VerdictInput {
	return {
		id,
		age: 30,
		sex: 'male',
		decision: { timeMs: 500, accuracy: 1 },
		conflict: { timeMs: 500, accuracy: 1 },
		shortMemory: { timeMs: 500, accuracy: 1 },
		figures: { timeMs: 5000, accuracy: 1 },
		motorRightMs: 300,
		motorLeftMs: 300,
		delayedWords: 5,
		balance: '60+',
		maze: 3,
		munsterberg: 1,
		logic: 1,
		...overrides
	};
}

/** Участник добавлен в сессию, но ни одного теста не проходил. */
function emptyInput(id: string): VerdictInput {
	return {
		id,
		age: 30,
		sex: 'male',
		decision: { timeMs: null, accuracy: null },
		conflict: { timeMs: null, accuracy: null },
		shortMemory: { timeMs: null, accuracy: null },
		figures: { timeMs: null, accuracy: null },
		motorRightMs: null,
		motorLeftMs: null,
		delayedWords: null,
		balance: null,
		maze: null,
		munsterberg: null,
		logic: null
	};
}

describe('evaluateMedals', () => {
	test('все показатели на золото → 11 золотых медалей', () => {
		const result = evaluateMedals(goldInput('p1'))!;
		expect(result.counts).toEqual({ gold: 11, silver: 0, bronze: 0 });
		expect(pointsOf(result.counts)).toBe(33);
	});

	test('серебряный норматив, когда золотой не достигнут', () => {
		// Для 30–34 мужчин золото по решениям — 1.14 с, серебро — 1.5225 с.
		const result = evaluateMedals(
			goldInput('p1', { decision: { timeMs: 1400, accuracy: 1 } })
		)!;
		expect(result.highlights.decision).toBe('СЕРЕБРО');
		expect(result.counts).toEqual({ gold: 10, silver: 1, bronze: 0 });
	});

	test('бронза при времени ниже серебра, но в пределах бронзы', () => {
		const result = evaluateMedals(
			goldInput('p1', { decision: { timeMs: 1700, accuracy: 1 } })
		)!;
		expect(result.highlights.decision).toBe('БРОНЗА');
	});

	test('промах по точности отменяет медаль', () => {
		const result = evaluateMedals(
			goldInput('p1', { decision: { timeMs: 500, accuracy: 0.1 } })
		)!;
		expect(result.highlights.decision).toBeNull();
	});

	test('равновесие: нижняя граница диапазона', () => {
		expect(evaluateMedals(goldInput('p1', { balance: '45-60' }))!.highlights.balance).toBe(
			'СЕРЕБРО'
		);
		expect(evaluateMedals(goldInput('p1', { balance: '30-45' }))!.highlights.balance).toBe(
			'БРОНЗА'
		);
		expect(evaluateMedals(goldInput('p1', { balance: '0-15' }))!.highlights.balance).toBeNull();
	});

	test('моторная реакция: меньше — лучше', () => {
		// Для 30–34 мужчин золото — 449.1875 мс.
		expect(evaluateMedals(goldInput('p1', { motorRightMs: 450 }))!.highlights.motorRight).toBe(
			'СЕРЕБРО'
		);
	});

	test('отсутствующие данные не дают медали', () => {
		const result = evaluateMedals(
			goldInput('p1', {
				decision: { timeMs: null, accuracy: null },
				delayedWords: null,
				logic: null
			})
		)!;
		expect(result.highlights.decision).toBeNull();
		expect(result.highlights.delayed).toBeNull();
		expect(result.highlights.logic).toBeNull();
	});

	test('нет возрастной группы → null', () => {
		expect(evaluateMedals(goldInput('p1', { age: 17 }))).toBeNull();
	});
});

describe('verdictForPosition', () => {
	test.each([
		[1, 10, 'ЗОЛОТО'],
		[2, 10, 'СЕРЕБРО'],
		[3, 10, 'СЕРЕБРО'],
		[4, 10, 'БРОНЗА'],
		[8, 10, 'БРОНЗА'],
		[9, 10, 'УЧАСТНИК'],
		[10, 10, 'УЧАСТНИК'],
		[1, 1, 'ЗОЛОТО'],
		[1, 0, 'УЧАСТНИК']
	])('позиция %i из %i → %s', (position, total, expected) => {
		expect(verdictForPosition(position, total)).toBe(expected);
	});
});

describe('computeVerdicts', () => {
	test('распределяет вердикты по рейтингу и сохраняет порядок входа', () => {
		const inputs = [
			goldInput('p1'),
			goldInput('p2', { logic: null }), // 30 баллов
			goldInput('p3', { logic: null, delayedWords: 0 }), // 27 баллов
			goldInput('p4', {
				decision: { timeMs: null, accuracy: null },
				conflict: { timeMs: null, accuracy: null },
				shortMemory: { timeMs: null, accuracy: null },
				figures: { timeMs: null, accuracy: null },
				motorRightMs: null,
				motorLeftMs: null,
				delayedWords: null,
				balance: null,
				maze: null,
				munsterberg: null,
				logic: null
			}) // 0 баллов
		];

		const results = computeVerdicts(inputs);
		expect(results.map((result) => result.id)).toEqual(['p1', 'p2', 'p3', 'p4']);
		expect(results.map((result) => result.points)).toEqual([33, 30, 27, 0]);
		// p4 не выполнил ни одной нормы и исключён из рейтинга.
		// N=3: золото — позиция 1 (ceil 0.3), серебро — тоже позиция 1
		// (ceil 0.75), поэтому позиции 2–3 получают бронзу (ceil 2.25).
		expect(results.map((result) => result.verdict)).toEqual([
			'ЗОЛОТО',
			'БРОНЗА',
			'БРОНЗА',
			'УЧАСТНИК'
		]);
		expect(results[3].warning).toBe(NO_MEDALS_WARNING);
	});

	test('пустая сессия: одиночный участник без данных не получает золото', () => {
		const results = computeVerdicts([emptyInput('p1')]);
		expect(results[0].points).toBe(0);
		expect(results[0].warning).toBe(NO_MEDALS_WARNING);
		expect(results[0].verdict).toBe('УЧАСТНИК');
	});

	test('все участники пустые → все получают статус участника', () => {
		const results = computeVerdicts([emptyInput('p1'), emptyInput('p2')]);
		expect(results.map((result) => result.verdict)).toEqual(['УЧАСТНИК', 'УЧАСТНИК']);
	});

	test('пустой участник не занимает место в рейтинге', () => {
		const results = computeVerdicts([goldInput('gold'), emptyInput('empty')]);
		expect(results.map((result) => result.verdict)).toEqual(['ЗОЛОТО', 'УЧАСТНИК']);
	});

	test('данные есть, но ни одна норматива не выполнена → участник', () => {
		const slow = emptyInput('slow');
		slow.decision = { timeMs: 30_000, accuracy: 0 };
		const results = computeVerdicts([slow]);
		expect(results[0].points).toBe(0);
		expect(results[0].verdict).toBe('УЧАСТНИК');
	});

	test('при равных баллах выше тот, у кого больше золота', () => {
		// A: 1 золото + 2 серебра = 7 баллов.
		const a = goldInput('a', {
			decision: { timeMs: null, accuracy: null },
			conflict: { timeMs: null, accuracy: null },
			shortMemory: { timeMs: null, accuracy: null },
			figures: { timeMs: null, accuracy: null },
			motorRightMs: null,
			motorLeftMs: null,
			delayedWords: 4,
			balance: null,
			maze: 2,
			munsterberg: null
			// logic = 1 → золото
		});
		// B: 2 золота + 1 бронза = 7 баллов.
		const b = goldInput('b', {
			decision: { timeMs: null, accuracy: null },
			conflict: { timeMs: null, accuracy: null },
			shortMemory: { timeMs: null, accuracy: null },
			figures: { timeMs: null, accuracy: null },
			motorRightMs: null,
			motorLeftMs: null,
			delayedWords: 5,
			balance: null,
			maze: 1,
			munsterberg: null
			// logic = 1 → золото
		});

		const results = computeVerdicts([a, b]);
		expect(results.map((result) => result.points)).toEqual([7, 7]);
		// N=2: золото 1 (ceil 0.2), серебро 1 (ceil 0.5) → вторая позиция уже бронза.
		expect(results[0].verdict).toBe('БРОНЗА');
		expect(results[1].verdict).toBe('ЗОЛОТО');
	});

	test('нет нормативов → предупреждение и статус участника', () => {
		const results = computeVerdicts([goldInput('p1', { age: 17 })]);
		expect(results[0].warning).toBe('Нет нормативов для возраста и пола');
		expect(results[0].verdict).toBe('УЧАСТНИК');
		expect(results[0].points).toBe(0);
	});

	test('пустой список → пустой результат', () => {
		expect(computeVerdicts([])).toEqual([]);
	});
});
