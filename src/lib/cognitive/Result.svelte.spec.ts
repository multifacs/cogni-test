import { cleanup, render } from 'vitest-browser-svelte';
import { page } from 'vitest/browser';
import { afterEach, expect, it } from 'vitest';
import Chart from 'chart.js/auto';
import type { StreamTrial } from './stream';
import { splitVersion } from './speed';
import Result from './Result.svelte';
import '../../app.css';

afterEach(cleanup);

const trials: StreamTrial[] = [1, 2].map((part) => ({
	trial: part,
	part,
	stimulus: { text: 'Стимул', rule: 'test', expected: 'yes', options: ['yes', 'no'] },
	response: part === 1 ? 'yes' : 'no',
	rt: 500,
	correct: part === 1,
	timeout: false,
	deadline: 30000
}));

it('shows 2.0 scores, medians and valid answer counts in a padded table on mobile', async () => {
	const { innerWidth, innerHeight } = window;
	const results = Array.from({ length: 12 }, (_, index) => ({
		...trials[0],
		trial: index + 1,
		stimulus: {
			...trials[0].stimulus,
			text: `🐦 ${['←', '→', '↑', '↓'][index % 4]}`,
			rule: index < 6 ? 'Куда летит' : 'Откуда прилетела'
		},
		rt: 700
	}));
	try {
		await page.viewport(320, 640);
		const { container } = await render(Result, {
			props: {
				results,
				meta: { task: 'swallow', score_version: splitVersion, completed: 'true' }
			}
		});
		const table = page.getByRole('table', { name: 'Итоги попытки' });
		await expect.element(table).toBeVisible();
		const countHeader = table.getByRole('columnheader', { name: 'Верные ответы ≥ 300 мс' });
		await expect.element(countHeader).toBeVisible();
		const threshold = countHeader.element().querySelector('span')!;
		expect(getComputedStyle(threshold).display).toBe('block');
		await expect
			.element(table.getByRole('row', { name: 'Исполнительные функции 100/100' }))
			.toBeVisible();
		await expect
			.element(table.getByRole('row', { name: 'Скорость реакции 92/100' }))
			.toBeVisible();
		await expect
			.element(table.getByRole('row', { name: 'Точность 100% (12 из 12)' }))
			.toBeVisible();
		expect(table.getByRole('row', { name: 'Точность 100% (6 из 6)' }).elements()).toHaveLength(2);
		expect(table.getByRole('row', { name: 'Среднее время 700 мс' }).elements()).toHaveLength(3);
		expect(container.querySelector('dl')).toBeNull();
		const chart = Chart.getChart(container.querySelector('canvas')!);
		expect(chart?.data.datasets[0].data.slice(0, 4)).toMatchObject([
			{ stimulus: '←' },
			{ stimulus: '→' },
			{ stimulus: '↑' },
			{ stimulus: '↓' }
		]);
		const group = table.getByRole('row', { name: 'Куда летит 700 мс Медиана 6' });
		await expect.element(group).toBeVisible();
		expect(group.element().querySelectorAll('td')).toHaveLength(2);
		expect(getComputedStyle(group.element().querySelector('td span')!).display).toBe('block');
		expect(table.element().getBoundingClientRect().left).toBeGreaterThan(
			container.getBoundingClientRect().left
		);
		expect(table.element().getBoundingClientRect().right).toBeLessThan(
			container.getBoundingClientRect().right
		);

		await page.viewport(1280, 900);
		expect(getComputedStyle(threshold).display).toBe('inline');
		await expect
			.element(table.getByRole('row', { name: 'Куда летит 700 мс (Медиана) 6' }))
			.toBeVisible();
	} finally {
		await page.viewport(innerWidth, innerHeight);
	}
});

it('renders recognition medians without a 300 ms threshold and keeps invalid score reasons', async () => {
	const memory = await render(Result, {
		props: {
			meta: { task: 'memory' },
			results: [{ ...trials[0], rt: 250, stimulus: { ...trials[0].stimulus, truth: true } }]
		}
	});
	await expect
		.element(page.getByRole('row', { name: /Совпадение 250 мс.*1$/ }))
		.toBeVisible();
	expect(memory.container.querySelector('thead')?.textContent).not.toContain('300');
	cleanup();

	const invalid = await render(Result, {
		props: {
			meta: { task: 'swallow', score_version: splitVersion, completed: 'false' },
			results: [{ ...trials[0], rt: 200 }]
		}
	});
	const rows = [...invalid.container.querySelectorAll('tbody tr')];
	expect(rows[0].textContent).toContain('Исполнительные функции');
	expect(rows[0].textContent).not.toContain('/100');
	expect(rows[0].querySelector('td')?.textContent?.trim()).toBeTruthy();
	expect(rows.find((row) => row.querySelector('th')?.textContent === 'test')?.textContent).toMatch(
		/test\s*—\s*0/
	);
});

it('shows overall and part metrics in one table for Stroop', async () => {
	const single = await render(Result, { props: { results: trials.slice(0, 1) } });
	expect(single.container.querySelectorAll('tbody tr')).toHaveLength(2);
	const canvas = single.container.querySelector('canvas')!;
	expect(Chart.getChart(canvas)?.data.datasets[0].data[0]).toMatchObject({ stimulus: 'Стимул' });
	cleanup();

	const multiple = await render(Result, { props: { results: trials, meta: { task: 'stroop' } } });
	expect(multiple.container.querySelectorAll('table')).toHaveLength(1);
	expect(multiple.container.querySelectorAll('tbody th[scope="row"]')).toHaveLength(6);
	expect(multiple.container.querySelectorAll('tbody th[scope="rowgroup"]')).toHaveLength(2);
	expect(multiple.container.querySelectorAll('canvas')).toHaveLength(2);
	expect(multiple.container.querySelector('dl, details')).toBeNull();
	expect(multiple.container.querySelector('tbody td')?.textContent).toContain('50%');
});

it.each(['math', 'raven-matrices'])('shows %s metrics in a table above the chart', async (task) => {
	const { container } = await render(Result, {
		props: { results: trials.slice(0, 1), meta: { task } }
	});

	const table = page.getByRole('table', { name: 'Итоги попытки' });
	await expect.element(table.getByRole('row', { name: 'Точность 100% (1 из 1)' })).toBeVisible();
	await expect.element(table.getByRole('row', { name: 'Среднее время 500 мс' })).toBeVisible();
	expect(container.querySelector('dl')).toBeNull();
	expect(container.querySelector('canvas')).not.toBeNull();
});

it('shows expandable search fields and distinguishes found and missed words', async () => {
	const fields = [1, 2, 3].map((field) => ({
		...trials[0],
		trial: field,
		stimulus: {
			...trials[0].stimulus,
			board: { targets: [{ value: 'комета' }, { value: 'планета' }] }
		},
		response: JSON.stringify([{ target: 0, time: 500 }]),
		rt: 3000
	}));
	const { container } = await render(Result, {
		props: { results: fields, meta: { task: 'munsterberg' } }
	});
	const panels = [...container.querySelectorAll('details')];
	expect(container.querySelector('table')?.textContent).toContain('Всего найдено слов');
	expect(panels).toHaveLength(3);
	expect(container.querySelector('canvas')).toBeNull();
	expect(panels[0].querySelector('summary')?.textContent).toContain('1 из 2');
	panels[0].querySelector('summary')?.click();
	expect(panels[0].open).toBe(true);
	const [found, missed] = [...panels[0].querySelectorAll('li')];
	expect(found.querySelector('.sr-only')?.textContent).toBe('Найдено');
	expect(found.textContent).toContain('комета');
	expect(missed.querySelector('.sr-only')?.textContent).toBe('Не найдено');
	expect(missed.textContent).toContain('планета');
});

it('counts correct Corsi clicks over the full length of all presented sequences', async () => {
	const { container } = await render(Result, {
		props: {
			meta: { task: 'corsi-block' },
			results: [
				{
					...trials[0],
					stimulus: { ...trials[0].stimulus, sequence: ['0', '1', '2'], length: 3 },
					response: '["0","4",""]',
					correct: false
				},
				{
					...trials[0],
					trial: 2,
					stimulus: { ...trials[0].stimulus, sequence: ['1', '1', '2'], length: 3 },
					response: '["1","1","2"]',
					corsi: {
						clicks: [1, 1, 2],
						correctPrefix: [1, 1, 2],
						firstError: null,
						elapsedMs: 500
					}
				}
			]
		}
	});
	const label = [...container.querySelectorAll('th[scope="row"]')].find(
		(item) => item.textContent === 'Точность нажатий'
	);
	expect(label?.parentElement?.textContent).toContain('67%');
	expect(label?.parentElement?.textContent).toContain('4 из 6');
});
