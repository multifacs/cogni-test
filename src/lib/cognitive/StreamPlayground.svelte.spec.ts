import { cleanup, render } from 'vitest-browser-svelte';
import { page } from 'vitest/browser';
import { afterEach, expect, it, vi } from 'vitest';
import StreamPlayground from './StreamPlayground.svelte';

afterEach(() => {
	cleanup();
	vi.restoreAllMocks();
});

it('shows the title only before flight and keeps one decreasing timer with seconds', async () => {
	let now = 0;
	vi.spyOn(performance, 'now').mockImplementation(() => now);
	const { container } = await render(StreamPlayground, {
		props: { data: { slug: 'swallow' }, gameEnd: vi.fn(), sendResults: vi.fn() }
	});
	expect(container.querySelector('h1')).not.toBeNull();
	await page.getByRole('button', { name: 'Готов' }).click();
	expect(container.querySelector('h1')).toBeNull();
	const bar = page.getByRole('progressbar');
	await expect.element(bar).toHaveAttribute('aria-valuetext', '60 с');
	now = 1500;
	await expect.element(bar).toHaveAttribute('aria-valuetext', '59 с');
	await expect.element(bar).toHaveAttribute('aria-valuenow', '58500');
	expect(container.querySelectorAll('[role="progressbar"]')).toHaveLength(1);
});

it('runs the Simon parts only after manual starts and discards unanswered stimuli', async () => {
	let now = 0;
	vi.spyOn(performance, 'now').mockImplementation(() => now);
	const sendResults = vi.fn();
	const { container } = await render(StreamPlayground, {
		props: { data: { slug: 'simon' }, gameEnd: vi.fn(), sendResults }
	});
	await expect.element(page.getByRole('heading', { name: 'Задание Симона' })).toBeVisible();
	expect(container.querySelector('[role="progressbar"]')).toBeNull();
	await page.getByRole('button', { name: 'Готов' }).click();
	await expect.element(page.getByRole('progressbar')).toHaveAttribute('aria-valuetext', '10 с');
	expect(container.querySelector('[data-simon-stimulus]')?.getAttribute('data-position')).toBe(
		'center'
	);
	expect(container.querySelector('h1')).toBeNull();
	now = 500;
	await page.getByRole('button', { name: 'Влево' }).click();
	now = 10000;
	await expect.element(page.getByText('Часть 2 из 3 · 30 с')).toBeVisible();
	now = 50000;
	await page.getByRole('button', { name: 'Начать часть' }).click();
	await expect.element(page.getByRole('progressbar')).toHaveAttribute('aria-valuetext', '30 с');
	expect(['left', 'right']).toContain(
		container.querySelector('[data-simon-stimulus]')?.getAttribute('data-position')
	);
	now = 80000;
	await expect.element(page.getByText('Часть 3 из 3 · 60 с')).toBeVisible();
	await page.getByRole('button', { name: 'Начать часть' }).click();
	await expect.element(page.getByRole('button', { name: 'Вверх' })).toBeVisible();
	now = 140000;
	await expect.poll(() => sendResults.mock.calls.length).toBe(1);
	expect(sendResults.mock.calls[0][0].results).toHaveLength(1);
});
