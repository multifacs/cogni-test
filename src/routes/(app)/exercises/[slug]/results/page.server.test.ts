/**
 * Route-level unit test for the results +page.server load function.
 *
 * Pattern: direct load import + dependency mocking (same approach as
 * playground/server.test.ts): we invoke the exported load directly
 * with a minimal mocked PageServerLoad event.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import type { PageServerLoad } from './$types';

vi.mock('$lib/server/db/controllers/result', () => ({
	getResults: vi.fn()
}));

vi.mock('$lib/server/db/controllers/cognitive', () => ({
	getDailyTrainingSessionIds: vi.fn()
}));

import { getDailyTrainingSessionIds } from '$lib/server/db/controllers/cognitive';
import { getResults } from '$lib/server/db/controllers/result';

const makeEvent = (slug: string, userId?: string): Parameters<PageServerLoad>[0] =>
	({
		params: { slug },
		cookies: {
			get: (name: string) => (name === 'user_id' ? userId : undefined)
		}
	}) as Parameters<PageServerLoad>[0];

describe('results +page.server load', () => {
	beforeEach(() => {
		vi.clearAllMocks();
		vi.mocked(getDailyTrainingSessionIds).mockResolvedValue(new Set());
	});

	it('origami slug maps to origamiExercise and fetches its results', async () => {
		vi.mocked(getResults).mockResolvedValue([]);

		const { load } = await import('./+page.server');
		await load(makeEvent('origami', 'user-1'));

		expect(getResults).toHaveBeenCalledWith('origamiExercise', 'user-1');
	});

	it('marks only history results that belong to the daily sequence', async () => {
		const row = { createdAt: '2026-11-29', attempts: [] };
		vi.mocked(getResults).mockResolvedValue([
			{ ...row, sessionId: 'daily' },
			{ ...row, sessionId: 'standalone' }
		]);
		vi.mocked(getDailyTrainingSessionIds).mockResolvedValue(new Set(['daily', 'another-task']));
		const { load } = await import('./+page.server');
		const data = await load(makeEvent('origami', 'user-1'));
		expect(data?.dailyResultIds).toEqual(['daily']);
	});
});
