import { exerciseRegistry } from '$lib/exercises';
import '../../app.css';
import { afterEach, expect, it, vi } from 'vitest';
import { tick } from 'svelte';
import { page } from 'vitest/browser';
import { cleanup, render } from 'vitest-browser-svelte';
import ChoicePlayground from './ChoicePlayground.svelte';

afterEach(() => {
	cleanup();
	vi.restoreAllMocks();
	vi.useRealTimers();
});

it('keeps the Raven matrix in place during answer feedback and timeout', async () => {
	let now = 0;
	vi.spyOn(performance, 'now').mockImplementation(() => now);
	const { container } = await render(ChoicePlayground, {
		props: { data: { slug: 'raven-matrices' }, gameEnd: vi.fn(), sendResults: vi.fn() }
	});
	await page.getByRole('button', { name: 'Готов' }).click();
	await expect.element(page.getByText(/Сложность [1-3]/)).toBeVisible();

	const first = page.getByRole('button', { name: 'Вариант 1' });
	const matrix = container.querySelector('[aria-label="Матрица задания"]')!;
	const position = matrix.getBoundingClientRect().toJSON();
	now = 1000;
	await first.click();
	await expect.element(first).toBeDisabled();
	await expect.element(first).toHaveClass('selected');
	expect(container.querySelectorAll('button.correct')).toHaveLength(1);
	expect(matrix.getBoundingClientRect().toJSON()).toEqual(position);
	await expect.element(page.getByText('Задание 1 из 10')).toBeVisible();

	now += 500;
	await expect.element(page.getByText('Задание 2 из 10')).toBeVisible();
	await expect.element(first).toBeEnabled();

	now += 30000;
	await expect.element(page.getByText('Время вышло')).toBeVisible();
	await expect.element(first).toBeDisabled();
	expect(container.querySelectorAll('button.correct')).toHaveLength(0);

	now += 500;
	await expect.element(page.getByText('Задание 3 из 10')).toBeVisible();
	await expect.element(first).toBeEnabled();
});

it('opens Origami answers after the first show and keeps the deadline during replay', async () => {
	vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] });
	let now = 0;
	vi.spyOn(performance, 'now').mockImplementation(() => now);
	const { container } = await render(ChoicePlayground, {
		props: { data: { slug: 'origami' }, gameEnd: vi.fn(), sendResults: vi.fn() }
	});
	await page.getByRole('button', { name: 'Готов' }).click();
	const bar = page.getByRole('progressbar');
	const replay = page.getByRole('button', { name: 'Повторить' });
	const option = page.getByRole('button', { name: 'Вариант 1' });
	expect(container.querySelector('[role="progressbar"]')).toBeNull();
	expect(page.getByRole('button', { name: 'Пропустить' }).elements()).toHaveLength(0);
	await expect.element(replay).toBeDisabled();

	await vi.advanceTimersByTimeAsync(8000);
	expect(container.textContent).toContain('Выберите развёрнутый лист');
	await expect.element(bar).toHaveAttribute('aria-valuetext', '30 с');
	await expect.element(option).toBeEnabled();

	now = 3000;
	await replay.click();
	await expect.element(bar).toHaveAttribute('aria-valuetext', '27 с');
	now = 5000;
	await vi.advanceTimersByTimeAsync(8000);
	await expect.element(bar).toHaveAttribute('aria-valuetext', '25 с');

	(option.element() as HTMLButtonElement).click();
	await tick();
	expect((option.element() as HTMLButtonElement).disabled).toBe(true);
	await expect.element(page.getByText('Задание 1 из 10')).toBeVisible();
	now = 5500;
	await vi.advanceTimersByTimeAsync(50);
	await expect.element(page.getByText('Задание 2 из 10')).toBeVisible();
	expect(container.querySelector('[role="progressbar"]')).toBeNull();
});

it('shows compact rotation feedback in the component loaded by the trainer', async () => {
	let now = 0;
	vi.spyOn(performance, 'now').mockImplementation(() => now);
	const { default: RotationPlayground } = await exerciseRegistry.rotation.playground!();
	await render(RotationPlayground, {
		props: { data: { slug: 'rotation' }, gameEnd: vi.fn(), sendResults: vi.fn() }
	});
	await page.getByRole('button', { name: 'Готов' }).click();
	await expect.element(page.getByText(/Сложность: (Лёгкая|Средняя|Сложная)/)).toBeVisible();

	const option = page.getByRole('button', { name: 'Вариант 1' });
	const button = option.element() as HTMLButtonElement;
	const figure = button.querySelector('svg')!;
	const position = button.getBoundingClientRect().toJSON();
	expect(position.height).toBeLessThanOrEqual(80);

	now = 1000;
	button.click();
	await expect.element(option).toBeDisabled();
	await expect.element(option).toHaveClass('rotation-selected');
	expect(getComputedStyle(figure).visibility).toBe('visible');
	expect(button.getBoundingClientRect().toJSON()).toEqual(position);
	await expect.element(page.getByTestId('rotation-counter')).toHaveTextContent('Задание 1/10');

	now = 1500;
	await expect.element(page.getByTestId('rotation-counter')).toHaveTextContent('Задание 2/10');
	await expect.element(option).toBeEnabled();
	expect(button.classList.contains('rotation-selected')).toBe(false);
});
