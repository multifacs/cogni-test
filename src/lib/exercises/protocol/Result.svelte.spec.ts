import { render } from 'vitest-browser-svelte';
import { expect, it } from 'vitest';
import { ProtocolEngine } from './engine';
import Result from './Result.svelte';

it('shows one row per AntiMunsterberg field and the final count', async () => {
	const engine = new ProtocolEngine('anti_munsterberg', 'result-history');
	engine.start(0);
	for (const deadline of [60000, 123000, 186000]) {
		engine.tick(deadline);
		engine.tick(deadline + (deadline === 186000 ? 5000 : 3000));
	}
	const { container } = await render(Result, {
		props: { exerciseType: 'anti_munsterberg', results: engine.payload().results }
	});
	const body = [...container.querySelectorAll<HTMLTableRowElement>('tbody tr')];
	expect(body).toHaveLength(3);
	expect(body[0].cells[2].textContent?.trim()).toBe('Не найдено');
	expect(body[2].cells[2].textContent).toMatch(/0 из [3-6]/);
	expect(body[2].cells[3].textContent).toBe('60 с');
	expect(container.querySelector('canvas')).toBeNull();
});
