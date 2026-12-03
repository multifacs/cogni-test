import { env } from '$env/dynamic/private';
import { describe, expect, it, vi, beforeEach } from 'vitest';
import {
	getActiveGtoSessionsForUser,
	getCompletedGtoSessionsForUser,
	getWordSetOptions,
	getWordSetWords,
	setGtoIdAndAutoAdd,
	shortenGtoWordTimers
} from '$lib/server/db/controllers/gto';
import type { Actions, PageServerLoad } from './$types';

const makeCookies = (userId?: string) => ({
	get: (name: string) => (name === 'user_id' ? userId : undefined)
});

type ActionValue = Actions[keyof Actions];
type ActionEvent = Parameters<ActionValue>[0];

const makeActionEvent = (formData: Record<string, string>, userId = 'user-1'): ActionEvent =>
	({
		cookies: makeCookies(userId),
		request: new Request('http://localhost', {
			method: 'POST',
			body: new URLSearchParams(formData)
		})
	}) as ActionEvent;

// ─── Mock setup ────────────────────────────────────────────────────────

vi.mock('$lib/server/db/controllers/gto', () => ({
	setGtoIdAndAutoAdd: vi.fn(),
	shortenGtoWordTimers: vi.fn(),
	getActiveGtoSessionsForUser: vi.fn(),
	getCompletedGtoSessionsForUser: vi.fn(),
	getWordSetOptions: vi.fn(),
	getWordSetWords: vi.fn()
}));

vi.mock('@sveltejs/kit', async () => {
	const actual = await vi.importActual('@sveltejs/kit');
	return {
		...actual,
		redirect: vi.fn((status: number, location: string) => {
			throw { status, location };
		})
	};
});

// ─── Tests ─────────────────────────────────────────────────────────────

it('shows the selected set while memorizing and loads history alongside current sessions', async () => {
	const { load } = await import('./+page.server');
	const event = {
		cookies: makeCookies('user-1'),
		url: new URL('http://localhost/gto')
	} as Parameters<PageServerLoad>[0];
	vi.mocked(getWordSetOptions).mockResolvedValue([{ id: 'set-1', number: 1 }]);
	vi.mocked(getWordSetWords).mockResolvedValue(['слово']);
	vi.mocked(getActiveGtoSessionsForUser).mockResolvedValueOnce([
		{
			gtoSessionId: 'current',
			gtoId: 'GTO-123',
			name: 'Сессия',
			status: 'active',
			hasCompletedTests: false,
			hasSubmittedWords: false,
			currentTestIndex: 0,
			wordSetId: 'set-1',
			wordSetSelectedAt: null,
			isMemorizingWords: true
		}
	]);

	const completedSessions = [
		{
			gtoSessionId: 'previous',
			gtoId: 'GTO-123',
			name: 'Прошлая сессия',
			status: 'completed',
			createdAt: '2026-09-01 10:00:00',
			hasCompletedTests: true,
			hasSubmittedWords: true,
			currentTestIndex: 7,
			wordScore: 4
		}
	];
	vi.mocked(getCompletedGtoSessionsForUser).mockResolvedValue(completedSessions);

	await expect(load(event)).resolves.toMatchObject({
		memorization: { sessionId: 'current', words: ['слово'] },
		completedSessions
	});
	expect(getCompletedGtoSessionsForUser).toHaveBeenCalledWith('user-1');
	// display-слова выбираются по локали запроса (ru в дефолтном окружении теста)
	expect(getWordSetWords).toHaveBeenCalledWith('set-1', 'ru');

	vi.mocked(getActiveGtoSessionsForUser).mockResolvedValueOnce([]);
	vi.mocked(getCompletedGtoSessionsForUser).mockResolvedValue([]);
	await expect(load(event)).resolves.toMatchObject({ memorization: null });
	expect(getCompletedGtoSessionsForUser).toHaveBeenCalledWith('user-1');
	expect(getWordSetWords).toHaveBeenCalledTimes(1);
});

describe('(app) gto +page.server saveGtoId action', () => {
	beforeEach(() => {
		vi.clearAllMocks();
	});

	it('saves gtoId successfully without redirecting', async () => {
		vi.mocked(setGtoIdAndAutoAdd).mockResolvedValue(undefined);

		const { actions } = await import('./+page.server');
		await expect(
			(actions as Actions).saveGtoId(makeActionEvent({ gtoId: 'ABC123' }))
		).resolves.toEqual({ gtoIdSaved: true });

		expect(setGtoIdAndAutoAdd).toHaveBeenCalledWith('user-1', 'ABC123');
	});

	it('saves the trimmed email together with the ID', async () => {
		const { actions } = await import('./+page.server');
		await expect(
			(actions as Actions).saveGtoId(
				makeActionEvent({ gtoId: 'ABC123', email: ' person@example.org ' })
			)
		).resolves.toEqual({ gtoIdSaved: true });
		expect(setGtoIdAndAutoAdd).toHaveBeenCalledWith('user-1', 'ABC123', 'person@example.org');
	});

	it('rejects invalid email before saving', async () => {
		const { actions } = await import('./+page.server');
		await expect(
			(actions as Actions).saveGtoId(makeActionEvent({ gtoId: 'ABC123', email: 'bad' }))
		).resolves.toMatchObject({ status: 400 });
		expect(setGtoIdAndAutoAdd).not.toHaveBeenCalled();
	});

	it('returns fail(400) when gtoId is empty and does NOT call setGtoIdAndAutoAdd', async () => {
		const { actions } = await import('./+page.server');
		const result = await (actions as Actions).saveGtoId(makeActionEvent({ gtoId: '' }));

		expect(setGtoIdAndAutoAdd).not.toHaveBeenCalled();
		expect(result).toEqual(
			expect.objectContaining({
				status: 400,
				data: expect.objectContaining({ error: 'Введите ваш ГТО-М ID' })
			})
		);
	});

	it('returns fail(400) when gtoId is whitespace only and does NOT call setGtoIdAndAutoAdd', async () => {
		const { actions } = await import('./+page.server');
		const result = await (actions as Actions).saveGtoId(makeActionEvent({ gtoId: '   ' }));

		expect(setGtoIdAndAutoAdd).not.toHaveBeenCalled();
		expect(result).toEqual(
			expect.objectContaining({
				status: 400,
				data: expect.objectContaining({ error: 'Введите ваш ГТО-М ID' })
			})
		);
	});
});

it('shortens timers only for an authenticated user in DEV mode', async () => {
	const old = env.MODE;
	const { actions } = await import('./+page.server');
	try {
		env.MODE = 'PROD';
		await expect((actions as Actions).shortenTimers(makeActionEvent({}))).resolves.toMatchObject({ status: 403 });
		expect(shortenGtoWordTimers).not.toHaveBeenCalled();
		env.MODE = 'DEV';
		await expect((actions as Actions).shortenTimers(makeActionEvent({}))).resolves.toEqual({ shortened: true });
		expect(shortenGtoWordTimers).toHaveBeenCalledWith('user-1');
	} finally {
		env.MODE = old;
	}
});
