import '../../app.css';
import { afterEach, expect, it, vi } from 'vitest';
import { page } from 'vitest/browser';
import { cleanup, render } from 'vitest-browser-svelte';
import AdaptivePlayground from './AdaptivePlayground.svelte';

vi.mock('$lib/exercises/corsi-block/logic/engine', async (importOriginal) => ({
	...(await importOriginal<typeof import('$lib/exercises/corsi-block/logic/engine')>()),
	generateSequence: () => [0, 0, 1]
}));

afterEach(() => {
	cleanup();
	vi.restoreAllMocks();
	vi.useRealTimers();
});

it('changes the shade of the same block on repeated clicks, and ends the task on the first error', async () => {
	vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] });
	let now = 0;
	vi.spyOn(performance, 'now').mockImplementation(() => now);
	const { container } = await render(AdaptivePlayground, {
		props: { data: { slug: 'corsi-block' }, gameEnd: vi.fn(), sendResults: vi.fn() }
	});
	await page.getByRole('button', { name: 'Готов' }).click();
	await expect.element(page.getByText('Приготовьтесь запоминать')).toBeVisible();
	now = 3000;
	await vi.advanceTimersByTimeAsync(20);
	await expect.element(page.getByText('Запомните порядок подсветки')).toBeVisible();
	now = 5300;
	await vi.advanceTimersByTimeAsync(20);
	await expect.element(page.getByRole('progressbar')).toHaveAttribute('aria-valuetext', '15 с');

	const board = container.querySelector('[aria-label="Поле блоков Корси"]')!;
	const [first, , wrong] = [...board.querySelectorAll('button')];
	const initial = first.style.backgroundColor;
	first.click();
	await expect.element(page.getByText('Нажато 1 из 3')).toBeVisible();
	const once = first.style.backgroundColor;
	expect(once).not.toBe(initial);
	first.click();
	await expect.element(page.getByText('Нажато 2 из 3')).toBeVisible();
	expect(first.style.backgroundColor).not.toBe(once);
	expect(first.textContent?.trim()).toBe('');

	wrong.click();
	await expect.element(page.getByText('Неверный блок')).toBeVisible();
	expect(board.classList.contains('corsi-error')).toBe(true);
	expect(wrong.disabled).toBe(true);
	await expect.element(page.getByText('Задание 1 из 10')).toBeVisible();
	now += 500;
	await vi.advanceTimersByTimeAsync(20);
	await expect.element(page.getByText('Задание 2 из 10')).toBeVisible();
	await expect.element(page.getByText('Запомните порядок подсветки')).toBeVisible();
});

it('frames each letter and keeps the task number during the countdown', async () => {
	vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] });
	let now = 0;
	vi.spyOn(performance, 'now').mockImplementation(() => now);
	await render(AdaptivePlayground, {
		props: { data: { slug: 'letters' }, gameEnd: vi.fn(), sendResults: vi.fn() }
	});
	await page.getByRole('button', { name: 'Готов' }).click();
	const letters = page.getByRole('listitem');
	expect(letters.elements().map((item) => item.textContent?.trim())).toEqual([
		expect.stringMatching(/^[А-Я]$/),
		expect.stringMatching(/^[А-Я]$/)
	]);

	now = 5000;
	await vi.advanceTimersByTimeAsync(20);
	await expect.element(page.getByText('Задание 1 из 10')).toBeVisible();
	await expect.element(page.getByText('3', { exact: true })).toBeVisible();
	expect(letters.elements()).toHaveLength(0);

	now = 8000;
	await vi.advanceTimersByTimeAsync(20);
	await expect.element(page.getByRole('progressbar')).toHaveAttribute('aria-valuetext', '30 с');
	await expect.element(page.getByText('Задание 1 из 10')).toBeVisible();
	await page.getByRole('button', { name: 'Ответить', exact: true }).click();
	expect(page.getByText('Ошибка', { exact: true }).elements()).toHaveLength(0);
	now = 8500;
	await vi.advanceTimersByTimeAsync(20);
	await expect.element(page.getByText('Задание 2 из 10')).toBeVisible();
	expect(letters.elements()).toHaveLength(2);
});

it('keeps the task number and enters whole numbers with the onscreen keypad', async () => {
	vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] });
	let now = 0;
	vi.spyOn(performance, 'now').mockImplementation(() => now);
	await render(AdaptivePlayground, {
		props: { data: { slug: 'numbers' }, gameEnd: vi.fn(), sendResults: vi.fn() }
	});
	await page.getByRole('button', { name: 'Готов' }).click();
	await expect.element(page.getByText('Запомните последовательность чисел')).toBeVisible();
	expect(page.getByRole('listitem').elements()).toHaveLength(3);

	now = 10000;
	await vi.advanceTimersByTimeAsync(20);
	await expect.element(page.getByText('Задание 1 из 10')).toBeVisible();
	await expect.element(page.getByText('3', { exact: true })).toBeVisible();

	now = 13000;
	await vi.advanceTimersByTimeAsync(20);
	const keypad = page.getByRole('group', { name: 'Клавиатура для ввода чисел' });
	for (const [index, digit] of [...'1234'].entries()) {
		await keypad.getByRole('button', { name: digit, exact: true }).click();
		await expect
			.element(page.getByRole('button', { name: 'Позиция 1: ' + '123'.slice(0, index + 1) }))
			.toBeVisible();
	}
	await expect.element(page.getByRole('button', { name: 'Позиция 1: 123' })).toBeVisible();
	await keypad.getByRole('button', { name: 'Удалить последнюю цифру' }).click();
	await expect.element(page.getByRole('button', { name: 'Позиция 1: 12' })).toBeVisible();
	await page.getByRole('button', { name: 'Позиция 2: пусто' }).click();
	await keypad.getByRole('button', { name: '7', exact: true }).click();
	await expect.element(page.getByRole('button', { name: 'Позиция 2: 7' })).toBeVisible();
});
