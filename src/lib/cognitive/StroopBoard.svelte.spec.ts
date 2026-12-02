import '../../app.css';
import { render, cleanup } from 'vitest-browser-svelte';
import { afterEach, expect, it, vi } from 'vitest';
import StroopBoard from './StroopBoard.svelte';

afterEach(cleanup);

it('keeps the word and six color choices in a compact two-column grid', async () => {
	const { container } = await render(StroopBoard, {
		props: {
			word: 'СЛОВО',
			color: 'red',
			instruction: 'Выберите цвет',
			stimulusNumber: 1,
			duration: 10000,
			progress: 0,
			remainingSeconds: 10,
			onanswer: vi.fn()
		}
	});
	const grid = container.querySelector<HTMLElement>('[data-stroop-colors]')!;
	const buttons = [...grid.querySelectorAll('button')];
	expect(buttons).toHaveLength(6);
	const word = grid.querySelector('h1')!.parentElement!.getBoundingClientRect();
	const first = buttons[0].getBoundingClientRect();
	const second = buttons[1].getBoundingClientRect();
	const third = buttons[2].getBoundingClientRect();
	expect(word.width).toBeCloseTo(first.width + second.width + 12, 0);
	expect(second.left - first.right).toBeCloseTo(12, 0);
	expect(third.top - first.bottom).toBeCloseTo(12, 0);
	expect(word.bottom).toBeLessThan(first.top);
});
