import { isStandaloneOnlyExercise, trainerTestSlug } from '$lib/cognitive/versions';
import { isCatalogType, taskToSession } from '$lib/cognitive/tasks';
import catalog from '$lib/cognitive/catalog.json';
import { protocolTypes } from '$lib/exercises/protocol/config';
import { selectDaily, trainingDay, type SkillState, type Candidate } from '$lib/cognitive/daily';
import { db } from '$lib/server/db';
import { dailyTrainingNew, session } from '../schema';
import { eq, desc, and } from 'drizzle-orm';
import type { DailyItem } from '../models/cognitive-new';
export async function getDailyTrainingSessionIds(userId: string) {
	const trainings = await db.query.dailyTrainingNew.findMany({
		where: (t, { eq }) => eq(t.userId, userId),
		columns: { items: true }
	});
	return new Set(
		trainings.flatMap(({ items }) =>
			items.flatMap((item) =>
				item.completedAt && item.completedSessionId ? [item.completedSessionId] : []
			)
		)
	);
}

/** Latest eligible daily result per task, with equal task weights per skill. */
export async function getCognitiveProfile(userId: string) {
	const [sessions, dailySessionIds] = await Promise.all([
		db
			.select()
			.from(session)
			.where(eq(session.userId, userId))
			.orderBy(desc(session.createdAt)),
		getDailyTrainingSessionIds(userId)
	]);
	const dailySessions = sessions.filter((run) => dailySessionIds.has(run.id));
	const active = catalog.tasks.filter(
		(t) =>
			!isStandaloneOnlyExercise(t.section === 'tests' ? trainerTestSlug(t.id) : t.id) &&
			t.id !== 'emoji' &&
			t.id !== 'lexical_decision' &&
			((protocolTypes as readonly string[]).includes(t.id) ||
				isCatalogType(t.id) ||
				t.id === 'campimetry')
	);
	const sessionType = (t: { id: string; section: string }) =>
		t.id === 'campimetry'
			? t.section === 'tests'
				? 'campimetry'
				: 'campimetryExercise'
			: (taskToSession[t.id] ?? t.id);
	const candidates: Candidate[] = active.map((t) => ({
		id: t.section === 'tests' ? trainerTestSlug(t.id) : t.id,
		section: 'exercises',
		title: t.section === 'tests' ? `${t.title} 2.0` : t.title,
		skill: t.primarySkill,
		lastPlayed: dailySessions.find((run) => run.testType === sessionType(t))?.createdAt ?? null
	}));
	const skills: SkillState[] = [
		...new Set(catalog.tasks.filter((t) => t.id !== 'emoji').map((t) => t.primarySkill))
	].map((skill) => {
		const latest = active
			.filter((t) => t.primarySkill === skill)
			.flatMap((t) => {
				for (const s of dailySessions.filter((s) => s.testType === sessionType(t))) {
					if (!s.meta) continue;
					const m = JSON.parse(s.meta);
					if (
						(m.protocol_version !== '2' && m.catalog_version !== '1') ||
						m.eligible_for_profile !== 'true'
					)
						continue;
					const score = JSON.parse(m.score ?? 'null');
					if (
						typeof score === 'number' &&
						Number.isFinite(score) &&
						score >= 0 &&
						score <= 100
					)
						return [{ score, date: s.createdAt }];
				}
				return [];
			});
		return {
			skill,
			score: latest.length
				? Math.round(latest.reduce((n, x) => n + x.score, 0) / latest.length)
				: null,
			updatedAt: latest.length
				? latest
						.map((x) => x.date)
						.sort()
						.at(-1)!
				: null
		};
	});
	return {
		skills,
		candidates,
		sessions,
		aggregationVersion: 'latest-daily-per-task-equal-weight-2'
	};
}
export async function getDailyTraining(userId: string, timezone: string, now = new Date()) {
	const day = trainingDay(now, timezone);
	const existing = await db.query.dailyTrainingNew.findFirst({
		where: (t, { eq, and }) => and(eq(t.userId, userId), eq(t.day, day))
	});
	const profile = await getCognitiveProfile(userId);
	if (!existing) {
		await db
			.insert(dailyTrainingNew)
			.values({
				userId,
				day,
				timezone,
				items: selectDaily(profile.skills, profile.candidates) as DailyItem[]
			})
			.onConflictDoNothing();
	}
	const row =
		existing ??
		(await db.query.dailyTrainingNew.findFirst({
			where: (t, { eq, and }) => and(eq(t.userId, userId), eq(t.day, day))
		}));
	if (!row) throw new Error('Daily selection was not persisted');
	const items = dailyItems(row.items);
	const removed = row.items.length - items.length;
	if (removed > 0) {
		const existingIds = new Set(items.map((item) => item.id));
		items.push(
			...selectDaily(
				profile.skills,
				profile.candidates.filter((candidate) => !existingIds.has(candidate.id))
			).slice(0, removed)
		);
	}
	if (JSON.stringify(items) !== JSON.stringify(row.items))
		await db
			.update(dailyTrainingNew)
			.set({ items })
			.where(and(eq(dailyTrainingNew.id, row.id), eq(dailyTrainingNew.items, row.items)));
	return { day: row.day, timezone: row.timezone, items, skills: profile.skills };
}

function dailyItems(items: DailyItem[]) {
	return items
		.map((item) =>
			item.section === 'tests'
				? {
						...item,
						section: 'exercises',
						id: trainerTestSlug(item.id),
						title: `${item.title} 2.0`
					}
				: item
		)
		.filter((item) => !isStandaloneOnlyExercise(item.id));
}

export function nextDailyTestUrl(day: string, items: DailyItem[]) {
	const next = items.find((item) => !item.completedAt);
	return next ? `/exercises/${next.id}/about?daily=${encodeURIComponent(day)}` : null;
}

export async function getDailyTrainingStep(userId: string, day: string) {
	const row = await db.query.dailyTrainingNew.findFirst({
		where: (t, { eq, and }) => and(eq(t.userId, userId), eq(t.day, day))
	});
	if (!row) return null;
	const items = dailyItems(row.items);
	return {
		current: items.find((item) => !item.completedAt),
		nextTestUrl: nextDailyTestUrl(day, items),
		items
	};
}

export async function completeDailyTrainingStep(
	userId: string,
	day: string,
	slug: string,
	sessionId: string
) {
	return db.transaction(async (tx) => {
		const row = await tx.query.dailyTrainingNew.findFirst({
			where: (t, { eq, and }) => and(eq(t.userId, userId), eq(t.day, day))
		});
		if (!row) return null;
		const items = dailyItems(row.items);
		const current = items.find((item) => !item.completedAt);
		if (current?.id === slug) {
			current.completedAt = new Date().toISOString();
			current.completedSessionId = sessionId;
			await tx.update(dailyTrainingNew).set({ items }).where(eq(dailyTrainingNew.id, row.id));
		} else if (
			!items.some((item) => item.id === slug && item.completedSessionId === sessionId)
		) {
			return null;
		}
		return { nextTestUrl: nextDailyTestUrl(day, items) };
	});
}
