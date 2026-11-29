import { exerciseRegistry } from '$lib/exercises';
import { afterEach, expect, it, vi } from 'vitest';
import { page } from 'vitest/browser';
import { cleanup, render } from 'vitest-browser-svelte';
import type { NBackResult } from './types';

afterEach(() => {
	cleanup();
	vi.useRealTimers();
});

it.each([
	{ label: 'Числа', domain: 'numbers', target: 'number' },
	{ label: 'Эмодзи', domain: 'emoji', target: 'emoji' }
])(
	'runs $label in the trainer and stores only scored answers',
	async ({ label, domain, target }) => {
		const { default: Playground } = await exerciseRegistry['nback-stream'].playground!();
		const sendResults = vi.fn<(results: NBackResult) => void>();
		const gameEnd = vi.fn();
		await render(Playground, { props: { sendResults, gameEnd } });

		await page.getByRole('button', { name: new RegExp(label) }).click();
		await page.getByRole('button', { name: 'на 2 раньше' }).click();
		vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval', 'Date'] });
		await page.getByRole('button', { name: 'Готов', exact: true }).click();
		await expect
			.element(page.getByRole('progressbar'))
			.toHaveAttribute('aria-valuetext', '60 с');
		expect(
			document.querySelector(`[data-nback-stimulus="${domain}"]`)?.textContent?.trim()
		).toBeTruthy();
		await page.getByRole('button', { name: 'Запомнил. Следующая', exact: true }).click();
		await page.getByRole('button', { name: 'Запомнил. Следующая', exact: true }).click();
		await page.getByRole('button', { name: 'Да', exact: true }).click();
		await vi.advanceTimersByTimeAsync(60000);

		expect(sendResults).toHaveBeenCalledExactlyOnceWith({
			meta: expect.objectContaining({ sequence: expect.any(String) }),
			results: [
				expect.objectContaining({
					clickIndex: 1,
					domain,
					nBack: 2,
					target,
					stimIndex: 2,
					totalStimuli: 4,
					answer: 'yes'
				})
			]
		});
		const sequence = JSON.parse(sendResults.mock.calls[0][0].meta.sequence);
		expect(sequence).toHaveLength(4);
		expect(sequence.slice(0, 2).map((s: { truth: boolean | null }) => s.truth)).toEqual([
			null,
			null
		]);
		expect(gameEnd).toHaveBeenCalledOnce();
	}
);

it('runs the daily material at N = 2 without exposing the mode picker', async () => {
	const { default: Playground } = await exerciseRegistry['nback-stream'].playground!();
	const sendResults = vi.fn<(results: NBackResult) => void>();
	await render(Playground, {
		props: { sendResults, gameEnd: vi.fn(), data: { nbackDailyDomain: 'emoji' } }
	});
	await expect.element(page.getByText('Эмодзи · сравнивайте на 2 позиции назад')).toBeVisible();
	expect(page.getByRole('button', { name: 'Эмодзи', exact: true }).elements()).toHaveLength(0);
	expect(page.getByRole('button', { name: 'на 2 раньше' }).elements()).toHaveLength(0);
	vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval', 'Date'] });
	await page.getByRole('button', { name: 'Готов', exact: true }).click();
	await page.getByRole('button', { name: 'Запомнил. Следующая' }).click();
	await page.getByRole('button', { name: 'Запомнил. Следующая' }).click();
	await page.getByRole('button', { name: 'Да', exact: true }).click();
	await vi.advanceTimersByTimeAsync(60000);
	expect(sendResults).toHaveBeenCalledExactlyOnceWith({
		meta: expect.objectContaining({ sequence: expect.any(String) }),
		results: [expect.objectContaining({ domain: 'emoji', nBack: 2, stimIndex: 2 })]
	});
});
