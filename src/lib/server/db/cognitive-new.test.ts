import { describe, it, expect, vi } from 'vitest';
import { eq } from 'drizzle-orm';
import { user, cognitiveTrialNew, mathAttempt } from './schema';
import { StreamEngine } from '$lib/cognitive/stream';
import { nativePayload, rhythmPenalty, evaluateNative } from '$lib/cognitive/native';
vi.mock('$lib/server/db', async () => {
	const { drizzle } = await import('drizzle-orm/libsql');
	const { createClient } = await import('@libsql/client');
	const { migrate } = await import('drizzle-orm/libsql/migrator');
	const schema = await import('./schema');
	const db = drizzle(createClient({ url: ':memory:' }), { schema });
	await migrate(db, { migrationsFolder: 'drizzle' });
	return { db };
});
import { db } from '$lib/server/db';
import { postResult, getResults, SessionOwnershipError } from './controllers/result';
import { getDailyTraining, getCognitiveProfile } from './controllers/cognitive';
async function newUser() {
	const [row] = await db
		.insert(user)
		.values({
			firstname: 'CATALOG',
			lastname: 'CC',
			birthday: new Date('2000-01-01'),
			sex: 'male'
		})
		.returning();
	return row;
}
function mathRun() {
	const e = new StreamEngine('math', 'db-seed');
	e.start(0);
	for (let now = 700; now < 60000; now += 700) e.answer(e.stimulus!.expected, now);
	e.tick(60000);
	return e.payload();
}
describe('versioned storage and daily training', () => {
	it('writes to new tables and recomputes scores instead of trusting client metadata', async () => {
		const u = await newUser();
		const payload = mathRun();
		payload.meta.score = '0';
		payload.meta.eligible_for_profile = 'false';
		const id = await postResult(payload as never, 'math', u.id, 'new-math-1');
		await postResult(payload as never, 'math', u.id, id);
		expect(
			await db.select().from(mathAttempt).where(eq(mathAttempt.sessionId, id))
		).toHaveLength(0);
		expect(
			await db.select().from(cognitiveTrialNew).where(eq(cognitiveTrialNew.sessionId, id))
		).toHaveLength(payload.results.length);
		const history = await getResults('math', u.id);
		expect(history[0].attempts).toEqual(payload.results);
		expect(history[0].meta).toMatchObject({ score: '100', eligible_for_profile: 'true' });
		const profile = await getCognitiveProfile(u.id);
		expect(profile.skills.find((s) => s.skill === 'thinking')?.score).toBe(100);
	});
	it('preserves legacy storage and excludes unfinished sessions from new metrics', async () => {
		const u = await newUser();
		const payload = mathRun();
		payload.meta.completed = 'false';
		await postResult(payload as never, 'math', u.id, 'new-unfinished');
		const profile = await getCognitiveProfile(u.id);
		expect(profile.skills.find((s) => s.skill === 'thinking')?.score).toBeNull();
		expect((await getResults('math', u.id))[0].meta).toMatchObject({
			score: 'null',
			eligible_for_profile: 'false'
		});
	});
	it('does not reuse an id across owners or different tests', async () => {
		const a = await newUser(),
			b = await newUser();
		await postResult(mathRun() as never, 'math', a.id, 'new-collision');
		await expect(
			postResult(mathRun() as never, 'math', b.id, 'new-collision')
		).rejects.toBeInstanceOf(SessionOwnershipError);
	});
	it('creates one fixed selection per local day and shares it across both screens', async () => {
		const u = await newUser();
		const now = new Date();
		const [a, b] = await Promise.all([
			getDailyTraining(u.id, 'Europe/Moscow', now),
			getDailyTraining(u.id, 'Europe/Moscow', now)
		]);
		expect(a.items).toHaveLength(6);
		expect(b.items).toEqual(a.items);
		expect(new Set(a.items.map((i) => i.section + '/' + i.id)).size).toBe(6);
		// A new score cannot alter a previously generated selection.
		await postResult(mathRun() as never, 'math', u.id, 'daily-math');
		const after = await getDailyTraining(u.id, 'Europe/Moscow', now);
		expect(after.items.map((i) => i.id)).toEqual(a.items.map((i) => i.id));
	});
	it('separates absent and zero native scores and uses first-field match limits', () => {
		const input = [12, 16, 20].map((cardsCount, i) => ({
			stage: i + 1,
			cardsCount,
			flipsCount: cardsCount * 2,
			mistakes: cardsCount / 2,
			durationMs: 1000
		}));
		const p = nativePayload('memory-match', input);
		expect(evaluateNative('memory-match', p.results, p.meta)).toEqual({
			valid: true,
			score: 50
		});
		input[0].flipsCount = 61;
		const invalid = nativePayload('memory-match', input);
		expect(evaluateNative('memory-match', invalid.results, invalid.meta).score).toBeNull();
	});
	it('matches rhythm notes one-to-one and charges missed notes and extra taps', () => {
		expect(rhythmPenalty([100, 200], [100, 200])).toBe(0);
		expect(rhythmPenalty([100, 200], [100])).toBe(300);
		expect(rhythmPenalty([100], [100, 101])).toBe(200);
		expect(rhythmPenalty([100, 500], [105, 490])).toBe(15);
	});
});
