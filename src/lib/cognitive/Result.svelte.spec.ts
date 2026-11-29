import { cleanup, render } from 'vitest-browser-svelte';
import { afterEach, expect, it } from 'vitest';
import Chart from 'chart.js/auto';
import type { StreamTrial } from './stream';
import Result from './Result.svelte';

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

it('shows only overall cards for one chart and additional cards for separate charts', async () => {
	const single = await render(Result, { props: { results: trials.slice(0, 1) } });
	expect(single.container.querySelectorAll('dt')).toHaveLength(2);
	const canvas = single.container.querySelector('canvas')!;
	expect(Chart.getChart(canvas)?.data.datasets[0].data[0]).toMatchObject({ stimulus: 'Стимул' });
	cleanup();

	const multiple = await render(Result, { props: { results: trials } });
	expect(multiple.container.querySelectorAll('dt')).toHaveLength(6);
	expect(multiple.container.querySelectorAll('canvas')).toHaveLength(2);
	expect(multiple.container.querySelector('details, table')).toBeNull();
	expect(multiple.container.querySelector('dd')?.textContent).toBe('50%');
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
	const label = [...container.querySelectorAll('dt')].find(
		(item) => item.textContent === 'Точность нажатий'
	);
	expect(label?.parentElement?.textContent).toContain('67%');
	expect(label?.parentElement?.textContent).toContain('4 из 6');
});
