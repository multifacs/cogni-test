import { render, cleanup } from 'vitest-browser-svelte';
import { afterEach, expect, it } from 'vitest';
import ExerciseCard from './ExerciseCard.svelte';

afterEach(cleanup);
it('opens the reaction speed explanation without following the exercise link', async () => {
	const { container } = await render(ExerciseCard, {
		props: {
			name: 'flanker',
			title: 'Стрелки',
			path: '/exercises/flanker/about',
			img: '/tests/stroop.svg',
			label: ''
		}
	});
	const button = container.querySelector('button')!;
	expect(button.closest('a')).toBeNull();
	button.click();
	expect(container.querySelector('[popover]')?.matches(':popover-open')).toBe(true);
});
