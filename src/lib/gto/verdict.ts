/**
 * Движок вердикта ГТО-М.
 *
 * Повторяет логику референсного генератора: по 11 нормативам определяется
 * лучшая достигнутая медаль, затем по сумме баллов (3/2/1) и порогам
 * 10/25/75% участнику присваивается итоговый статус.
 *
 * Модуль чистый: никаких DOM, БД и файлов — безопасен для SSR и тестов.
 */
import { MEDALS, selectNorms, type GtoVerdict, type Medal, type NormRow } from './norms';

/** Участник не попал ни в одну возрастную группу нормативов. */
export const NO_NORMS_WARNING = 'Нет нормативов для возраста и пола';
/** Участник есть, но ни один норматив не выполнен (в том числе пустая сессия). */
export const NO_MEDALS_WARNING = 'Нет выполненных нормативов';

export type VerdictTimeAccuracy = {
	/** Среднее время в миллисекундах (как хранится в БД). */
	timeMs: number | null;
	/** Доля правильных ответов 0..1. */
	accuracy: number | null;
};

export type VerdictInput = {
	id: string;
	age: number;
	sex: string;
	/** Струп, часть 2. */
	decision: VerdictTimeAccuracy;
	/** Струп, часть 3. */
	conflict: VerdictTimeAccuracy;
	/** Тест на память. */
	shortMemory: VerdictTimeAccuracy;
	/** Матрицы Равена. */
	figures: VerdictTimeAccuracy;
	motorRightMs: number | null;
	motorLeftMs: number | null;
	/** Количество верных слов (0..5). */
	delayedWords: number | null;
	/** Диапазон равновесия: «0-15» … «60+». */
	balance: string | null;
	/** Сумма лабиринтов Q1–Q3. */
	maze: number | null;
	/** Доля найденных слов 0..1. */
	munsterberg: number | null;
	logic: number | null;
};

export type VerdictHighlights = Record<
	| 'decision'
	| 'conflict'
	| 'shortMemory'
	| 'figures'
	| 'motorRight'
	| 'motorLeft'
	| 'delayed'
	| 'balance'
	| 'maze'
	| 'munsterberg'
	| 'logic',
	Medal | null
>;

export type MedalCounts = {
	gold: number;
	silver: number;
	bronze: number;
};

export type VerdictResult = {
	id: string;
	counts: MedalCounts;
	points: number;
	verdict: GtoVerdict;
	/** Причина, по которой нормативы не удалось применить. */
	warning?: string;
};

const BALANCE_LOWER_BOUND: Record<string, number> = {
	'0-15': 0,
	'15-30': 15,
	'30-45': 30,
	'45-60': 45,
	'60+': 60
};

function balanceLowerBound(value: string | null): number | null {
	if (!value) return null;
	const text = value.trim().replace(/\s/g, '');
	if (text in BALANCE_LOWER_BOUND) return BALANCE_LOWER_BOUND[text];
	const match = text.match(/\d+(?:[.,]\d+)?/);
	return match ? Number(match[0].replace(',', '.')) : null;
}

function seconds(timeMs: number | null): number | null {
	return timeMs === null ? null : timeMs / 1000;
}

/** Время ≤ норматива И точность ≥ норматива. */
function passesDual(
	timeMs: number | null,
	accuracy: number | null,
	normTime: number | null,
	normAccuracy: number | null
): boolean {
	const time = seconds(timeMs);
	return (
		time !== null &&
		accuracy !== null &&
		normTime !== null &&
		normAccuracy !== null &&
		time <= normTime &&
		accuracy >= normAccuracy
	);
}

/** Меньше — лучше (моторная реакция, мс). */
function passesLower(result: number | null, norm: number | null): boolean {
	return result !== null && norm !== null && result <= norm;
}

/** Больше — лучше (слова, равновесие, лабиринт, Мюнстерберг, логика). */
function passesHigher(result: number | null, norm: number | null): boolean {
	return result !== null && norm !== null && result >= norm;
}

function bestMedal(
	norms: Record<Medal, NormRow>,
	predicate: (norm: NormRow) => boolean
): Medal | null {
	for (const medal of MEDALS) {
		if (predicate(norms[medal])) return medal;
	}
	return null;
}

/** Лучшая медаль по каждой из 11 строк нормативов. */
export function evaluateMedals(
	input: VerdictInput
): { highlights: VerdictHighlights; counts: MedalCounts } | null {
	const norms = selectNorms(input.age, input.sex);
	if (!norms) return null;

	const highlights: VerdictHighlights = {
		decision: bestMedal(norms, (n) =>
			passesDual(
				input.decision.timeMs,
				input.decision.accuracy,
				n.decisionTime,
				n.decisionAccuracy
			)
		),
		conflict: bestMedal(norms, (n) =>
			passesDual(
				input.conflict.timeMs,
				input.conflict.accuracy,
				n.conflictTime,
				n.conflictAccuracy
			)
		),
		shortMemory: bestMedal(norms, (n) =>
			passesDual(
				input.shortMemory.timeMs,
				input.shortMemory.accuracy,
				n.shortTime,
				n.shortAccuracy
			)
		),
		figures: bestMedal(norms, (n) =>
			passesDual(
				input.figures.timeMs,
				input.figures.accuracy,
				n.figuresTime,
				n.figuresAccuracy
			)
		),
		motorRight: bestMedal(norms, (n) => passesLower(input.motorRightMs, n.motorRight)),
		motorLeft: bestMedal(norms, (n) => passesLower(input.motorLeftMs, n.motorLeft)),
		delayed: bestMedal(norms, (n) => passesHigher(input.delayedWords, n.delayed)),
		balance: bestMedal(norms, (n) => passesHigher(balanceLowerBound(input.balance), n.balance)),
		maze: bestMedal(norms, (n) => passesHigher(input.maze, n.maze)),
		munsterberg: bestMedal(norms, (n) => passesHigher(input.munsterberg, n.munsterberg)),
		logic: bestMedal(norms, (n) => passesHigher(input.logic, n.logic))
	};

	const counts: MedalCounts = { gold: 0, silver: 0, bronze: 0 };
	for (const medal of Object.values(highlights)) {
		if (medal === 'ЗОЛОТО') counts.gold++;
		else if (medal === 'СЕРЕБРО') counts.silver++;
		else if (medal === 'БРОНЗА') counts.bronze++;
	}

	return { highlights, counts };
}

export function pointsOf(counts: MedalCounts): number {
	return counts.gold * 3 + counts.silver * 2 + counts.bronze;
}

/**
 * Итоговый статус по позиции в рейтинге (1-based).
 * Пороги: первые 10% — золото, до 25% — серебро, до 75% — бронза.
 */
export const defaultDistribution = {gold:10,silver:25,bronze:75};
export type Distribution = typeof defaultDistribution;
export function validDistribution(d:Distribution){
 return !!d && [d.gold,d.silver,d.bronze].every(x=>Number.isFinite(x)&&x>=0&&x<=100) && d.gold<=d.silver && d.silver<=d.bronze;
}
export function verdictForPosition(position: number, total: number, distribution=defaultDistribution): GtoVerdict {
	if (total <= 0) return 'УЧАСТНИК';
	if (position <= Math.ceil(total * distribution.gold / 100)) return 'ЗОЛОТО';
	if (position <= Math.ceil(total * distribution.silver / 100)) return 'СЕРЕБРО';
	if (position <= Math.ceil(total * distribution.bronze / 100)) return 'БРОНЗА';
	return 'УЧАСТНИК';
}

function compareResults(
	a: { points: number; counts: MedalCounts; id: string },
	b: { points: number; counts: MedalCounts; id: string }
): number {
	if (b.points !== a.points) return b.points - a.points;
	if (b.counts.gold !== a.counts.gold) return b.counts.gold - a.counts.gold;
	if (b.counts.silver !== a.counts.silver) return b.counts.silver - a.counts.silver;
	if (b.counts.bronze !== a.counts.bronze) return b.counts.bronze - a.counts.bronze;
	return a.id.localeCompare(b.id);
}

/**
 * Считает вердикты для всех участников сессии.
 * Результат возвращается в порядке входного массива.
 */
export function computeVerdicts(inputs: VerdictInput[]): VerdictResult[] {
	const evaluated = inputs.map((input) => {
		const medals = evaluateMedals(input);
		const counts = medals?.counts ?? { gold: 0, silver: 0, bronze: 0 };
		const points = pointsOf(counts);
		// Медаль возможна только при выполненном нормативе. Пустая сессия (все
		// показатели null) и участник, не сдавший ни одной нормы, не должны
		// получать приз: иначе одиночный участник автоматически становился
		// «золотом» по правилу верхних 10%.
		const warning = !medals ? NO_NORMS_WARNING : points === 0 ? NO_MEDALS_WARNING : undefined;
		return { id: input.id, counts, points, warning };
	});

	// В рейтинге участвуют только участники с выполненными нормативами.
	const ranked = evaluated.filter((entry) => !entry.warning).sort(compareResults);
	const verdictById = new Map<string, GtoVerdict>();
	ranked.forEach((entry, index) => {
		verdictById.set(entry.id, verdictForPosition(index + 1, ranked.length));
	});

	return evaluated.map((entry) => ({
		...entry,
		verdict: entry.warning ? 'УЧАСТНИК' : (verdictById.get(entry.id) ?? 'УЧАСТНИК')
	}));
}
