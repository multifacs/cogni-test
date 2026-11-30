import { describe, expect, test } from 'vitest';
import { certificateReadiness, type CertificateReadinessInput } from './readiness';

const COMPLETE: CertificateReadinessInput = {
	verdict: 'БРОНЗА',
	balanceTest: '45-60',
	mazeQ1: 1,
	mazeQ2: 1,
	mazeQ3: 0,
	mazeVRNumber: 12,
	buttonTestNumber: 7,
	logic: 1
};

describe('certificateReadiness', () => {
	test('все поля заполнены → готов', () => {
		expect(certificateReadiness(COMPLETE)).toEqual({ ready: true, missing: [] });
	});

	test('без вердикта → не готов', () => {
		const result = certificateReadiness({ ...COMPLETE, verdict: null });
		expect(result.ready).toBe(false);
		expect(result.missing).toEqual(['Итоговый вердикт']);
	});

	test('пустая строка вердикта считается незаполненной', () => {
		expect(certificateReadiness({ ...COMPLETE, verdict: '' }).ready).toBe(false);
	});

	test('нет всех кабинетных метрик → перечисляет их в порядке полей', () => {
		const result = certificateReadiness({ verdict: 'ЗОЛОТО' });
		expect(result.ready).toBe(false);
		expect(result.missing).toEqual([
			'Тест на баланс',
			'Лабиринт Q1',
			'Лабиринт Q2',
			'Лабиринт Q3',
			'Лабиринт VR №',
			'Кнопочный тест №',
			'Логика'
		]);
	});

	test('ноль — допустимое значение', () => {
		const result = certificateReadiness({
			...COMPLETE,
			mazeQ1: 0,
			mazeQ2: 0,
			mazeQ3: 0,
			mazeVRNumber: 0,
			buttonTestNumber: 0,
			logic: 0
		});
		expect(result).toEqual({ ready: true, missing: [] });
	});

	test('NaN не считается заполненным', () => {
		const result = certificateReadiness({ ...COMPLETE, logic: Number.NaN });
		expect(result.missing).toEqual(['Логика']);
	});

	test('не Robust: undefined тоже не заполнен', () => {
		const result = certificateReadiness({ ...COMPLETE, balanceTest: undefined });
		expect(result.missing).toEqual(['Тест на баланс']);
	});
});
