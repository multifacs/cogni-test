import { describe, it, expect, vi } from 'vitest';
import { eq } from 'drizzle-orm';
import { env } from '$env/dynamic/private';
import { GTO_TEST_ORDER } from '$lib/tests';
import {
	user,
	profileSurvey,
	session,
	cognitiveTrialNew,
	mathAttempt,
	trainerResponseV2,
	dailyTrainingNew,
	munsterbergFieldV2,
	campimetryAttemptV2
} from './schema';
import { migrateTrainerTrials } from './trainer-v2';
import { gtoSession, gtoSessionParticipant } from './models/gto';
import { getFeaturesFromDB } from '$lib/server/age/getFeaturesFromDB';
import { StreamEngine } from '$lib/cognitive/stream';
import { SearchEngine } from '$lib/cognitive/search';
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
import { getTestSessionCounts } from './controllers/test';
import {
	getDailyTraining,
	getCognitiveProfile,
	getDailyTrainingStep,
	completeDailyTrainingStep
} from './controllers/cognitive';
import { getGtoSessionMetrics } from './controllers/gto';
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
function mathRun(pace = 700) {
	const e = new StreamEngine('math', 'db-seed');
	e.start(0);
	for (let now = pace; now < 60000; now += pace) e.answer(e.stimulus!.expected, now);
	e.tick(60000);
	return e.payload();
}
describe('versioned storage and daily training', () => {
	it('moves all three saved word-search fields without changing history or duplicating rows', async () => {
		const u = await newUser();
		const engine = new SearchEngine('munsterberg', 'backfill-search');
		engine.start(0);
		for (let i = 0; i < 3; i++) {
			engine.select(engine.board!.targets[0].path, i * 60000 + 825.5);
			engine.tick((i + 1) * 60000);
		}
		const payload = engine.payload();
		await db.insert(session).values({
			id: 'existing-search-v2',
			userId: u.id,
			testType: 'munsterberg',
			meta: JSON.stringify(payload.meta)
		});
		await db.insert(cognitiveTrialNew).values(
			payload.results.map((trial) => ({
				sessionId: 'existing-search-v2',
				trialIndex: trial.trial,
				data: trial
			}))
		);

		await migrateTrainerTrials(db);
		await migrateTrainerTrials(db);
		const fields = await db
			.select()
			.from(munsterbergFieldV2)
			.where(eq(munsterbergFieldV2.sessionId, 'existing-search-v2'))
			.orderBy(munsterbergFieldV2.trialIndex);
		expect(
			fields.map((field) => [field.trialIndex, field.foundCount, field.elapsedMs])
		).toEqual([
			[1, 1, 60000],
			[2, 1, 60000],
			[3, 1, 60000]
		]);
		expect(fields[0].findings).toEqual([{ target: 0, time: 825.5 }]);
		expect((await getResults('munsterberg', u.id, 'trainer'))[0].attempts).toEqual(
			payload.results
		);
		expect(
			await db
				.select()
				.from(cognitiveTrialNew)
				.where(eq(cognitiveTrialNew.sessionId, 'existing-search-v2'))
		).toEqual([]);
	});
	it('stores only the revised protocol in GTO and advances to the next trainer test', async () => {
		const u = await newUser();
		await db.insert(gtoSession).values({ id: 'gto-v2', name: 'GTO 2.0' });
		await db
			.insert(gtoSessionParticipant)
			.values({ gtoSessionId: 'gto-v2', userId: u.id, currentTestIndex: 1 });
		const { POST } = await import('../../../routes/(app)/gto/session/[id]/play/+server');
		const submit = (results: unknown, testType = 'math') =>
			POST({
				params: { id: 'gto-v2' },
				cookies: { get: () => u.id },
				request: new Request('http://localhost/gto/session/gto-v2/play', {
					method: 'POST',
					body: JSON.stringify({
						action: 'save-result',
						testType,
						sessionId: 'browser-attempt',
						results
					})
				})
			} as unknown as Parameters<typeof POST>[0]);

		expect((await submit([])).status).toBe(400);
		expect((await submit(mathRun(), 'munsterberg')).status).toBe(409);
		const unfinished = mathRun();
		unfinished.meta.completed = 'false';
		expect((await submit(unfinished)).status).toBe(400);
		const response = await submit(mathRun());
		expect(response.status).toBe(200);
		const saved = await response.json();
		const retry = await submit(mathRun());
		expect((await retry.json()).sessionId).toBe(saved.sessionId);
		expect(saved.nextTestUrl).toBe('/exercises/munsterberg/about?gtoSessionId=gto-v2');
		const row = await db.query.session.findFirst({
			where: (fields, { eq }) => eq(fields.id, saved.sessionId)
		});
		expect(row?.gtoSessionId).toBe('gto-v2');
		expect((await getResults('math', u.id, 'age')).map((run) => run.sessionId)).toEqual([
			saved.sessionId
		]);
		expect((await getResults('math', u.id, 'trainer')).map((run) => run.sessionId)).toEqual([
			saved.sessionId
		]);
		expect(await getTestSessionCounts(u.id)).toEqual({ math: 1 });
		expect((await getGtoSessionMetrics('gto-v2'))[0]).toMatchObject({
			email: null,
			math: { accuracy: 1, meanTime: 700 }
		});
		await db.insert(profileSurvey).values({ userId: u.id, email: 'participant@example.org' });
		expect((await getGtoSessionMetrics('gto-v2'))[0].email).toBe('participant@example.org');
	});
	it('autoplays and saves all seven GTO tests in order in DEV', async () => {
		const previousMode = env.MODE;
		env.MODE = 'DEV';
		try {
			const u = await newUser();
			await db.insert(gtoSession).values({ id: 'gto-autoplay', name: 'Autoplay' });
			await db.insert(gtoSessionParticipant).values({ gtoSessionId: 'gto-autoplay', userId: u.id });
			const { POST } = await import('../../../routes/(app)/gto/session/[id]/play/+server');
			const post = (body: object) => POST({
				params: { id: 'gto-autoplay' },
				cookies: { get: () => u.id },
				request: new Request('http://localhost/gto/session/gto-autoplay/play', {
					method: 'POST', body: JSON.stringify(body)
				})
			} as unknown as Parameters<typeof POST>[0]);

			for (const [index, entry] of GTO_TEST_ORDER.entries()) {
				const generated = await post({ action: 'generate-autoplay', testType: entry.type });
				expect(generated.status).toBe(200);
				const { results } = await generated.json();
				const saved = await post({ action: 'save-result', testType: entry.type, results, sessionId: `attempt-${index}` });
				expect(saved.status).toBe(200);
				const body = await saved.json();
				expect(body.nextTestIndex).toBe(index + 1);
				expect(body.nextTestUrl).toBe(index + 1 < GTO_TEST_ORDER.length
					? `${GTO_TEST_ORDER[index + 1].route}/about?gtoSessionId=gto-autoplay`
					: null);
			}
			const participant = await db.query.gtoSessionParticipant.findFirst({
				where: (fields, { eq }) => eq(fields.gtoSessionId, 'gto-autoplay')
			});
			expect(participant?.hasCompletedTests).toBe(true);
			expect(await db.select().from(session).where(eq(session.gtoSessionId, 'gto-autoplay'))).toHaveLength(7);
			expect(await getTestSessionCounts(u.id)).toEqual(
				Object.fromEntries(GTO_TEST_ORDER.map(({ type }) => [type, 1]))
			);
			expect(await getFeaturesFromDB(u.id)).toEqual({
				munster_mean_attempt_time: expect.any(Number),
				stroop_var_attempt_time: expect.any(Number),
				swallow_time_red: expect.any(Number)
			});
			env.MODE = 'PROD';
			expect((await post({ action: 'generate-autoplay', testType: 'stroop' })).status).toBe(403);
		} finally {
			env.MODE = previousMode;
		}
	});

	it('preserves signed color deltas and actual timing in the 2.0 campimetry table', async () => {
		const u = await newUser();
		const payload = nativePayload('campimetry-test', [
			{
				attempt: 0,
				stage: 2,
				silhouette: 'bird',
				color: 'dark-green',
				channel: 'a',
				op: '-',
				delta: -2.5,
				maxDelta: 98,
				time: 901
			},
			{
				attempt: 1,
				stage: 2,
				silhouette: 'cat',
				color: 'dark-red',
				channel: 'b',
				op: '+',
				delta: 0,
				maxDelta: 156,
				time: 1500,
				pressesAfterMerge: 2
			}
		]);
		const id = await postResult(payload as never, 'campimetry', u.id);
		const rows = await db
			.select()
			.from(campimetryAttemptV2)
			.where(eq(campimetryAttemptV2.sessionId, id))
			.orderBy(campimetryAttemptV2.trialIndex);
		expect(rows).toMatchObject([
			{ delta: -2.5, maxDelta: 98, reactionMs: 901 },
			{ delta: 0, extra: { pressesAfterMerge: 2 } }
		]);
		expect((await getResults('campimetry', u.id, 'trainer'))[0].attempts).toEqual(
			payload.results
		);
	});
	it('keeps historical age results and excludes legacy and incomplete attempts from progress', async () => {
		const u = await newUser();
		const stroop = [500, 1500].map((time, attempt) => ({
			stage: 1,
			attempt,
			time,
			word: 'red' as const,
			color: 'red' as const,
			task: 'both' as const,
			userAnswer: 'red' as const,
			isCorrect: true
		}));
		await postResult(stroop, 'stroop', u.id, 'age-stroop');
		await db.insert(gtoSession).values({ id: 'old-gto', name: 'Old GTO' });
		await postResult(stroop, 'stroop', u.id, 'old-gto-stroop');
		await db
			.update(session)
			.set({ gtoSessionId: 'old-gto', createdAt: '2098-01-01 00:00:00' })
			.where(eq(session.id, 'old-gto-stroop'));
		const newer = new StreamEngine('stroop', 'new-stroop');
		newer.start(0);
		newer.answer(newer.stimulus!.expected, 700);
		await postResult(newer.payload() as never, 'stroop', u.id, 'trainer-stroop');
		await db
			.update(session)
			.set({ createdAt: '2099-01-01 00:00:00' })
			.where(eq(session.id, 'trainer-stroop'));

		expect((await getResults('stroop', u.id, 'age')).map((run) => run.sessionId)).toEqual([
			'age-stroop'
		]);
		expect((await getResults('stroop', u.id, 'trainer')).map((run) => run.sessionId)).toEqual([
			'trainer-stroop'
		]);
		expect(await getTestSessionCounts(u.id)).toEqual({});
		expect(await getTestSessionCounts(u.id, undefined, 'trainer')).toEqual({ stroop: 1 });
		expect(await getFeaturesFromDB(u.id)).toMatchObject({ stroop_var_attempt_time: 0.25 });
	});
	it('uses completed 2.0 answers from diagnosis and training in the shared histories', async () => {
		const u = await newUser();
		const engine = new StreamEngine('stroop', 'diagnostic-stroop');
		let now = 0;
		for (const duration of engine.durations) {
			engine.start(now);
			engine.answer(engine.stimulus!.expected, now + 500);
			engine.answer(engine.stimulus!.expected, now + 2000);
			now += duration;
			engine.tick(now);
		}
		const payload = engine.payload();
		expect(payload.meta.completed).toBe('true');
		await postResult(payload, 'stroop', u.id, 'diagnostic-stroop', 'age');
		await postResult(payload, 'stroop', u.id, 'diagnostic-stroop', 'age');
		await postResult(payload, 'stroop', u.id, 'standalone-stroop');

		expect(await getTestSessionCounts(u.id)).toEqual({ stroop: 2 });
		expect(await getTestSessionCounts(u.id, undefined, 'trainer')).toEqual({ stroop: 2 });
		for (const battery of ['age', 'trainer'] as const) {
			expect((await getResults('stroop', u.id, battery)).map((run) => run.sessionId).sort()).toEqual([
				'diagnostic-stroop',
				'standalone-stroop'
			]);
		}
		expect(await getFeaturesFromDB(u.id)).toMatchObject({ stroop_var_attempt_time: 0.25 });
	});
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
			await db.select().from(trainerResponseV2).where(eq(trainerResponseV2.sessionId, id))
		).toHaveLength(payload.results.length);
		const history = await getResults('math', u.id);
		expect(history[0].attempts).toEqual(payload.results);
		expect(history[0].meta).toMatchObject({ score: '100', eligible_for_profile: 'true' });
		const snapshot = () => getCognitiveProfile(u.id);
		expect((await snapshot()).skills.find((s) => s.skill === 'thinking')?.score).toBeNull();
		expect(
			(await snapshot()).candidates.find((task) => task.id === 'math')?.lastPlayed
		).toBeNull();

		const day = '2026-11-29';
		await db.insert(dailyTrainingNew).values({
			userId: u.id,
			day,
			timezone: 'UTC',
			items: [
				{
					id: 'math',
					section: 'exercises',
					title: 'Быстрый счёт 2.0',
					skill: 'thinking',
					reason: 'Первый замер',
					completedAt: null
				}
			]
		});
		await completeDailyTrainingStep(u.id, day, 'math', id);
		const measured = (await snapshot()).skills.find((s) => s.skill === 'thinking');
		expect(measured?.score).toBe(100);

		const standaloneId = await postResult(
			mathRun(1200) as never,
			'math',
			u.id,
			'newer-standalone-math'
		);
		await db
			.update(session)
			.set({ createdAt: '2099-01-01 00:00:00' })
			.where(eq(session.id, standaloneId));
		expect((await getResults('math', u.id))[0].meta).toMatchObject({
			eligible_for_profile: 'true',
			score: '100'
		});
		expect((await snapshot()).skills.find((s) => s.skill === 'thinking')).toEqual(measured);
	});
	it('uses equal task weights for daily and profile speed, including stored pre-split trials', async () => {
		const u = await newUser();
		const day = '2026-11-29';
		const items = [];
		for (const [type, pace] of [
			['swallow', 900],
			['flanker', 1200]
		] as const) {
			const e = new StreamEngine(type, 'speed-db');
			e.start(0);
			for (let time = pace; time < 60000; time += pace) e.answer(e.stimulus!.expected, time);
			e.tick(60000);
			const payload = e.payload();
			const id = await postResult(payload as never, type, u.id);
			if (type === 'swallow')
				await db
					.update(session)
					.set({
						meta: JSON.stringify({
							...payload.meta,
							score: '1',
							eligible_for_profile: 'true'
						})
					})
					.where(eq(session.id, id));
			items.push({
				id: type,
				title: type,
				skill: 'executive_function',
				section: 'exercises',
				reason: 'Первый замер' as const,
				completedAt: day,
				completedSessionId: id
			});
		}
		await db.insert(dailyTrainingNew).values({ userId: u.id, day, timezone: 'UTC', items });
		const training = await getDailyTraining(u.id, 'UTC', new Date(day + 'T12:00:00Z'));
		const snapshot = await getCognitiveProfile(u.id);
		expect(snapshot.points['reaction_speed']).toBeUndefined();
		expect(snapshot.cycles[0]).toMatchObject({ end: null, completed: 2 });
		expect(snapshot.series[0].items.map((i) => i.scores.length)).toEqual([2, 2]);
		expect(
			snapshot.skills.find((s) => s.skill === 'reaction_speed')?.tests?.[0].date
		).toBeTruthy();
		expect(training.speed).toEqual({ score: 63, titles: ['swallow', 'flanker'] });
		expect(training.skills.find((s) => s.skill === 'reaction_speed')).toMatchObject({
			score: 63,
			sources: 2
		});
		expect((await getResults('swallow', u.id))[0].meta).toMatchObject({
			score: '100',
			speed_score: '75'
		});
	});
	it('freezes complete skill scores at cycle close and keeps the next cycle independent', async () => {
		const u = await newUser();
		const catalog = (await getCognitiveProfile(u.id)).candidates;
		const entries = catalog.map((t) => ({
			...t,
			reason: 'Первый замер' as const,
			completedAt: '2026-01-05T12:00:00Z',
			completedSessionId: 'cycle-' + t.id
		}));
		for (const [testType, score] of [
			['verbal_classification', 80],
			['lexical_decision', 60]
		] as const) {
			await db.insert(session).values({
				id: 'cycle-' + testType,
				userId: u.id,
				testType,
				meta: JSON.stringify({
					protocol_version: '2',
					eligible_for_profile: 'true',
					score: String(score)
				})
			});
		}
		await db
			.insert(dailyTrainingNew)
			.values({ day: '2026-01-05', timezone: 'UTC', userId: u.id, items: entries });
		const first = await getCognitiveProfile(u.id);
		expect(first.points.verbal_function).toMatchObject([
			{ score: 70, cycle: 1, totalTests: 2 }
		]);
		expect(first.points.memory).toBeUndefined();
		const task = entries.find((t) => t.id === 'lexical_decision')!;
		await db.insert(session).values({
			id: 'next-cycle-lex',
			testType: task.id,
			userId: u.id,
			meta: JSON.stringify({
				protocol_version: '2',
				eligible_for_profile: 'true',
				score: '100'
			})
		});
		await db.insert(dailyTrainingNew).values({
			day: '2026-01-06',
			timezone: 'UTC',
			userId: u.id,
			items: [{ ...task, completedSessionId: 'next-cycle-lex' }]
		});
		await db
			.update(session)
			.set({ meta: null })
			.where(eq(session.id, 'cycle-lexical_decision'));
		const next = await getCognitiveProfile(u.id);
		expect(next.points.verbal_function).toEqual(first.points.verbal_function);
		expect(next.cycles[1]).toMatchObject({ number: 2, end: null, completed: 1 });
		expect(next.skills.find((s) => s.skill === 'verbal_function')).toMatchObject({
			score: 100,
			sources: 1
		});
	});
	it('keeps partial days, finishes a short final selection and starts the next cycle', async () => {
		const u = await newUser();
		const catalog = (await getCognitiveProfile(u.id)).candidates;
		const seen = new Set<string>();
		for (let i = 0; i < 9; i++) {
			const now = new Date(Date.UTC(2026, 0, 1 + i, 12));
			const t = await getDailyTraining(u.id, 'UTC', now);
			if (seen.size === catalog.length) {
				expect(t.items).toHaveLength(6);
				break;
			}
			expect(t.items).toHaveLength(Math.min(6, catalog.length - seen.size));
			for (const item of t.items.slice(0, i === 0 ? 2 : 6)) {
				expect(seen.has(item.id)).toBe(false);
				seen.add(item.id);
				await completeDailyTrainingStep(u.id, t.day, item.id, 'test-' + i + '-' + item.id);
			}
		}
		expect(seen.size).toBe(catalog.length);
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
		expect(after.items.every((item) => !item.completedAt)).toBe(true);

		const [first, second] = a.items;
		expect(await completeDailyTrainingStep(u.id, a.day, second.id, 'out-of-order')).toBeNull();
		const nextTestUrl = `/exercises/${second.id}/about?daily=${a.day}`;
		expect(await completeDailyTrainingStep(u.id, a.day, first.id, 'daily-step')).toEqual({
			nextTestUrl
		});
		expect(await completeDailyTrainingStep(u.id, a.day, first.id, 'daily-step')).toEqual({
			nextTestUrl
		});
		expect((await getDailyTrainingStep(u.id, a.day))?.current?.id).toBe(second.id);
		expect(
			(await getDailyTraining(u.id, 'Europe/Moscow', now)).items.filter(
				(item) => item.completedAt
			)
		).toHaveLength(1);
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
			invalidReason: null,
			score: 50
		});
		input[0].flipsCount = 60;
		input[1].flipsCount = 100;
		input[0].durationMs = 598000;
		const boundary = nativePayload('memory-match', input);
		expect(evaluateNative('memory-match', boundary.results, boundary.meta).valid).toBe(true);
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

it('restores the layout and every card opening from a saved pairs game', async () => {
	const player = await newUser();
	const rows = [1, 2, 3].map((stage) => ({
		stage,
		cardsCount: 4,
		durationMs: 5000,
		flipsCount: 4,
		mistakes: 0,
		board: ['a', 'b', 'a', 'b'],
		flips: [0, 1, 0, 2, 1, 3].map((position, i) => ({ position, elapsedMs: 100 * i }))
	}));
	const payload = nativePayload('memory-match', rows);
	await postResult(payload as never, 'memoryMatchExercise', player.id);
	const [run] = await getResults('memoryMatchExercise', player.id);
	expect(run.attempts).toMatchObject(
		rows.map((row) => ({
			stimulus: { nativeRow: { ...row, flipsCount: 6, mistakes: 1 } }
		}))
	);
	expect(run.meta).toMatchObject({ eligible_for_profile: 'true', score: '67' });
});

it('stores the restored N-back with the Excel eligibility and profile score', async () => {
	const player = await newUser();
	const attempts = Array.from({ length: 12 }, (_, i) => ({
		clickIndex: i + 1,
		stimIndex: i + 2,
		answer: i % 2 ? 'no' : 'yes',
		truth: i % 2 === 0,
		isCorrect: true,
		rtMs: 500,
		interClickMs: 500,
		domain: 'numbers',
		nBack: 2,
		target: 'number',
		durationMs: 60000,
		totalStimuli: 100
	}));
	const values = [1, 2];
	for (let i = 0; i < attempts.length; i++) values.push(i % 2 ? 10 - values[i] : values[i]);
	const sequence = values.map((value, idx) => ({
		idx,
		domain: 'numbers',
		payload: { value },
		truth: null
	}));
	const payload = {
		results: attempts.map((row) => ({ ...row, totalStimuli: values.length, isCorrect: false })),
		meta: { sequence: JSON.stringify(sequence), domain: 'numbers', n: '2', target: 'number' }
	};
	await postResult(payload, 'nbackExercise', player.id, 'scored-nback');
	await postResult(payload, 'nbackExercise', player.id, 'scored-nback');
	const [run] = await getResults('nbackExercise', player.id);
	expect(run.meta).toMatchObject({
		nback_version: '1',
		eligible_for_profile: 'true',
		score: '100'
	});
	expect(run.attempts).toHaveLength(12);
	expect(
		JSON.parse((run.meta as { sequence: string }).sequence).map(
			(s: { payload: { value: number } }) => s.payload.value
		)
	).toEqual(values);
	const profile = await getCognitiveProfile(player.id);
	expect(profile.skills.find((item) => item.skill === 'memory')?.score).toBeNull();
	await postResult(attempts, 'nbackExercise', player.id, 'legacy-nback');
	const legacy = (await getResults('nbackExercise', player.id)).find(run => run.sessionId === 'legacy-nback');
	expect(legacy?.meta).toMatchObject({ nback_version: '1', score: '100' });
	const day = '2026-11-30';
	await db.insert(dailyTrainingNew).values({
		userId: player.id,
		day,
		timezone: 'UTC',
		items: [
			{
				id: 'nback-stream',
				section: 'exercises',
				title: 'Повторы в ряду',
				skill: 'memory',
				reason: 'Первый замер',
				completedAt: null
			}
		]
	});
	await completeDailyTrainingStep(player.id, day, 'nback-stream', 'scored-nback');
	expect(
		(await getCognitiveProfile(player.id)).skills.find((s) => s.skill === 'memory')?.score
	).toBe(100);
	const [daily] = await db
		.select()
		.from(dailyTrainingNew)
		.where(eq(dailyTrainingNew.userId, player.id));
	const frozen = {
		number: 1,
		start: day,
		end: day,
		total: 1,
		completed: 1,
		overall: null,
		skills: [{ skill: 'memory', total: 1, tests: [], score: null }]
	};
	await db
		.update(dailyTrainingNew)
		.set({ items: [{ ...daily.items[0], cycleSummary: frozen }] })
		.where(eq(dailyTrainingNew.id, daily.id));
	const repaired = await getCognitiveProfile(player.id);
	expect(repaired.skills.find((s) => s.skill === 'memory')?.score).toBe(100);
	const [persisted] = await db
		.select()
		.from(dailyTrainingNew)
		.where(eq(dailyTrainingNew.id, daily.id));
	expect(persisted.items[0].cycleSummary).toMatchObject({
		overall: 100,
		skills: [{ score: 100, tests: [{ sessionId: 'scored-nback' }] }]
	});
});
