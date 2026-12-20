import {
	norms,
	MEDALS,
	normalizeSex,
	ageMatches,
	type NormRow,
	type Medal,
	type GtoVerdict
} from './norms';
import { pointsOf, verdictForPosition, defaultDistribution,validDistribution,type Distribution } from './verdict';
import type { ParticipantMetrics } from '$lib/server/db/controllers/gto';
import type { MotorResults } from './verdict-input';

export type Field = Exclude<keyof NormRow, 'age' | 'sex' | 'step' | 'medal'>;
export const groups: { name: string; legacyName:string; code:string; test?:string; fields: Field[] }[] = [
 { name:'Скорость принятия решений',legacyName:'Принятие решения',code:'DEC', test: 'Струп 2',fields:['decisionTime', 'decisionAccuracy'] },
 { name:'Скорость моторной реакции (правая рука)',legacyName:'Моторная реакция правой руки',code:'MOTOR_R',fields:['motorRight'] },
 { name:'Скорость моторной реакции (левая рука)',legacyName:'Моторная реакция левой руки',code:'MOTOR_L',fields:['motorLeft'] },
 { name:'Кратковременная память',legacyName:'Кратковременная память',code:'SHORT', test: 'Память',fields:['shortTime', 'shortAccuracy'] },
 { name:'Отложенная память',legacyName:'Отсроченное воспроизведение',code:'DELAYED',fields:['delayed'] },
 { name:'Тест на равновесие',legacyName:'Равновесие',code:'BALANCE',fields:['balance'] },
 { name:'Тест «Лабиринт»',legacyName:'Лабиринт',code:'MAZE',fields:['maze'] },
 { name:'Тест Мюнстерберга',legacyName:'Избирательность внимания',code:'MUNSTER',fields:['munsterberg'] },
 { name:'Когнитивный конфликт',legacyName:'Разрешение конфликта',code:'CONFLICT', test: 'Струп 3',fields:['conflictTime', 'conflictAccuracy'] },
 { name:'Найти соответствие фигурам',legacyName:'Невербальное мышление',code:'FIG', test: 'Матрицы Равена',fields:['figuresTime', 'figuresAccuracy'] },
 { name:'Логика',legacyName:'Логика',code:'LOGIC',fields:['logic'] },
];
const paired = [
	'Струп 2',
	'Струп 3',
	'Память',
	'Матрицы Равена',
	'Струп 1',
	'Арифметика',
	'Ласточка'
];
const single: Record<string, string> = {
	motorRight: 'Кнопка справа',
	motorLeft: 'Кнопка слева',
	delayed: 'Воспроизведённые слова',
	balance: 'Проба на равновесие',
	maze: 'Лабиринт Q1–Q3',
	munsterberg: 'Мюнстерберг',
	logic: 'Очная логика'
};
export function unit(f: Field) {
	if (f.endsWith('Time') || f === 'balance') return 'с';
	if (f.startsWith('motor')) return 'мс';
	if (f.endsWith('Accuracy') || f === 'munsterberg') return 'доля';
	return f === 'delayed' ? 'слов' : 'балл';
}
export const lower = (f: Field) => f.endsWith('Time') || f.startsWith('motor');
export function options(f: Field) {
	if (f.endsWith('Time')) return paired.map((x) => x + ' · время');
	if (unit(f) === 'доля') return [...paired.map((x) => x + ' · точность'), single.munsterberg];
	return Object.entries(single)
		.filter(([k]) => unit(k as Field) === unit(f) && lower(k as Field) === lower(f))
		.map(([, v]) => v);
}
export type TemplateKind = 'award' | 'participant' | 'norms';
export type Designs = Partial<Record<TemplateKind, string>>;
export type Config = {
 munsterTable?: number;
 distribution?:Distribution;
	designs?: Designs;
	enabled: Record<string, boolean>;
	sources: Record<Field, string>;
	rows: NormRow[];
};
export function defaults(): Config {
	const sources = {} as Config['sources'];
	groups.forEach((g) =>
		g.fields.forEach(
			(f) => (sources[f] = single[f] ?? g.test + (lower(f) ? ' · время' : ' · точность'))
		)
	);
	return {
		munsterTable: 1,
		enabled: Object.fromEntries(groups.map((g) => [g.fields[0], true])),
		sources,
		distribution:{...defaultDistribution},rows: structuredClone(norms)
	};
}
export function valid(c: Config) {
	return (
		c?.rows?.length === norms.length && [1,2,3].includes(c.munsterTable ?? 1) && (c.distribution===undefined||validDistribution(c.distribution)) &&
		groups.every(
			(g) =>
				typeof c.enabled?.[g.fields[0]] === 'boolean' &&
				g.fields.every(
					(f) =>
						options(f).includes(c.sources?.[f]) &&
						c.rows.every((r, i) => {
							const n = norms[i],
								v = r[f];
							return (
								r.age === n.age &&
								r.sex === n.sex &&
								r.medal === n.medal &&
								(v === null ||
									(typeof v === 'number' &&
										Number.isFinite(v) &&
										v >= 0 &&
										(unit(f) !== 'доля' || v <= 1)))
							);
						})
				)
		) &&
		groups.some((g) => c.enabled[g.fields[0]])
	);
}
export function measurements(m: ParticipantMetrics, b: MotorResults) {
	const v: Record<string, number | null> = {};
	const stats = [
		m.stroop.stage2,
		m.stroop.stage3,
		m.memory,
		{ meanTime: m.raven.averageResponseTimeMs, accuracy: m.raven.accuracy },
		m.stroop.stage1,
		m.math,
		m.swallow
	];
	stats.forEach((s, i) => {
		v[paired[i] + ' · время'] = s.meanTime && s.meanTime > 0 ? s.meanTime / 1000 : null;
		v[paired[i] + ' · точность'] = s.meanTime ? s.accuracy : null;
	});
	const e = m.editableMetrics;
	return {
		...v,
		[single.motorRight]: b.right?.avgReaction ?? null,
		[single.motorLeft]: b.left?.avgReaction ?? null,
		[single.balance]: e.balanceTest ? Number(e.balanceTest.match(/\d+/)?.[0] ?? NaN) : null,
		[single.maze]:
			e.mazeQ1 !== null && e.mazeQ2 !== null && e.mazeQ3 !== null
				? e.mazeQ1 + e.mazeQ2 + e.mazeQ3
				: null,
		[single.delayed]: m.wordScore,
		[single.logic]: e.logic,
		[single.munsterberg]: m.munsterberg.totalWordsHidden ? m.munsterberg.fractionGuessed : null
	} as Record<string, number | null>;
}
export function evaluate(
	c: Config,
	age: number,
	sex: string,
	values: Record<string, number | null>,
	munster?: ParticipantMetrics['munsterberg']
) {
	const rows = c.rows.filter((r) => r.sex === normalizeSex(sex) && ageMatches(age, r.age));
	return groups
		.filter((g) => c.enabled[g.fields[0]])
		.map((g) => {
			const metrics = g.fields.map((f) => ({
				source: c.sources[f],
                resultText: c.sources[f] === single.munsterberg && munster ? "Таблица " + (munster.table ?? 1) + " · " + (munster.totalWordsHidden ? Math.round(munster.fractionGuessed * munster.totalWordsHidden) + " из " + munster.totalWordsHidden : "—") : undefined,
				value: values[c.sources[f]] ?? null,
				unit: unit(f),
				sign: lower(f) ? '≤' : '≥',
				limits: MEDALS.map((m) => rows.find((r) => r.medal === m)?.[f] ?? null)
			}));
			const medal =
				MEDALS.find((_, i) =>
					metrics.every(
						(m) =>
							m.value !== null &&
							m.limits[i] !== null &&
							(m.sign === '≤' ? m.value <= m.limits[i]! : m.value >= m.limits[i]!)
					)
				) ?? null;
			return {
				code:g.code as string|undefined,
 name: g.name,
				metrics,
				medal,
				status: !rows.length
					? 'Нет возрастной группы'
					: metrics.some((m) => m.value === null)
						? 'Нет результата'
						: (medal ?? 'Порог не достигнут')
			};
		});
}
export type Report = {
	position?: number;
	total?: number;
	designs?: Designs;
	surname?: string;
	age?: number;
	sessionName?: string;
	comparisons?: Record<string, string>;
	ageGroup?: string;
	sex?: string;
	id: string;
	firstname: string;
	gtoId: string | null;
	details: ReturnType<typeof evaluate>;
	points: number;
	verdict: GtoVerdict;
};
export function rank(reports: Report[],distribution=defaultDistribution) {
	const scores = reports.map((r) => {
		const counts = MEDALS.map((m) => r.details.filter((d) => d.medal === m).length);
		r.points = pointsOf({ gold: counts[0], silver: counts[1], bronze: counts[2] });
		return { r, counts };
	});
	scores.sort(
		(a, b) =>
			b.r.points - a.r.points ||
			b.counts[0] - a.counts[0] ||
			b.counts[1] - a.counts[1] ||
			a.r.id.localeCompare(b.r.id)
	);
	const medalists = scores.filter((x) => x.r.points > 0).length;
	scores.forEach(({ r }, i) => {
		r.position = i + 1;
		r.total = scores.length;
		r.verdict = r.points ? verdictForPosition(i + 1, medalists,distribution) : 'УЧАСТНИК';
		r.comparisons = {};
		for (const row of r.details) {
			const m = row.metrics[0];
			if(row.metrics.some(metric=>metric.value===null)){r.comparisons[row.name]='—';continue;}
			const peers = reports
				.filter((other) => other.id !== r.id)
				.map(other=>other.details.find(d=>d.name===row.name))
 .filter(peer=>peer?.metrics.every(metric=>metric.value!==null))
 .map(peer=>peer?.metrics[0].value)
				.filter((v): v is number => v != null);
			if (m.value == null || !peers.length) {
				r.comparisons[row.name] = '—';
				continue;
			}
			const worse = peers.filter((v) =>
				m.sign === '≤' ? v > m.value! : v < m.value!
			).length;
			r.comparisons[row.name] =
				'Результат выше, чем у ' +
				Math.max(25, Math.round((100 * worse) / peers.length)) +
				'% участников';
		}
	});
	return reports;
}
