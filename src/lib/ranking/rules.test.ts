import { describe, expect, it } from 'vitest';
import {
	calculateRewards,
	nextLeague,
	orderStandings,
	sumXp,
	virtualStandings,
	weekStart,
	XP,
	type Training
} from './rules';

function training(day: string, id: string, score = 50, dailyGoalCompleted = false): Training {
	return {
		sessionId: id,
		exerciseType: 'math',
		score,
		completedAt: day + 'T10:00:00Z',
		dailyGoalCompleted
	};
}

describe('ranking rules', () => {
	it('awards a first exercise, improvements and one daily completion per calendar day', () => {
		const rows = [
			training('2026-12-21', 'a', 50),
			training('2026-12-21', 'b', 70, true),
			training('2026-12-21', 'c', 60, true)
		];
		const { rewards, dailyDone } = calculateRewards(rows, '2026-12-21');
		expect(sumXp(rewards)).toBe(3 * XP.exercise + XP.first + XP.record + XP.daily);
		expect(dailyDone).toBe(true);
		expect(sumXp(rewards, '2026-12-22')).toBe(0);
	});

	it('awards three- and seven-day streaks once and preserves lifetime XP across Mondays', () => {
		const rows = Array.from({ length: 7 }, (_, index) =>
			training(`2026-12-${18 + index}`, String(index))
		);
		const result = calculateRewards(rows, '2026-12-24');
		expect(result.streak).toBe(7);
		expect(result.rewards.filter((reward) => reward.kind === 'streak3')).toHaveLength(1);
		expect(result.rewards.filter((reward) => reward.kind === 'streak7')).toHaveLength(1);
		expect(sumXp(result.rewards, '2026-12-21')).toBe(4 * XP.exercise + XP.streak7);
		expect(calculateRewards(rows, '2026-12-26').streak).toBe(0);
	});

	it('starts a new league week on Monday UTC and bounds promotion/demotion', () => {
		expect(weekStart(new Date('2026-12-20T23:59:59Z'))).toBe('2026-12-14');
		expect(weekStart(new Date('2026-12-21T00:00:00Z'))).toBe('2026-12-21');
		expect(nextLeague(0, 1)).toBe(1);
		expect(nextLeague(4, 1)).toBe(4);
		expect(nextLeague(3, 12)).toBe(3);
		expect(nextLeague(3, 16)).toBe(2);
		expect(nextLeague(0, 20)).toBe(0);
	});

	it('fills exactly 20 slots, with monotonic deterministic virtual XP and stable tie ordering', () => {
		const first = virtualStandings('2026-12-21', 0, 0, 2, new Date('2026-12-21T00:00:00Z'));
		const last = virtualStandings('2026-12-21', 0, 0, 2, new Date('2026-12-28T00:00:00Z'));
		expect(first).toHaveLength(18);
		expect(first.every((row) => row.virtual && row.points === 0)).toBe(true);
		expect(last.some((row) => row.points > 0)).toBe(true);
		expect(last).toEqual(
			virtualStandings('2026-12-21', 0, 0, 2, new Date('2026-12-28T00:00:00Z'))
		);
		expect(last.every((row, index) => row.points >= first[index].points)).toBe(true);
		expect(orderStandings(first)).toEqual(orderStandings(first.reverse()));
	});
});
