export const LEAGUE_COUNT = 5;
export const GROUP_SIZE = 20;
export const PROMOTION_COUNT = 5;
export const DEMOTION_START = 16;
export const XP = {
	exercise: 10,
	first: 20,
	record: 15,
	daily: 30,
	streak3: 50,
	streak7: 100
} as const;

export type RewardKind = keyof typeof XP;
export type Training = {
	sessionId: string;
	exerciseType: string;
	completedAt: string;
	score: number | null;
	dailyGoalCompleted: boolean;
};

export type Reward = { kind: RewardKind; day: string; points: number };
export type Standing = { id: string; virtual: boolean; points: number };

export function utcDay(date: Date): string {
	return date.toISOString().slice(0, 10);
}

export function shiftDay(day: string, offset: number): string {
	const date = new Date(day + 'T00:00:00Z');
	date.setUTCDate(date.getUTCDate() + offset);
	return utcDay(date);
}

export function weekStart(date: Date): string {
	return shiftDay(utcDay(date), -((date.getUTCDay() + 6) % 7));
}

export function calculateRewards(trainings: Training[], today: string) {
	const rewards: Reward[] = [];
	const best = new Map<string, number | null>();
	const dailyGoals = new Set<string>();
	const days = new Set<string>();
	const ordered = [...trainings].sort(
		(a, b) =>
			a.completedAt.localeCompare(b.completedAt) || a.sessionId.localeCompare(b.sessionId)
	);
	const add = (kind: RewardKind, day: string) => rewards.push({ kind, day, points: XP[kind] });
	for (const training of ordered) {
		const day = training.completedAt.slice(0, 10);
		if (day > today) continue;
		days.add(day);
		add('exercise', day);
		if (!best.has(training.exerciseType)) {
			add('first', day);
			best.set(training.exerciseType, training.score);
		} else if (training.score !== null) {
			const previous = best.get(training.exerciseType);
			if (previous !== null && previous !== undefined && training.score > previous)
				add('record', day);
			if (previous === null || previous === undefined || training.score > previous)
				best.set(training.exerciseType, training.score);
		}
		if (training.dailyGoalCompleted && !dailyGoals.has(day)) {
			dailyGoals.add(day);
			add('daily', day);
		}
	}
	let streak = 0;
	let longestStreak = 0;
	let previousDay = '';
	for (const day of days) {
		streak = previousDay && shiftDay(previousDay, 1) === day ? streak + 1 : 1;
		longestStreak = Math.max(streak, longestStreak);
		if (streak === 3) add('streak3', day);
		if (streak === 7) add('streak7', day);
		previousDay = day;
	}
	if (previousDay !== today && previousDay !== shiftDay(today, -1)) streak = 0;
	return {
		rewards,
		streak,
		longestStreak,
		exerciseCount: ordered.filter((t) => t.completedAt.slice(0, 10) <= today).length,
		dailyDone: dailyGoals.has(today)
	};
}

export function sumXp(rewards: Reward[], from?: string, until?: string): number {
	return rewards.reduce(
		(total, reward) =>
			total +
			((!from || reward.day >= from) && (!until || reward.day < until) ? reward.points : 0),
		0
	);
}

export function nextLeague(league: number, position: number): number {
	if (position <= PROMOTION_COUNT) return Math.min(LEAGUE_COUNT - 1, league + 1);
	if (position >= DEMOTION_START) return Math.max(0, league - 1);
	return league;
}

function hash(input: string): number {
	let value = 2166136261;
	for (const char of input) value = Math.imul(value ^ char.charCodeAt(0), 16777619);
	return value >>> 0;
}

export function anonymousNumber(id: string): string {
	return String(hash(id) % 100000).padStart(5, '0');
}

/** Virtual results are reproducible for a group at any point in the week. */
export function virtualStandings(
	week: string,
	league: number,
	group: number,
	realCount: number,
	now: Date
): Standing[] {
	const start = Date.parse(week + 'T00:00:00Z');
	const elapsedHours = Math.max(0, Math.min(168, (now.getTime() - start) / 3600000));
	return Array.from({ length: Math.max(0, GROUP_SIZE - realCount) }, (_, index) => {
		const id = `virtual-${week}-${league}-${group}-${index}`;
		const seed = hash(id);
		const activity = [1, 2, 3, 5][seed % 4] + league;
		let points = 0;
		for (let day = 0; day < 7; day++) {
			if (hash(id + day) % 7 < 2) continue;
			for (let run = 0; run < activity; run++) {
				const hour = day * 24 + 7 + (hash(id + day + ':' + run) % 15);
				if (hour <= elapsedHours) points += XP.exercise;
			}
		}
		return { id, virtual: true, points };
	});
}

export function orderStandings(entries: Standing[]) {
	return [...entries].sort(
		(a, b) => b.points - a.points || hash(a.id) - hash(b.id) || a.id.localeCompare(b.id)
	);
}
