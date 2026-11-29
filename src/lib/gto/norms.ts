/**
 * Нормативы ГТО-М: статическая таблица из официального XLSX.
 *
 * JSON сгенерирован `scripts/generate-gto-norms.mjs` и коммитится в репозиторий,
 * чтобы рантайм не зависел от Excel. Модуль чистый и SSR-безопасный.
 */
import rawNorms from './norms.json';

export const MEDALS = ['ЗОЛОТО', 'СЕРЕБРО', 'БРОНЗА'] as const;
export type Medal = (typeof MEDALS)[number];

export const GTO_VERDICTS = [...MEDALS, 'УЧАСТНИК'] as const;
export type GtoVerdict = (typeof GTO_VERDICTS)[number];

export type NormSex = 'Мужской' | 'Женский';

export type NormRow = {
	/** Ступень из таблицы (7–18), справочно. */
	step: number | null;
	/** «18-19», «20-24», …, «70+». */
	age: string;
	sex: NormSex;
	medal: Medal;
	conflictTime: number | null;
	conflictAccuracy: number | null;
	decisionTime: number | null;
	decisionAccuracy: number | null;
	shortTime: number | null;
	shortAccuracy: number | null;
	figuresTime: number | null;
	figuresAccuracy: number | null;
	munsterberg: number | null;
	motorRight: number | null;
	motorLeft: number | null;
	balance: number | null;
	maze: number | null;
	delayed: number | null;
	logic: number | null;
};

export const norms = rawNorms as NormRow[];

/** Проверка значения из формы/БД на допустимый вердикт. */
export function isGtoVerdict(value: unknown): value is GtoVerdict {
	return typeof value === 'string' && (GTO_VERDICTS as readonly string[]).includes(value);
}

/** «male» / «Мужской» / «м» → «Мужской»; «female» / «Женский» → «Женский». */
export function normalizeSex(value: string | null | undefined): NormSex | null {
	const text = String(value ?? '')
		.trim()
		.toLowerCase();
	if (text.startsWith('м') || text === 'male' || text === 'm') return 'Мужской';
	if (text.startsWith('ж') || text === 'female' || text === 'f') return 'Женский';
	return null;
}

/** Совпадение возраста с подписью диапазона: «18-19», «70+», «старше 70». */
export function ageMatches(age: number, label: string): boolean {
	const text = String(label).trim().toLowerCase().replace('лет', '');
	const numbers = [...text.matchAll(/\d+/g)].map((match) => Number(match[0]));
	if (numbers.length === 0) return false;
	if (text.includes('+') || text.includes('старше') || text.includes('более')) {
		return age >= numbers[0];
	}
	if (numbers.length >= 2) {
		return age >= numbers[0] && age <= numbers[1];
	}
	return age === numbers[0];
}

/**
 * Три строки нормативов (золото/серебро/бронза) для возраста и пола.
 * `null` — если группа не найдена или в таблице нет полного набора медалей.
 */
export function selectNorms(
	age: number,
	sex: string | null | undefined
): Record<Medal, NormRow> | null {
	const normalizedSex = normalizeSex(sex);
	if (!normalizedSex) return null;

	const candidates = norms.filter((row) => row.sex === normalizedSex && ageMatches(age, row.age));
	if (candidates.length === 0) return null;

	const byMedal = {} as Record<Medal, NormRow>;
	for (const medal of MEDALS) {
		const row = candidates.find((candidate) => candidate.medal === medal);
		if (!row) return null;
		byMedal[medal] = row;
	}
	return byMedal;
}
