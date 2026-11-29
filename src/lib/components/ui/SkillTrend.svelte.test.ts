import { render, cleanup } from 'vitest-browser-svelte';
import { afterEach, it, expect } from 'vitest';
import SkillTrend from './SkillTrend.svelte';
afterEach(cleanup);
it('opens the contributing tests of a dated point and omits older points', async () => {
	const test = {
		id: 'math',
		title: 'Быстрый счёт',
		score: 81,
		date: '2026-11-25',
		sessionId: 'one'
	};
	const { container } = await render(SkillTrend, {
		props: {
			period: 14,
			end: '2026-11-29',
			points: [
				{ day: '2026-11-01', score: 10, tests: [] },
				{ day: '2026-11-25', score: 81, tests: [test] },
				{ day: '2026-11-28', score: 82, tests: [] }
			]
		}
	});
	const buttons = container.querySelectorAll('button');
	expect(buttons.length).toBe(2);
	buttons[0].click();
	await expect.poll(() => container.textContent).toContain('Быстрый счёт');
	expect(container.querySelector('line')).not.toBeNull();
});
