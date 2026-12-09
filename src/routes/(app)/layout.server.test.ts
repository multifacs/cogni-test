import { describe, expect, it, vi, beforeEach } from 'vitest';
import { getUserById } from '$lib/server/db';
import { getProfileSurvey } from '$lib/server/db/controllers/survey';
import { getTestSessionCounts } from '$lib/server/db/controllers/test';
import { getActiveGtoSessionsForUser } from '$lib/server/db/controllers/gto';
import { ageTests } from '$lib/tests';
import { env } from '$env/dynamic/private';
import type { LayoutServerData, LayoutServerLoad } from './$types';

const makeCookies = (opts: { userId?: string; loggedInAdmin?: string } = {}) => ({
	get: (name: string) => {
		if (name === 'user_id') return opts.userId;
		if (name === 'logged_in_admin') return opts.loggedInAdmin;
		return undefined;
	}
});

type LoadEvent = Parameters<LayoutServerLoad>[0];

const makeEvent = (
	pathname: string,
	opts: { userId?: string; loggedInAdmin?: string } = {}
): LoadEvent =>
	({
		cookies: makeCookies(opts),
		url: new URL(pathname, 'https://local.invalid')
	}) as LoadEvent;

type RedirectLike = { status: number; location: string };

function asRedirect(e: unknown): RedirectLike {
	return e as RedirectLike;
}

// ─── Mock setup ────────────────────────────────────────────────────────

vi.mock('$lib/server/db', () => ({
	getUserById: vi.fn()
}));

vi.mock('$lib/server/db/controllers/survey', () => ({
	getProfileSurvey: vi.fn()
}));

vi.mock('$lib/server/db/controllers/test', () => ({
	getTestSessionCounts: vi.fn()
}));

vi.mock('$lib/server/db/controllers/gto', () => ({
	getActiveGtoSessionsForUser: vi.fn()
}));

vi.mock('$env/dynamic/private', () => ({
	env: { MODE: 'PROD' }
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

describe('(app) layout server load', () => {
	beforeEach(() => {
		vi.clearAllMocks();
		vi.mocked(getUserById).mockResolvedValue({
			id: 'user-1',
			firstname: 'Test',
			lastname: 'User',
			birthday: new Date(1990, 0, 1),
			sex: 'male'
		});
		vi.mocked(getProfileSurvey).mockResolvedValue(null);
		vi.mocked(getActiveGtoSessionsForUser).mockResolvedValue([]);
	});

	it.each(['/gto', '/en/gto'])('allows undiagnosed users to access %s', async (path) => {
		const { load } = await import('./+layout.server');

		// no test sessions = unfinished tests
		vi.mocked(getTestSessionCounts).mockResolvedValue({});

		const result = (await load(makeEvent(path, { userId: 'user-1' }))) as LayoutServerData;
		expect(result).toBeDefined();
		expect(result.undiagnosed).toBe(true);
		expect(result.allowedPaths).toContain('/gto');
	});

	it.each(['/en/tests/stroop2/about?from=ai', '/en/questionary?from=ai'])(
		'redirects the English AI flow from %s to the AI hub',
		async (path) => {
			const { load } = await import('./+layout.server');
			await expect(load(makeEvent(path, { userId: 'user-1' }))).rejects.toEqual({
				status: 307,
				location: '/en/ai'
			});
		}
	);

	it.each(['/exercises', '/en/exercises', '/exercises/math/about', '/materials', '/metrics'])(
		'blocks %s until the last required 2.0 test is completed',
		async (path) => {
			const { load } = await import('./+layout.server');
			const counts = Object.fromEntries(ageTests.map(({ name }) => [name, 1]));
			vi.mocked(getTestSessionCounts).mockResolvedValue({ ...counts, ravenMatrices: 0 });
			await expect(load(makeEvent(path, { userId: 'user-1' }))).rejects.toMatchObject({
				status: 307,
				location: '/'
			});
			vi.mocked(getTestSessionCounts).mockResolvedValue(counts);
			await expect(load(makeEvent(path, { userId: 'user-1' }))).resolves.toMatchObject({
				undiagnosed: false
			});
		}
	);

	it('allows the diagnostic flow and the participant’s GTO step while the trainer is locked', async () => {
		const { load } = await import('./+layout.server');
		vi.mocked(getTestSessionCounts).mockResolvedValue({});
		vi.mocked(getActiveGtoSessionsForUser).mockResolvedValue([{
			gtoSessionId: 'gto-1', currentTestIndex: 1, status: 'active', hasCompletedTests: false,
			name: 'GTO', gtoId: null, hasSubmittedWords: false, wordSetId: null,
			wordSetSelectedAt: null, isMemorizingWords: false
		}]);
		const visit = (path: string) => load(makeEvent(path, { userId: 'user-1' }));
		await expect(visit('/tests/math2/playground')).resolves.toMatchObject({ undiagnosed: true });
		const step = await visit('/en/exercises/math/about?gtoSessionId=gto-1') as LayoutServerData;
		expect(step.allowedPaths).not.toContain('/exercises');
		await expect(visit('/exercises/math/playground?gtoSessionId=gto-1')).resolves.toMatchObject({
			undiagnosed: true
		});
		for (const path of [
			'/exercises/math/about?gtoSessionId=other',
			'/exercises/math/results?gtoSessionId=gto-1',
			'/exercises/munsterberg/playground?gtoSessionId=gto-1'
		]) {
			await expect(visit(path)).rejects.toMatchObject({ status: 307, location: '/' });
		}
	});

	it('does NOT redirect undiagnosed user to / when accessing /questionary', async () => {
		const { load } = await import('./+layout.server');

		// no test sessions = unfinished tests
		vi.mocked(getTestSessionCounts).mockResolvedValue({});

		const result = (await load(
			makeEvent('/questionary', { userId: 'user-1' })
		)) as LayoutServerData;
		expect(result).toBeDefined();
		expect(result.undiagnosed).toBe(true);
		expect(result.allowedPaths).toContain('/questionary');
	});

	it('redirects undiagnosed user to / when accessing a non-allowed path like /metrics', async () => {
		const { load } = await import('./+layout.server');

		vi.mocked(getTestSessionCounts).mockResolvedValue({});

		try {
			await load(makeEvent('/metrics', { userId: 'user-1' }));
			expect.fail('Expected redirect');
		} catch (e) {
			const redirect = asRedirect(e);
			expect(redirect.status).toBe(307);
			expect(redirect.location).toBe('/');
		}
	});

	it('does NOT redirect when logged_in_admin cookie is present even with unfinished tests', async () => {
		const { load } = await import('./+layout.server');

		vi.mocked(getTestSessionCounts).mockResolvedValue({});

		const result = (await load(
			makeEvent('/metrics', { userId: 'user-1', loggedInAdmin: 'true' })
		)) as LayoutServerData;
		expect(result).toBeDefined();
		expect(result.undiagnosed).toBe(false);
	});

	it('does NOT redirect diagnosed user even on a non-allowed path', async () => {
		const { load } = await import('./+layout.server');

		// All 7 visible tests have sessions
		vi.mocked(getTestSessionCounts).mockResolvedValue({
			stroop: 1,
			math: 1,
			munsterberg: 1,
			campimetry: 1,
			memory: 1,
			swallow: 1,
			ravenMatrices: 1,
			numericStroop: 1
		});

		const result = (await load(
			makeEvent('/metrics', { userId: 'user-1' })
		)) as LayoutServerData;
		expect(result).toBeDefined();
		expect(result.undiagnosed).toBe(false);
	});

	it('does NOT redirect undiagnosed user to / when accessing /ai and allowedPaths contains /ai', async () => {
		const { load } = await import('./+layout.server');

		// no test sessions = unfinished tests
		vi.mocked(getTestSessionCounts).mockResolvedValue({});

		const result = (await load(makeEvent('/ai', { userId: 'user-1' }))) as LayoutServerData;
		expect(result).toBeDefined();
		expect(result.undiagnosed).toBe(true);
		expect(result.allowedPaths).toContain('/ai');
	});

	it('does NOT redirect undiagnosed user when accessing /ai/classification', async () => {
		const { load } = await import('./+layout.server');

		vi.mocked(getTestSessionCounts).mockResolvedValue({});

		const result = (await load(
			makeEvent('/ai/classification', { userId: 'user-1' })
		)) as LayoutServerData;
		expect(result).toBeDefined();
		expect(result.undiagnosed).toBe(true);
	});

	it('redirects undiagnosed user to / when accessing /aiX (exact /ai match required)', async () => {
		const { load } = await import('./+layout.server');

		vi.mocked(getTestSessionCounts).mockResolvedValue({});

		try {
			await load(makeEvent('/aiX', { userId: 'user-1' }));
			expect.fail('Expected redirect');
		} catch (e) {
			const redirect = asRedirect(e);
			expect(redirect.status).toBe(307);
			expect(redirect.location).toBe('/');
		}
	});

	it('user with only classification sessions stays undiagnosed (classification NOT a diagnostic test)', async () => {
		const { load } = await import('./+layout.server');

		// classification-сессии не входят в 6 диагностических тестов
		vi.mocked(getTestSessionCounts).mockResolvedValue({ classification: 5 });

		const result = (await load(makeEvent('/ai', { userId: 'user-1' }))) as LayoutServerData;
		expect(result).toBeDefined();
		expect(result.undiagnosed).toBe(true);
	});

	describe('isDevMode', () => {
		const allSessionsDone = () =>
			vi.mocked(getTestSessionCounts).mockResolvedValue({
				stroop: 1,
				math: 1,
				munsterberg: 1,
				campimetry: 1,
				memory: 1,
				swallow: 1,
				ravenMatrices: 1,
				numericStroop: 1
			});

		it('is true when MODE is DEV', async () => {
			const { load } = await import('./+layout.server');
			allSessionsDone();

			const prev = env.MODE;
			env.MODE = 'DEV';
			try {
				const result = (await load(
					makeEvent('/metrics', { userId: 'user-1' })
				)) as LayoutServerData;
				expect(result.isDevMode).toBe(true);
			} finally {
				env.MODE = prev;
			}
		});

		it('is false when MODE is PROD', async () => {
			const { load } = await import('./+layout.server');
			allSessionsDone();

			const prev = env.MODE;
			env.MODE = 'PROD';
			try {
				const result = (await load(
					makeEvent('/metrics', { userId: 'user-1' })
				)) as LayoutServerData;
				expect(result.isDevMode).toBe(false);
			} finally {
				env.MODE = prev;
			}
		});

		it('is false when MODE is undefined (stale/absent env)', async () => {
			const { load } = await import('./+layout.server');
			allSessionsDone();

			const prev = env.MODE;
			(env as { MODE?: string }).MODE = undefined;
			try {
				const result = (await load(
					makeEvent('/metrics', { userId: 'user-1' })
				)) as LayoutServerData;
				expect(result.isDevMode).toBe(false);
			} finally {
				env.MODE = prev;
			}
		});
	});
});
