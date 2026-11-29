import { measuresSpeed, splitVersion } from '$lib/cognitive/speed';
import { historicalSplitMeta } from '$lib/cognitive/validation';
import { readTrainerTrials } from '../trainer-v2';
import { isStandaloneOnlyExercise, trainerTestSlug } from '$lib/cognitive/versions';
import { isCatalogType, sessionToTask, taskToSession } from '$lib/cognitive/tasks';
import catalog from '$lib/cognitive/catalog.json';
import { protocolTypes } from '$lib/exercises/protocol/config';
import {
	remainingCycle,
	trackCycle,
	type Contribution,
	type CycleSummary,
	type SkillPoint,
	selectDaily,
	trainingDay,
	type SkillState,
	type Candidate
} from '$lib/cognitive/daily';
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
	const [sessions, days] = await Promise.all([
		db
			.select()
			.from(session)
			.where(eq(session.userId, userId))
			.orderBy(desc(session.createdAt)),
		db.query.dailyTrainingNew.findMany({
			where: (t, { eq }) => eq(t.userId, userId),
			orderBy: (t, { asc }) => asc(t.day),
			columns: { day: true, items: true, timezone: true }
		})
	]);
	const dailySessionIds = new Set(
		days.flatMap((d) => d.items.filter((t) => t.completedAt).map((t) => t.completedSessionId))
	);
	const dailySessions = sessions.filter((run) => dailySessionIds.has(run.id));
	// Rebuild earlier daily scores only from complete, server-verifiable trial histories.
	const legacy = dailySessions.filter((s) => {
		const m = JSON.parse(s.meta ?? '{}');
		return (
			m?.catalog_version === '1' &&
			(measuresSpeed(sessionToTask[s.testType] ?? s.testType) || s.testType === 'math') &&
			m.score_version !== splitVersion
		);
	});
	const histories = await readTrainerTrials(db, legacy);
	for (const s of legacy) {
		s.meta = JSON.stringify(
			historicalSplitMeta(
				sessionToTask[s.testType] ?? s.testType,
				JSON.parse(s.meta!),
				histories.get(s.id) ?? []
			)
		);
	}
	const active = catalog.tasks.filter(
		(t) =>
			!isStandaloneOnlyExercise(t.section === 'tests' ? trainerTestSlug(t.id) : t.id) &&
			t.id !== 'emoji' &&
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
	const latest = new Map<string, Map<string, Contribution>>();
	const points: Record<string, SkillPoint[]> = {};
	const byId = new Map(dailySessions.map((s) => [s.id, s]));
	const byTask = new Map(candidates.map((t) => [t.id, t]));
	const tracker = trackCycle(candidates);
	const skillNames = [...new Set(candidates.map((t) => t.skill)), 'reaction_speed'];
	const sourcesFor = (skill: string) =>
		candidates.filter((t) =>
			skill === 'reaction_speed' ? measuresSpeed(t.id) : t.skill === skill
		);
	const cycles: CycleSummary[] = [];
	let cycle = 1,
		start = '';
	function summary(end: string | null): CycleSummary {
		const skills = skillNames.map((skill) => {
			const tests = [...(latest.get(skill)?.values() ?? [])];
			const total = sourcesFor(skill).length;
			return {
				skill,
				total,
				tests,
				score: tests.length ? tests.reduce((n, t) => n + t.score, 0) / tests.length : null
			};
		});
		const overall =
			end && skills.every((s) => s.tests.length === s.total && s.score !== null)
				? Math.round(skills.reduce((n, s) => n + s.score!, 0) / skills.length)
				: null;
		return {
			number: cycle,
			start,
			end,
			skills,
			overall,
			total: candidates.length,
			completed: tracker.count
		};
	}
	const updates: { day: string; before: DailyItem[]; after: DailyItem[] }[] = [];
	const series = days.map((d) => {
		const after = [...d.items];
		const items = d.items.map((item, index) => {
			const id = item.section === 'tests' ? trainerTestSlug(item.id) : item.id;
			const task = byTask.get(id);
			if (task && item.completedAt) {
				const next = tracker.complete(id);
				if (next !== cycle) {
					latest.clear();
					cycle = next;
					start = d.day;
				}
				if (!start) start = d.day;
			}
			const run =
				item.completedAt && item.completedSessionId
					? byId.get(item.completedSessionId)
					: undefined;
			const meta = run?.meta ? JSON.parse(run.meta) : null;
			const scores: { skill: string; score: number }[] = [];
			const contribute = (skill: string, raw: string | undefined) => {
				const score = JSON.parse(raw ?? 'null');
				if (
					!run ||
					!task ||
					typeof score !== 'number' ||
					!Number.isFinite(score) ||
					score < 0 ||
					score > 100
				)
					return;
				const entry = {
					id,
					title: task.title,
					date: run.createdAt,
					sessionId: run.id,
					score
				};
				if (!latest.has(skill)) latest.set(skill, new Map());
				latest.get(skill)!.set(id, entry);

				scores.push({ skill, score });
			};
			if (
				task &&
				meta &&
				run?.testType ===
					(taskToSession[id] ?? (id === 'campimetry' ? 'campimetryExercise' : id)) &&
				(meta.catalog_version === '1' ||
					meta.protocol_version === '2' ||
					(id === 'nback-stream' && meta.nback_version === '1'))
			) {
				if (
					meta.eligible_for_profile === 'true' &&
					(!(measuresSpeed(id) || id === 'math') || meta.score_version === splitVersion)
				)
					contribute(task.skill, meta.score);
				if (measuresSpeed(id) && meta.score_version === splitVersion)
					contribute('reaction_speed', meta.speed_score);
			}
			if (
				item.completedAt &&
				(item.cycleSummary || tracker.closed) &&
				cycles.at(-1)?.number !== cycle
			) {
				let closed = item.cycleSummary ?? summary(d.day);
				const memory = closed.skills.find((s) => s.skill === 'memory');
				const nback = latest.get('memory')?.get('nback-stream');
				if (
					item.cycleSummary &&
					memory &&
					nback &&
					memory.tests.length < memory.total &&
					!memory.tests.some((t) => t.id === nback.id) &&
					JSON.parse(byId.get(nback.sessionId)?.meta ?? '{}')?.nback_version === '1'
				) {
					const tests = [...memory.tests, nback];
					const skills = closed.skills.map((s) =>
						s !== memory
							? s
							: {
									...memory,
									tests,
									score: tests.reduce((sum, t) => sum + t.score, 0) / tests.length
								}
					);
					closed = {
						...closed,
						skills,
						overall: skills.every((s) => s.tests.length === s.total && s.score !== null)
							? Math.round(
									skills.reduce((sum, s) => sum + s.score!, 0) / skills.length
								)
							: null
					};
				}
				cycles.push(closed);
				tracker.finish();
				if (closed !== item.cycleSummary) after[index] = { ...item, cycleSummary: closed };
				for (const result of closed.skills) {
					if (result.tests.length !== result.total || result.score === null) continue;
					(points[result.skill] ??= []).push({
						day: d.day,
						cycle: closed.number,
						totalTests: result.total,
						score: Math.round(result.score),
						tests: result.tests
					});
				}
			}
			return { id, cycle, title: item.title, completedAt: item.completedAt, scores };
		});
		if (after.some((item, i) => item !== d.items[i]))
			updates.push({ day: d.day, before: d.items, after });
		return { day: d.day, items };
	});
	for (const u of updates)
		await db
			.update(dailyTrainingNew)
			.set({ items: u.after })
			.where(
				and(
					eq(dailyTrainingNew.userId, userId),
					eq(dailyTrainingNew.day, u.day),
					eq(dailyTrainingNew.items, u.before)
				)
			);
	if (start && cycles.at(-1)?.number !== cycle) cycles.push(summary(null));
	else {
		const lastEnd = cycles.at(-1)?.end;
		const next = days.find((d) => (!lastEnd || d.day > lastEnd) && d.items.length);
		if (next) {
			latest.clear();
			start = next.day;
			if (lastEnd) cycle++;
			cycles.push({ ...summary(null), completed: 0 });
		}
	}
	const skills: SkillState[] = [...new Set(catalog.tasks.map((t) => t.primarySkill))].map(
		(skill) => {
			const point = cycles.at(-1)?.skills.find((s) => s.skill === skill);
			const tests = point?.tests ?? [];
			return {
				skill,
				score: point?.score == null ? null : Math.round(point.score),
				updatedAt:
					tests
						.map((t) => t.date)
						.sort()
						.at(-1) ?? null,
				sources: tests.length,
				tests
			};
		}
	);
	return {
		skills,
		cycles,
		points,
		series,
		days,
		candidates,
		sessions,
		aggregationVersion: 'cycle-daily-equal-weight-1.2'
	};
}
export async function getDailyTraining(userId: string, timezone: string, now = new Date()) {
	const day = trainingDay(now, timezone);
	const existing = await db.query.dailyTrainingNew.findFirst({
		where: (t, { eq, and }) => and(eq(t.userId, userId), eq(t.day, day))
	});
	const profile = await getCognitiveProfile(userId);
	if (!existing) {
		const prior = profile.days.filter((d) => d.day < day);
		const remaining = remainingCycle(profile.candidates, prior);
		const recent = prior.slice(-7);
		const frequency: Record<string, number> = {};
		for (const row of recent)
			for (const item of row.items) {
				const skill = profile.candidates.find((t) => t.id === item.id)?.skill ?? item.skill;
				frequency[skill] = (frequency[skill] ?? 0) + 1;
			}
		await db
			.insert(dailyTrainingNew)
			.values({
				userId,
				day,
				timezone,
				items: selectDaily(profile.skills, remaining, frequency) as DailyItem[]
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
	if (JSON.stringify(items) !== JSON.stringify(row.items))
		await db
			.update(dailyTrainingNew)
			.set({ items })
			.where(and(eq(dailyTrainingNew.id, row.id), eq(dailyTrainingNew.items, row.items)));
	const scores = items.flatMap((item) => {
		if (!item.completedAt || !measuresSpeed(item.id)) return [];
		const run = profile.sessions.find(
			(s) =>
				s.id === item.completedSessionId &&
				s.testType === (taskToSession[item.id] ?? item.id)
		);
		const m = JSON.parse(run?.meta ?? '{}');
		const value =
			m?.score_version === splitVersion ? JSON.parse(m.speed_score ?? 'null') : null;
		return typeof value === 'number' && Number.isFinite(value)
			? [{ title: item.title, value }]
			: [];
	});
	const speed = {
		score: scores.length
			? Math.round(scores.reduce((sum, s) => sum + s.value, 0) / scores.length)
			: null,
		titles: scores.map((s) => s.title)
	};
	return { speed, day: row.day, timezone: row.timezone, items, skills: profile.skills };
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
	const result = await db.transaction(async (tx) => {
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
	if (result && !result.nextTestUrl) await getCognitiveProfile(userId);
	return result;
}
