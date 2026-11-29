import { describe, expect, test } from 'vitest';
import { MEDALS, ageMatches, isGtoVerdict, normalizeSex, norms, selectNorms } from './norms';

describe('norms — таблица', () => {
	test('24 возрастно-половые группы по 3 медали', () => {
		const groups = new Set(norms.map((row) => `${row.age}|${row.sex}`));
		expect(groups.size).toBe(24);
		expect(norms).toHaveLength(72);

		for (const group of groups) {
			const [age, sex] = group.split('|');
			const rows = norms.filter((row) => row.age === age && row.sex === sex);
			expect(rows.map((row) => row.medal).sort()).toEqual([...MEDALS].sort());
		}
	});
});

describe('normalizeSex', () => {
	test.each([
		['male', 'Мужской'],
		['Мужской', 'Мужской'],
		['м', 'Мужской'],
		['female', 'Женский'],
		['Женский', 'Женский'],
		['ж', 'Женский']
	])('%s → %s', (input, expected) => {
		expect(normalizeSex(input)).toBe(expected);
	});

	test('неизвестное значение → null', () => {
		expect(normalizeSex('')).toBeNull();
		expect(normalizeSex(null)).toBeNull();
		expect(normalizeSex('unknown')).toBeNull();
	});
});

describe('ageMatches', () => {
	test.each([
		[18, '18-19', true],
		[19, '18-19', true],
		[20, '18-19', false],
		[17, '18-19', false],
		[70, '70+', true],
		[99, '70+', true],
		[69, '70+', false],
		[65, '65-69', true],
		[69, '65-69', true],
		[70, '65-69', false]
	])('%i лет, «%s» → %s', (age, label, expected) => {
		expect(ageMatches(age, label)).toBe(expected);
	});
});

describe('selectNorms', () => {
	test('возвращает три строки для возраста и пола', () => {
		const selected = selectNorms(30, 'male');
		expect(selected).not.toBeNull();
		expect(selected!['ЗОЛОТО'].age).toBe('30-34');
		expect(selected!['СЕРЕБРО'].sex).toBe('Мужской');
		expect(selected!['БРОНЗА'].medal).toBe('БРОНЗА');
	});

	test('70+ для женщины', () => {
		const selected = selectNorms(75, 'female');
		expect(selected!['ЗОЛОТО'].age).toBe('70+');
		expect(selected!['ЗОЛОТО'].sex).toBe('Женский');
	});

	test('нет группы для 17 лет → null', () => {
		expect(selectNorms(17, 'male')).toBeNull();
	});

	test('неизвестный пол → null', () => {
		expect(selectNorms(30, 'unknown')).toBeNull();
	});
});

describe('isGtoVerdict', () => {
	test('допустимые значения', () => {
		for (const value of ['ЗОЛОТО', 'СЕРЕБРО', 'БРОНЗА', 'УЧАСТНИК']) {
			expect(isGtoVerdict(value)).toBe(true);
		}
	});

	test('остальное → false', () => {
		expect(isGtoVerdict('GOLD')).toBe(false);
		expect(isGtoVerdict(null)).toBe(false);
		expect(isGtoVerdict(undefined)).toBe(false);
	});
});
