import { isCatalogType, taskToSession } from '$lib/cognitive/tasks';
import catalog from '$lib/cognitive/catalog.json';
import { protocolTypes } from '$lib/exercises/protocol/config';
import { selectDaily, trainingDay, type SkillState, type Candidate } from '$lib/cognitive/daily';
import { db } from '$lib/server/db';
import { dailyTrainingNew, session } from '../schema';
import { eq, desc, and } from 'drizzle-orm';
import type { DailyItem } from '../models/cognitive-new';
/** Versioned aggregation: latest eligible result per task, then equal task weights per skill. */
export async function getCognitiveProfile(userId: string) {
	const sessions = await db
		.select()
		.from(session)
		.where(eq(session.userId, userId))
		.orderBy(desc(session.createdAt));
	const active = catalog.tasks.filter(
		(t) =>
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
		id: t.id,
		section: t.section,
		title: t.title,
		skill: t.primarySkill,
		lastPlayed: sessions.find((s) => s.testType === sessionType(t))?.createdAt ?? null
	}));
	const skills: SkillState[] = [
		...new Set(catalog.tasks.filter((t) => t.id !== 'emoji').map((t) => t.primarySkill))
	].map((skill) => {
		const latest = active
			.filter((t) => t.primarySkill === skill)
			.flatMap((t) => {
				for (const s of sessions.filter((s) => s.testType === sessionType(t))) {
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
	return { skills, candidates, sessions, aggregationVersion: 'latest-per-task-equal-weight-1' };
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
	// Derive progress from eligible saved sessions, including results saved through offline retry.
	const items = row.items.map((item) => {
		if (item.completedAt) return item;
		const done = profile.sessions.find((s) => {
			const sessionType =
				item.id === 'campimetry'
					? item.section === 'tests'
						? 'campimetry'
						: 'campimetryExercise'
					: (taskToSession[item.id] ?? item.id);
			if (s.testType !== sessionType || !s.meta) return false;
			const m = JSON.parse(s.meta);
			const finished =
				typeof m.finished_at === 'string' && m.finished_at ? m.finished_at : s.createdAt;
			const timestamp = new Date(
				/^\d+$/.test(finished)
					? Number(finished)
					: finished.includes('T')
						? finished
						: finished.replace(' ', 'T') + 'Z'
			);
			return (
				(m.protocol_version === '2' || m.catalog_version === '1') &&
				m.eligible_for_profile === 'true' &&
				trainingDay(timestamp, row.timezone) === row.day
			);
		});
		return { ...item, completedAt: done?.createdAt ?? null };
	});
	if (JSON.stringify(items) !== JSON.stringify(row.items))
		await db
			.update(dailyTrainingNew)
			.set({ items })
			.where(and(eq(dailyTrainingNew.id, row.id), eq(dailyTrainingNew.items, row.items)));
	return { day: row.day, timezone: row.timezone, items, skills: profile.skills };
}
