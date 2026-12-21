/**
 * Route-level unit test for the playground POST handler.
 *
 * Pattern: direct handler import + dependency mocking (same approach used
 * throughout the repo for +page.server tests; no request-fetch infra exists
 * for +server.ts routes, so we invoke the exported POST directly with a
 * minimal mocked RequestEvent).
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import type { RequestHandler } from '@sveltejs/kit';

const makeCookies = (userId?: string) => ({
	get: (name: string) => (name === 'user_id' ? userId : undefined)
});

type ReqEvent = Parameters<RequestHandler>[0];

const makeEvent = (opts: { slug: string; body: unknown; userId?: string }): ReqEvent =>
	({
		params: { slug: opts.slug },
		request: new Request('http://localhost/exercises/rhythm/playground', {
			method: 'POST',
			body: JSON.stringify(opts.body),
			headers: { 'content-type': 'application/json' }
		}),
		cookies: makeCookies(opts.userId)
	}) as ReqEvent;

// ─── Mock setup ────────────────────────────────────────────────────────

vi.mock('$lib/server/db/controllers/result', () => {
	// Тот же класс, что импортирует хендлер из (замоканного) модуля:
	// instanceof в +server и в тесте обязан ссылаться на одно определение
	class SessionOwnershipError extends Error {
		constructor(public readonly sessionId: string) {
			super(`Session ${sessionId} belongs to a different user`);
			this.name = 'SessionOwnershipError';
		}
	}
	return {
		postResult: vi.fn(),
		SessionOwnershipError
	};
});

vi.mock('$env/dynamic/private', () => ({
	env: { MODE: 'DEV' }
}));

vi.mock('$lib/server/db/controllers/cognitive', () => ({
	getDailyTrainingStep: vi.fn(),
	completeDailyTrainingStep: vi.fn()
}));

vi.mock('$lib/server/db/controllers/ranking', () => ({
	recordRankingTraining: vi.fn()
}));

import {
	getDailyTrainingStep,
	completeDailyTrainingStep
} from '$lib/server/db/controllers/cognitive';
import { postResult, SessionOwnershipError } from '$lib/server/db/controllers/result';
import { recordRankingTraining } from '$lib/server/db/controllers/ranking';
import { env } from '$env/dynamic/private';

describe('playground POST route', () => {
	beforeEach(() => {
		vi.clearAllMocks();
	});

	it('advances only the current daily step after saving the result', async () => {
		const day = '2026-11-29';
		const current = {
			id: 'origami',
			section: 'exercises',
			title: 'Оригами',
			skill: 'spacial_perception',
			reason: 'Первый замер',
			completedAt: null
		} as const;
		const nextTestUrl = '/exercises/numbers/about?daily=' + day;
		vi.mocked(getDailyTrainingStep).mockResolvedValue({
			current,
			items: [current],
			nextTestUrl: null
		});
		vi.mocked(postResult).mockResolvedValue('daily-result');
		vi.mocked(completeDailyTrainingStep).mockResolvedValue({ nextTestUrl });
		const { POST } = await import('./+server');
		const makeDailyEvent = (slug: string) =>
			makeEvent({
				slug,
				body: { results: [], sessionId: 'daily-result', dailyDay: day },
				userId: 'user-1'
			});
		expect((await POST(makeDailyEvent('numbers'))).status).toBe(409);
		expect(postResult).not.toHaveBeenCalled();
		const response = await POST(makeDailyEvent('origami'));
		expect(response.status).toBe(201);
		expect(await response.json()).toEqual({ sessionId: 'daily-result', nextTestUrl });
		expect(completeDailyTrainingStep).toHaveBeenCalledWith(
			'user-1',
			day,
			'origami',
			'daily-result'
		);
		expect(recordRankingTraining).toHaveBeenCalledWith(
			'user-1',
			'daily-result',
			'origamiExercise',
			false
		);
	});

	it('awards the daily goal only to the final saved step, including a retry', async () => {
		const day = '2026-12-21';
		const previous = {
			id: 'numbers',
			section: 'exercises',
			title: 'Numbers',
			skill: 'memory',
			reason: 'Первый замер' as const,
			completedAt: '2026-12-21T09:00:00Z',
			completedSessionId: 'earlier'
		};
		const last = { ...previous, id: 'origami', completedSessionId: 'final' };
		vi.mocked(getDailyTrainingStep).mockResolvedValue({
			current: undefined,
			items: [previous, last],
			nextTestUrl: null
		});
		const { POST } = await import('./+server');
		const request = (slug: string, sessionId: string) =>
			makeEvent({ slug, userId: 'user-1', body: { results: [], sessionId, dailyDay: day } });
		expect((await POST(request('numbers', 'earlier'))).status).toBe(201);
		expect((await POST(request('origami', 'final'))).status).toBe(201);
		expect(postResult).not.toHaveBeenCalled();
		expect(recordRankingTraining).toHaveBeenNthCalledWith(
			1,
			'user-1',
			'earlier',
			'numbers',
			false
		);
		expect(recordRankingTraining).toHaveBeenNthCalledWith(
			2,
			'user-1',
			'final',
			'origamiExercise',
			true
		);
	});

	it('POST without sessionId → 201 with generated sessionId in body', async () => {
		vi.mocked(postResult).mockResolvedValue('gen-id-123');

		const { POST } = await import('./+server');
		const res = await POST(
			makeEvent({ slug: 'rhythm', body: { results: [] }, userId: 'user-1' })
		);

		expect(res.status).toBe(201);
		const body = await res.json();
		expect(body).toEqual({ sessionId: 'gen-id-123' });

		expect(postResult).toHaveBeenCalledWith([], 'rhythm', 'user-1');
		expect(recordRankingTraining).toHaveBeenCalledWith('user-1', 'gen-id-123', 'rhythm', false);
	});

	it('POST with sessionId → 201 with the SAME sessionId echoed', async () => {
		vi.mocked(postResult).mockResolvedValue('client-id-456');

		const { POST } = await import('./+server');
		const res = await POST(
			makeEvent({
				slug: 'rhythm',
				body: { results: [], sessionId: 'client-id-456' },
				userId: 'user-1'
			})
		);

		expect(res.status).toBe(201);
		const body = await res.json();
		expect(body).toEqual({ sessionId: 'client-id-456' });

		expect(postResult).toHaveBeenCalledWith([], 'rhythm', 'user-1', 'client-id-456');
	});

	it('POST without user_id cookie → 401', async () => {
		const { POST } = await import('./+server');
		const res = await POST(
			makeEvent({ slug: 'rhythm', body: { results: [] } }) // no userId
		);

		expect(res.status).toBe(401);
		const body = await res.json();
		expect(body).toEqual({ error: 'Unauthorized' });
		expect(postResult).not.toHaveBeenCalled();
	});

	it('POST with unknown slug → 400', async () => {
		const { POST } = await import('./+server');
		const res = await POST(
			makeEvent({ slug: 'bogus', body: { results: [] }, userId: 'user-1' })
		);

		expect(res.status).toBe(400);
		const body = await res.json();
		expect(body).toEqual({ error: 'unknown exercise' });
		expect(postResult).not.toHaveBeenCalled();
	});

	it('POST with origami slug → 201 (slug passes SLUG_TO_EXERCISE_TYPE)', async () => {
		vi.mocked(postResult).mockResolvedValue('origami-session-1');

		const { POST } = await import('./+server');
		const res = await POST(
			makeEvent({ slug: 'origami', body: { results: [] }, userId: 'user-1' })
		);

		expect(res.status).toBe(201);
		const body = await res.json();
		expect(body).toEqual({ sessionId: 'origami-session-1' });

		expect(postResult).toHaveBeenCalledWith([], 'origamiExercise', 'user-1');
	});

	it('POST with MetaResult body → 201, meta preserved through to postResult', async () => {
		vi.mocked(postResult).mockResolvedValue('meta-session-id-789');

		const metaResult = {
			results: [],
			meta: { difficulty: 'easy', overpress: '0' }
		};

		const { POST } = await import('./+server');
		const res = await POST(
			makeEvent({
				slug: 'rhythm',
				body: { results: metaResult },
				userId: 'user-1'
			})
		);

		expect(res.status).toBe(201);
		const body = await res.json();
		expect(body).toEqual({ sessionId: 'meta-session-id-789' });

		expect(postResult).toHaveBeenCalledWith(metaResult, 'rhythm', 'user-1');
	});

	// ─── session ownership conflict (409) ──────────────────────────────

	it('postResult rejects with SessionOwnershipError → 409 with error body', async () => {
		vi.mocked(postResult).mockRejectedValue(new SessionOwnershipError('client-id-409'));

		const { POST } = await import('./+server');
		const res = await POST(
			makeEvent({
				slug: 'rhythm',
				body: { results: [], sessionId: 'client-id-409' },
				userId: 'user-1'
			})
		);

		expect(res.status).toBe(409);
		const body = await res.json();
		expect(body).toEqual({ error: 'session belongs to another user' });
	});

	it('postResult rejects with an unrelated error → the handler rethrows it', async () => {
		vi.mocked(postResult).mockRejectedValue(new Error('db connection lost'));

		const { POST } = await import('./+server');
		await expect(
			POST(
				makeEvent({
					slug: 'rhythm',
					body: { results: [] },
					userId: 'user-1'
				})
			)
		).rejects.toThrow('db connection lost');
	});

	// ─── generate-random (DEV-only автопрохождение) ─────────────────────

	it('generate-random without user_id cookie → 401', async () => {
		const { POST } = await import('./+server');
		const res = await POST(
			makeEvent({ slug: 'raven-matrices', body: { action: 'generate-random' } }) // no userId
		);

		expect(res.status).toBe(401);
		const body = await res.json();
		expect(body).toEqual({ error: 'Unauthorized' });
		expect(postResult).not.toHaveBeenCalled();
	});

	it('generate-random for a non-raven slug → 400', async () => {
		const { POST } = await import('./+server');
		const res = await POST(
			makeEvent({
				slug: 'rhythm',
				body: { action: 'generate-random' },
				userId: 'user-1'
			})
		);

		expect(res.status).toBe(400);
		const body = await res.json();
		expect(body).toEqual({ error: 'generate-random is only available for raven-matrices' });
		expect(postResult).not.toHaveBeenCalled();
	});

	it('generate-random when MODE is not DEV → 403', async () => {
		const { POST } = await import('./+server');
		const originalMode = env.MODE;
		env.MODE = 'PROD';
		try {
			const res = await POST(
				makeEvent({
					slug: 'raven-matrices',
					body: { action: 'generate-random' },
					userId: 'user-1'
				})
			);

			expect(res.status).toBe(403);
			const body = await res.json();
			expect(body).toEqual({ error: 'Forbidden' });
			expect(postResult).not.toHaveBeenCalled();
		} finally {
			env.MODE = originalMode;
		}
	});

	it('generate-random for raven-matrices in DEV → 200 with 10 raven attempt rows', async () => {
		const { POST } = await import('./+server');
		const res = await POST(
			makeEvent({
				slug: 'raven-matrices',
				body: { action: 'generate-random' },
				userId: 'user-1'
			})
		);

		expect(res.status).toBe(200);
		const body = await res.json();
		expect(Array.isArray(body.results)).toBe(true);
		expect(body.results).toHaveLength(10);
		for (const [i, row] of (body.results as unknown[]).entries()) {
			expect(row).toMatchObject({
				taskIndex: i,
				difficultyLevel: expect.any(Number),
				selectedIndex: expect.any(Number),
				correctIndex: expect.any(Number),
				isCorrect: expect.any(Boolean),
				responseTimeMs: expect.any(Number)
			});
		}
		expect(postResult).not.toHaveBeenCalled();
	});
});
