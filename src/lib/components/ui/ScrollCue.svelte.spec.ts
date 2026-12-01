import { render } from 'vitest-browser-svelte';
import { page } from 'vitest/browser';
import { expect, it, vi } from 'vitest';
import ScrollCue from './ScrollCue.svelte';

vi.mock('$app/navigation', () => ({ afterNavigate: vi.fn() }));

it('shows the cue only when the overflowing section can scroll', async () => {
	const section = document.createElement('section');
	const content = document.createElement('div');
	section.style.height = '40px';
	content.style.height = '120px';
	section.append(content);
	document.body.append(section);

	try {
		await render(ScrollCue, { props: { side: 'down' } });
		const cue = page.getByRole('button', { name: 'Прокрутить вниз' });
		expect(section.scrollHeight).toBeGreaterThan(section.clientHeight);
		await expect.element(cue).toHaveAttribute('tabindex', '-1');

		section.style.overflowY = 'auto';
		window.dispatchEvent(new Event('resize'));
		await expect.element(cue).toHaveAttribute('tabindex', '0');
	} finally {
		section.remove();
	}
});
