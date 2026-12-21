import { beforeEach, describe, expect, it, vi } from 'vitest';
import { db } from '$lib/server/db';
import { rankingMembership, rankingTraining, session, user } from '../schema';
import { getRanking, joinRanking, recordRankingTraining } from './ranking';
import { getResults } from './result';
import { eq } from 'drizzle-orm';

vi.mock('$lib/server/db', async () => {
	const { createClient } = await import('@libsql/client');
	const { drizzle } = await import('drizzle-orm/libsql');
	const { readFileSync } = await import('node:fs');
	const schema = await import('../schema');
	const client = createClient({ url: ':memory:' });
	await client.executeMultiple(`
		CREATE TABLE user (id TEXT PRIMARY KEY, first_name TEXT, last_name TEXT,
			birthday INTEGER, sex TEXT, created_at TEXT DEFAULT CURRENT_TIMESTAMP, last_active_at TEXT);
		CREATE TABLE session (id TEXT PRIMARY KEY, test_type TEXT, meta TEXT,
			user_id TEXT, gto_session_id TEXT, created_at TEXT DEFAULT CURRENT_TIMESTAMP);
	`);
	await client.executeMultiple(
		readFileSync(new URL('../migrations/20261221_ranking.sql', import.meta.url), 'utf8')
	);
	return { db: drizzle(client, { schema }) };
});

vi.mock('./result', () => ({ getResults: vi.fn() }));

const monday = new Date('2026-12-21T10:00:00Z');

async function createUser(id: string) {
	await db.insert(user).values({
		id,
		firstname: 'Test',
		lastname: 'TT',
		birthday: new Date('2000-01-01'),
		sex: 'male'
	});
}

describe('ranking persistence', () => {
	beforeEach(async () => {
		await db.delete(rankingTraining);
		await db.delete(rankingMembership);
		await db.delete(session);
		await db.delete(user);
	});
	it('records a completed exercise once, preserves the daily bonus and excludes GTO', async () => {
		await createUser('ranking-one');
		await db.insert(session).values([
			{
				id: 'complete',
				userId: 'ranking-one',
				testType: 'math',
				meta: JSON.stringify({
					catalog_version: '1',
					completed: 'true',
					eligible_for_profile: 'true',
					score: '60'
				})
			},
			{
				id: 'incomplete',
				userId: 'ranking-one',
				testType: 'math',
				meta: JSON.stringify({ catalog_version: '1', completed: 'false' })
			},
			{
				id: 'diagnostic',
				userId: 'ranking-one',
				testType: 'math',
				meta: JSON.stringify({ catalog_version: '1', completed: 'true', battery: 'age' })
			},
			{
				id: 'gto-test',
				userId: 'ranking-one',
				testType: 'math',
				gtoSessionId: 'gto-session',
				meta: JSON.stringify({ catalog_version: '1', completed: 'true' })
			}
		]);
		await recordRankingTraining('ranking-one', 'complete', 'math', false, monday);
		await recordRankingTraining('ranking-one', 'complete', 'math', true, monday);
		await recordRankingTraining('ranking-one', 'complete', 'math', false, monday);
		await recordRankingTraining('ranking-one', 'incomplete', 'math', false, monday);
		await recordRankingTraining('ranking-one', 'diagnostic', 'math', false, monday);
		await recordRankingTraining('ranking-one', 'gto-test', 'math', false, monday);
		const rows = await db
			.select()
			.from(rankingTraining)
			.where(eq(rankingTraining.userId, 'ranking-one'));
		expect(rows).toHaveLength(1);
		expect(rows[0].dailyGoalCompleted).toBe(true);
		const ranking = await getRanking('ranking-one', monday);
		expect(ranking.weeklyXp).toBe(60);
		expect(ranking.totalXp).toBe(60);
		expect(ranking.standings).toHaveLength(20);
		expect(ranking.standings.filter((row) => row.virtual)).toHaveLength(19);
		expect(ranking.standings.find((row) => row.you)?.points).toBe(60);
		expect(await db.select().from(user)).toHaveLength(1);
	});

	it('fills a cohort without exceeding 20 real participants', async () => {
		for (let i = 0; i < 21; i++) {
			const id = 'member-' + i;
			await createUser(id);
			await joinRanking(id, monday);
		}
		const memberships = await db
			.select()
			.from(rankingMembership)
			.where(eq(rankingMembership.week, '2026-12-21'));
		expect(memberships.filter((row) => row.groupNumber === 0)).toHaveLength(20);
		expect(memberships.filter((row) => row.groupNumber === 1)).toHaveLength(1);
		const view = await getRanking('member-20', monday);
		expect(view.standings).toHaveLength(20);
		expect(view.standings.filter((row) => row.virtual)).toHaveLength(19);
	});

	it('uses persisted legacy attempts and skips empty exercise results', async () => {
		await createUser('legacy');
		await db.insert(session).values([
			{ id: 'legacy-one', userId: 'legacy', testType: 'numbers' },
			{ id: 'legacy-empty', userId: 'legacy', testType: 'numbers' }
		]);
		vi.mocked(getResults)
			.mockResolvedValueOnce([
				{
					sessionId: 'legacy-one',
					createdAt: monday.toISOString(),
					attempts: [{ isCorrect: true }, { isCorrect: false }]
				}
			])
			.mockResolvedValueOnce([
				{ sessionId: 'legacy-empty', createdAt: monday.toISOString(), attempts: [] }
			]);
		await recordRankingTraining('legacy', 'legacy-one', 'numbers', false, monday);
		await recordRankingTraining('legacy', 'legacy-empty', 'numbers', false, monday);
		const rows = await db.select().from(rankingTraining);
		expect(rows).toHaveLength(1);
		expect(rows[0].score).toBe(50);
		expect(getResults).toHaveBeenCalledWith('numbers', 'legacy', undefined, 'legacy-one');
	});

	it('settles an expired league and resets weekly XP while preserving lifetime XP', async () => {
		await createUser('winner');
		await joinRanking('winner', monday);
		for (let i = 0; i < 40; i++) {
			const id = 'run-' + i;
			await db.insert(session).values({ id, userId: 'winner', testType: 'math' });
			await db.insert(rankingTraining).values({
				sessionId: id,
				userId: 'winner',
				exerciseType: 'math',
				completedAt: monday.toISOString()
			});
		}
		const next = await getRanking('winner', new Date('2026-12-28T00:00:00Z'));
		expect(next.previous?.position).toBe(1);
		expect(next.league).toBe(1);
		expect(next.weeklyXp).toBe(0);
		expect(next.totalXp).toBe(420);
	});
});
