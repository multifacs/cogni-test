import { describe, it, expect } from 'vitest';
import { StreamEngine, streamTypes } from './stream';
import { AdaptiveEngine, adaptiveTypes } from './adaptive';
import { SearchEngine, searchBoard } from './search';
import { ChoiceEngine } from './choice';
import { randomFromSeed } from '$lib/exercises/protocol/generators';
import { validateStream } from './validation';
import { timingQuality } from './quality';
import { trainingDay, selectDaily } from './daily';
describe('catalog protocols', () => {
	it.each(streamTypes)('validates seeded %s responses', (type) => {
		const e = new StreamEngine(type, 'seed');
		let now = 0;
		e.start(now);
		if (type === 'memory') {
			e.tick(20000);
			e.tick((now = 23000));
		}
		while (e.phase !== 'finished') {
			if (e.phase === 'intro') e.start(now);
			if (e.phase === 'answer') {
				now += 700;
				e.answer(e.stimulus!.expected, now);
				if (type !== 'memory' && now + 700 >= e.deadline) e.tick((now = e.deadline));
			}
		}
		const p = validateStream(type, e.payload());
		expect(p.meta.eligible_for_profile).toBe('true');
		expect(Number(p.meta.score)).toBeGreaterThan(0);
	});
	it.each(adaptiveTypes)('preserves and verifies adaptive %s answers', (type) => {
		const e = new AdaptiveEngine(type, 'seed');
		e.start(0);
		while (e.phase !== 'finished') {
			if (e.phase === 'show' || e.phase === 'countdown' || e.phase === 'feedback')
				e.tick(e.phaseUntil);
			else if (e.phase === 'answer') {
				e.response = [...e.sequence];
				e.submit(e.onset + 1000);
			}
		}
		expect(e.trials).toHaveLength(10);
		expect(validateStream(type, e.payload()).meta.score).toBe('100');
	});
	it('ignores unfinished stream stimuli and excludes context from answers', () => {
		const e = new StreamEngine('nback-stream', 'seed', 3, 'emoji');
		e.start(0);
		for (let i = 0; i < 3; i++) e.answer(e.stimulus!.expected, 500 * (i + 1));
		expect(e.trials).toHaveLength(0);
		e.tick(60000);
		expect(e.trials).toHaveLength(0);
	});
	it('retains partial input on an adaptive deadline without increasing length', () => {
		const e = new AdaptiveEngine('numbers', 'seed');
		e.start(0);
		e.tick(10000);
		e.tick(13000);
		e.response = ['1', '', ''];
		e.tick(43000);
		expect(e.trials[0].response).toBe('["1","",""]');
		expect(e.trials[0].rt).toBeNull();
		expect(e.length).toBe(3);
	});
	it('generates bounded word fields across seeds', () => {
		for (let seed = 0; seed < 30; seed++)
			for (let i = 0; i < 3; i++) {
				const b = searchBoard('munsterberg', i, randomFromSeed(String(seed)));
				expect(b.targets.length).toBeGreaterThanOrEqual([7, 9, 13][i]);
				expect(b.targets.length).toBeLessThanOrEqual([9, 13, 26][i]);
				for (const t of b.targets)
					expect(t.path.map((id) => b.cells[id]).join('')).toBe(t.value);
			}
	});
	it.each(['attention', 'munsterberg'] as const)('verifies all search fields for %s', (type) => {
		const e = new SearchEngine(type, 'seed');
		let now = 0;
		e.start(now);
		while (e.phase !== 'finished') {
			const targets = e.board!.targets.map((t) => t.path);
			for (const p of targets) e.select(p, (now += 1000));
		}
		expect(validateStream(type, e.payload()).meta.score).toBe('100');
	});
	it.each(['rotation', 'raven-matrices', 'origami'] as const)(
		'balances and validates %s',
		(type) => {
			const e = new ChoiceEngine(type, 'seed');
			let now = 0;
			e.start(now);
			expect(
				[1, 2, 3].map((n) => e.tasks.filter((t) => t.level === n).length).sort()
			).toEqual([3, 3, 4]);
			while (e.phase !== 'finished') {
				if (e.phase === 'animation') e.open(now);
				e.answer(e.tasks[e.index].correctIndex, (now += 1000));
				e.tick((now += 500));
			}
			expect(validateStream(type, e.payload()).meta.score).toBe('100');
		}
	);
});
describe('scoring boundaries and daily selection', () => {
	it('uses strict 85% timing threshold and distinguishes missing responses', () => {
		expect(timingQuality(Array(17).fill(300).concat([100, 100, 100]))).toBe(false);
		expect(timingQuality([])).toBe(false);
		expect(timingQuality(Array(18).fill(300).concat([100, 100]))).toBe(true);
	});
	it('rolls days at local 06:00 across DST', () => {
		expect(trainingDay(new Date('2026-11-26T02:59:59Z'), 'Europe/Moscow')).toBe('2026-11-25');
		expect(trainingDay(new Date('2026-11-26T03:00:00Z'), 'Europe/Moscow')).toBe('2026-11-26');
		expect(trainingDay(new Date('2026-03-29T03:59:00Z'), 'Europe/Berlin')).toBe('2026-03-28');
		expect(trainingDay(new Date('2026-03-29T04:00:00Z'), 'Europe/Berlin')).toBe('2026-03-29');
	});
	it('keeps zero scores as measured, selects six unique tasks and covers fresh skills', () => {
		const skills = Array.from({ length: 6 }, (_, i) => ({
			skill: String(i),
			score: i === 0 ? 0 : null,
			updatedAt: i === 0 ? '2026-01-01' : null
		}));
		const candidates = skills.map((s) => ({
			id: s.skill,
			section: 'exercises',
			title: s.skill,
			skill: s.skill,
			lastPlayed: null
		}));
		const chosen = selectDaily(skills, candidates);
		expect(chosen).toHaveLength(6);
		expect(new Set(chosen.map((t) => t.id)).size).toBe(6);
		expect(chosen[0].reason).toBe('Низкий скор');
		expect(chosen.slice(1).every((t) => t.reason === 'Первый замер')).toBe(true);
	});
});
