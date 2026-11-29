import { describe, expect, it, vi, beforeEach } from 'vitest';
import { getTestSessionCounts } from '$lib/server/db/controllers/test';
import { getFeaturesFromDB } from '$lib/server/age/getFeaturesFromDB';
import { runAgeModel } from '$lib/server/age/runAgeModel';
import { getCognitiveProfile } from '$lib/server/db/controllers/cognitive';
import { getMetricScores } from '$lib/shared/metrics';
import type { SkillMetric } from '$lib/types';
import { SKILL_METRICS } from '$lib/shared/metricShares';
import type { PageServerData, PageServerLoad } from './$types';

// ─── Хелперы ──────────────────────────────────────────────────────────

const makeCookies = (opts: { userId?: string } = {}) => ({
	get: (name: string) => {
		if (name === 'user_id') return opts.userId;
		return undefined;
	}
});

type LoadEvent = Parameters<PageServerLoad>[0];

const makeEvent = (opts: { userId?: string } = {}): LoadEvent =>
	({ cookies: makeCookies(opts) }) as LoadEvent;

function adminScores(values: number[]): Record<SkillMetric, number> {
	return Object.fromEntries(SKILL_METRICS.map((m, i) => [m, values[i] ?? 0])) as Record<
		SkillMetric,
		number
	>;
}

vi.mock('$lib/server/db/controllers/cognitive', () => ({
	getCognitiveProfile: vi.fn()
}));
vi.mock('$lib/server/db/controllers/test', () => ({
	getTestSessionCounts: vi.fn()
}));

vi.mock('$lib/server/age/getFeaturesFromDB', () => ({
	getFeaturesFromDB: vi.fn()
}));

vi.mock('$lib/server/age/runAgeModel', () => ({
	runAgeModel: vi.fn()
}));

// getRecommendations остаётся реальной: ассерт «рекомендации по админским
// скорам» проверяет настоящую логику отбора, а не мок.
vi.mock('$lib/shared/metrics', async (importOriginal) => {
	const actual = await importOriginal<typeof import('$lib/shared/metrics')>();
	return {
		...actual,
		getMetricScores: vi.fn()
	};
});

// ─── Тесты ────────────────────────────────────────────────────────────

describe('/home page server load', () => {
	beforeEach(() => {
		vi.clearAllMocks();
		vi.mocked(getTestSessionCounts).mockResolvedValue({});
		vi.mocked(getFeaturesFromDB).mockResolvedValue(
			null as unknown as Record<string, number | null>
		);
		vi.mocked(runAgeModel).mockResolvedValue(null);
		vi.mocked(getCognitiveProfile).mockResolvedValue({
			cycles: [],
			points: {},
			series: [],
			days: [],
			skills: [],
			candidates: [],
			sessions: [],
			aggregationVersion: 'latest-daily-per-task-equal-weight-2'
		});
	});

	it('loads the same cognitive skills as the profile, preserving missing and zero scores', async () => {
		const skills = [
			{ skill: 'memory', score: 0, updatedAt: '2026-11-28 10:00:00' },
			{ skill: 'attention', score: null, updatedAt: null }
		];
		vi.mocked(getCognitiveProfile).mockResolvedValue({
			cycles: [],
			points: {},
			series: [],
			days: [],
			skills,
			candidates: [],
			sessions: [],
			aggregationVersion: 'latest-daily-per-task-equal-weight-2'
		});
		vi.mocked(getMetricScores).mockResolvedValue(adminScores([]));

		const { load } = await import('./+page.server');
		const result = (await load(makeEvent({ userId: 'user-1' }))) as PageServerData;

		expect(getCognitiveProfile).toHaveBeenCalledWith('user-1');
		expect(result.cognitiveSkills).toEqual(skills);
	});
	it('builds recommendations from admin scores, not user scores', async () => {
		// Админски самая слабая — reaction_speed (→ тест math);
		// пользовательски самая слабая — attention (→ тест munsterberg).
		vi.mocked(getMetricScores).mockResolvedValue(
			adminScores([50, 50, 50, 50, 10, 50, 50, 50, 50, 50, 50]) // reaction_speed = 10
		);
		const { load } = await import('./+page.server');
		const result = (await load(makeEvent({ userId: 'user-1' }))) as PageServerData;

		expect(result.recommendations.length).toBeGreaterThan(0);
		expect(result.recommendations[0].name).toBe('math');
	});
});
