import { db } from '$lib/server/db';
import { rankingMembership, rankingTraining, session } from '../schema';
import { and, desc, eq, inArray, lt } from 'drizzle-orm';
import { getResults, type AnySessionType } from './result';
import { computeSessionScore } from '$lib/shared/session-score';
import {
	anonymousNumber,
	calculateRewards,
	GROUP_SIZE,
	nextLeague,
	orderStandings,
	shiftDay,
	sumXp,
	utcDay,
	virtualStandings,
	weekStart
} from '$lib/ranking/rules';

type Membership = typeof rankingMembership.$inferSelect;
type Reader = Pick<typeof db, 'select'>;

async function groupStandings(reader: Reader, membership: Membership, now: Date) {
	const members = await reader
		.select()
		.from(rankingMembership)
		.where(
			and(
				eq(rankingMembership.week, membership.week),
				eq(rankingMembership.league, membership.league),
				eq(rankingMembership.groupNumber, membership.groupNumber)
			)
		);
	const trainings = await reader
		.select()
		.from(rankingTraining)
		.where(
			and(
				inArray(
					rankingTraining.userId,
					members.map((member) => member.userId)
				),
				lt(rankingTraining.completedAt, shiftDay(membership.week, 7) + 'T00:00:00Z')
			)
		);
	const byUser = new Map<string, typeof trainings>();
	for (const training of trainings) {
		const rows = byUser.get(training.userId) ?? [];
		rows.push(training);
		byUser.set(training.userId, rows);
	}
	const real = members.map(({ userId }) => ({
		id: userId,
		virtual: false,
		points: sumXp(
			calculateRewards(byUser.get(userId) ?? [], utcDay(now)).rewards,
			membership.week,
			shiftDay(membership.week, 7)
		)
	}));
	return orderStandings([
		...real,
		...virtualStandings(
			membership.week,
			membership.league,
			membership.groupNumber,
			real.length,
			now
		)
	]);
}

async function previousStanding(reader: Reader, userId: string, week: string) {
	const [previous] = await reader
		.select()
		.from(rankingMembership)
		.where(and(eq(rankingMembership.userId, userId), lt(rankingMembership.week, week)))
		.orderBy(desc(rankingMembership.week))
		.limit(1);
	if (!previous) return null;
	const standings = await groupStandings(
		reader,
		previous,
		new Date(shiftDay(previous.week, 7) + 'T00:00:00Z')
	);
	const position = standings.findIndex((entry) => entry.id === userId) + 1;
	return {
		week: previous.week,
		league: previous.league,
		position,
		nextLeague: nextLeague(previous.league, position)
	};
}

export async function joinRanking(userId: string, now = new Date()) {
	const week = weekStart(now);
	return db.transaction(async (tx) => {
		const [existing] = await tx
			.select()
			.from(rankingMembership)
			.where(and(eq(rankingMembership.userId, userId), eq(rankingMembership.week, week)));
		if (existing) return existing;
		const previous = await previousStanding(tx, userId, week);
		const league = previous?.nextLeague ?? 0;
		const occupied = await tx
			.select({
				groupNumber: rankingMembership.groupNumber,
				slot: rankingMembership.slot
			})
			.from(rankingMembership)
			.where(and(eq(rankingMembership.week, week), eq(rankingMembership.league, league)))
			.orderBy(rankingMembership.groupNumber, rankingMembership.slot);
		const groupNumber = occupied.at(-1)?.groupNumber ?? 0;
		const slots = new Set(
			occupied.filter((row) => row.groupNumber === groupNumber).map((row) => row.slot)
		);
		const availableSlot = Array.from({ length: GROUP_SIZE }, (_, slot) => slot).find(
			(slot) => !slots.has(slot)
		);
		const membership = {
			userId,
			week,
			league,
			groupNumber: availableSlot === undefined ? groupNumber + 1 : groupNumber,
			slot: availableSlot ?? 0
		};
		await tx.insert(rankingMembership).values(membership);
		return membership;
	});
}

function storedScore(meta: Record<string, unknown>): number | null {
	if (meta.eligible_for_profile !== 'true') return null;
	const value = Number(meta.score);
	return meta.score !== null &&
		meta.score !== undefined &&
		meta.score !== 'null' &&
		Number.isFinite(value) &&
		value >= 0 &&
		value <= 100
		? Math.round(value)
		: null;
}

/**
 * Only exercise endpoint calls this after a successful save. Session IDs make retries
 * idempotent, and only persisted results are used for bonuses.
 */
export async function recordRankingTraining(
	userId: string,
	sessionId: string,
	exerciseType: AnySessionType,
	dailyGoalCompleted = false,
	now = new Date()
) {
	const [existing] = await db
		.select()
		.from(rankingTraining)
		.where(eq(rankingTraining.sessionId, sessionId));
	if (existing) {
		if (existing.userId === userId && dailyGoalCompleted && !existing.dailyGoalCompleted)
			await db
				.update(rankingTraining)
				.set({ dailyGoalCompleted: true })
				.where(eq(rankingTraining.sessionId, sessionId));
		return;
	}
	const [saved] = await db
		.select()
		.from(session)
		.where(and(eq(session.id, sessionId), eq(session.userId, userId)));
	if (!saved || saved.gtoSessionId || saved.testType !== exerciseType) return;
	const parsedMeta: unknown = JSON.parse(saved.meta ?? '{}');
	const meta =
		parsedMeta && typeof parsedMeta === 'object' ? (parsedMeta as Record<string, unknown>) : {};
	if (meta.battery === 'age' || meta.completed === 'false' || meta.completed === false) return;
	const versioned =
		meta.catalog_version === '1' || meta.protocol_version === '2' || meta.nback_version === '1';
	let score = storedScore(meta);
	if (!versioned) {
		const [result] = await getResults(exerciseType, userId, undefined, sessionId);
		if (!result?.attempts.length) return;
		if (
			result.attempts.some(
				(attempt) =>
					typeof attempt.isCorrect === 'boolean' || typeof attempt.guessed === 'boolean'
			)
		)
			score = computeSessionScore(exerciseType, result.attempts);
	}
	await joinRanking(userId, now);
	await db
		.insert(rankingTraining)
		.values({
			sessionId,
			userId,
			exerciseType,
			score,
			completedAt: now.toISOString(),
			dailyGoalCompleted
		})
		.onConflictDoUpdate({
			target: rankingTraining.sessionId,
			set: dailyGoalCompleted ? { dailyGoalCompleted: true } : { sessionId }
		});
}

export async function getRanking(userId: string, now = new Date()) {
	const membership = await joinRanking(userId, now);
	const [standings, trainings, previous] = await Promise.all([
		groupStandings(db, membership, now),
		db.select().from(rankingTraining).where(eq(rankingTraining.userId, userId)),
		previousStanding(db, userId, membership.week)
	]);
	const { rewards, ...progress } = calculateRewards(trainings, utcDay(now));
	return {
		league: membership.league,
		week: membership.week,
		endsAt: shiftDay(membership.week, 7) + 'T00:00:00Z',
		previous,
		weeklyXp: sumXp(rewards, membership.week),
		totalXp: sumXp(rewards),
		todayXp: sumXp(rewards, utcDay(now), shiftDay(utcDay(now), 1)),
		...progress,
		records: rewards.filter((reward) => reward.kind === 'record').length,
		standings: standings.map((entry, index) => ({
			position: index + 1,
			you: entry.id === userId,
			virtual: entry.virtual,
			number: entry.virtual
				? Number(entry.id.split('-').at(-1)) + 1
				: anonymousNumber(entry.id),
			points: entry.points
		}))
	};
}
