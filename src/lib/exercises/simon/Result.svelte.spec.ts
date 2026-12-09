import { page } from 'vitest/browser';
import { describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import Result from './Result.svelte';
import '../../../app.css';
import { Chart } from 'chart.js';
import type { SimonResult } from './types';

/**
 * Полная сессия 35 проб (5 + 10 + 20) с известными агрегатами
 * (позиции согласованы с конгруэнтностью: red→left, blue→right,
 * green→up, yellow→down):
 *
 * Часть 1 (t1–t5): 5 проб, 3/2, 60 %, среднее (500+700+600+900)/4
 *  = 675 мс, таймаутов 1 (t4).
 * Часть 2 (t6–t15): 10 проб, 7/3, 70 %, среднее 8550/9 = 950 мс,
 *  таймаутов 1 (t11).
 * Часть 3 (t16–t35): 20 проб, 14/6, 70 %, среднее 12170/17 ≈ 715.9
 *  → 716 мс, таймаутов 3 (t23, t28, t35).
 * Итого: 35 проб, 24/11, 69 %, среднее 23420/30 ≈ 780.7 → 772 мс,
 *  таймаутов 5.
 *
 * Эффект Симона (блоки 2–3, только верные): конгруэнтные 15 проб,
 *  среднее 11290/15 ≈ 752.7 мс; инконгруэнтные 6 проб, среднее
 *  5130/6 = 855 мс; эффект ≈ 102.3 → «102 мс».
 */
type FixtureRow = [
	block: SimonResult['block'],
	trialIndex: number,
	color: SimonResult['color'],
	position: SimonResult['position'],
	congruency: SimonResult['congruency'],
	isCorrect: boolean,
	responseTimeMs: number,
	timedOut: boolean
];

const rows: FixtureRow[] = [
	// Часть 1: центр, neutral
	[1, 1, 'red', 'center', 'neutral', true, 500, false],
	[1, 2, 'blue', 'center', 'neutral', true, 700, false],
	[1, 3, 'red', 'center', 'neutral', false, 220, false],
	[1, 4, 'blue', 'center', 'neutral', false, 3000, true],
	[1, 5, 'red', 'center', 'neutral', true, 900, false],
	// Часть 2: red→left, blue→right
	[2, 6, 'red', 'left', 'congruent', true, 800, false],
	[2, 7, 'blue', 'left', 'incongruent', true, 1000, false],
	[2, 8, 'red', 'left', 'congruent', false, 700, false],
	[2, 9, 'blue', 'right', 'congruent', true, 900, false],
	[2, 10, 'red', 'right', 'incongruent', true, 1100, false],
	[2, 11, 'blue', 'left', 'incongruent', false, 3000, true],
	[2, 12, 'red', 'left', 'congruent', true, 850, false],
	[2, 13, 'blue', 'left', 'incongruent', false, 1200, false],
	[2, 14, 'red', 'left', 'congruent', true, 950, false],
	[2, 15, 'blue', 'right', 'congruent', true, 1050, false],
	// Часть 3: red→left, blue→right, green→up, yellow→down
	[3, 16, 'red', 'left', 'congruent', true, 600, false],
	[3, 17, 'blue', 'right', 'congruent', true, 700, false],
	[3, 18, 'green', 'up', 'congruent', true, 650, false],
	[3, 19, 'yellow', 'up', 'incongruent', true, 750, false],
	[3, 20, 'red', 'right', 'incongruent', false, 500, false],
	[3, 21, 'blue', 'left', 'incongruent', true, 800, false],
	[3, 22, 'green', 'up', 'congruent', true, 620, false],
	[3, 23, 'yellow', 'up', 'incongruent', false, 3000, true],
	[3, 24, 'red', 'left', 'congruent', true, 680, false],
	[3, 25, 'blue', 'left', 'incongruent', false, 900, false],
	[3, 26, 'green', 'up', 'congruent', true, 710, false],
	[3, 27, 'yellow', 'left', 'incongruent', true, 760, false],
	[3, 28, 'red', 'up', 'incongruent', false, 3000, true],
	[3, 29, 'blue', 'left', 'incongruent', true, 720, false],
	[3, 30, 'green', 'up', 'congruent', true, 640, false],
	[3, 31, 'yellow', 'left', 'incongruent', false, 1000, false],
	[3, 32, 'red', 'left', 'congruent', true, 660, false],
	[3, 33, 'blue', 'right', 'congruent', true, 780, false],
	[3, 34, 'green', 'up', 'congruent', true, 700, false],
	[3, 35, 'yellow', 'left', 'incongruent', false, 3000, true]
];

const fixture: SimonResult[] = rows.map(
	([block, trialIndex, color, position, congruency, isCorrect, responseTimeMs, timedOut]) => ({
		block,
		trialIndex,
		color,
		position,
		congruency,
		isCorrect,
		responseTimeMs,
		timedOut
	})
);

describe('Simon Result', () => {
	it('shows total and per-part metrics from answered stimuli', async () => {
		const { container } = await render(Result, { results: fixture, meta: null });
		expect(container.querySelectorAll('dt')).toHaveLength(8);
		await expect.element(page.getByText('24 из 30', { exact: true })).toBeVisible();
		await expect.element(page.getByText('772 мс', { exact: true })).toBeVisible();
		expect(container.querySelector('table')).toBeNull();
	});

	it('shows empty metrics without a canvas when there are no results', async () => {
		const { container } = await render(Result, { results: [], meta: null });
		expect(container.querySelectorAll('dt')).toHaveLength(8);
		expect(container.querySelector('canvas')).toBeNull();
	});

	it('shows the 2.0 scores and accuracy by part in one table', async () => {
		const { container } = await render(Result, {
			results: fixture,
			compactSummary: {
				scoreMetrics: [{ label: 'Исполнительные функции', value: '80/100' }],
				answerGroups: [{ label: 'Часть 2', median: 810, count: 6 }]
			}
		});
		const table = page.getByRole('table', { name: 'Итоги попытки' });
		await expect
			.element(table.getByRole('row', { name: 'Точность 80% (24 из 30)' }))
			.toBeVisible();
		expect(table.element().querySelectorAll('th[scope="rowgroup"]')).toHaveLength(3);
		expect(container.querySelector('dl')).toBeNull();
		expect(container.querySelectorAll('canvas')).toHaveLength(3);
	});
});
describe('Simon ResultsChart', () => {
	it('renders each part in its own chart and keeps fast answers while excluding timeouts', async () => {
		const { container } = await render(Result, { results: fixture });
		const sections = [...container.querySelectorAll('section')];
		expect(sections).toHaveLength(3);
		const datasets = sections.map((section, index) => {
			expect(section.querySelector('h3')?.textContent).toBe(`Часть ${index + 1}`);
			const canvas = section.querySelector('canvas')!;
			const chart = Chart.getChart(canvas);
			expect(chart?.data.datasets).toHaveLength(1);
			return chart!.data.datasets[0].data;
		});
		expect(datasets.map((rows) => rows.length)).toEqual([4, 9, 17]);
		expect(datasets[0]).toContainEqual(expect.objectContaining({ y: 220 }));
	});
});
