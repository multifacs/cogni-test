import { describe, it, expect } from 'vitest';
import { StreamEngine, streamTypes } from './stream';
import { AdaptiveEngine, adaptiveTypes } from './adaptive';
import { SearchEngine, searchBoard } from './search';
import { ChoiceEngine } from './choice';
import { randomFromSeed } from '$lib/exercises/protocol/generators';
import { validateStream } from './validation';
import { evaluateNBack } from '$lib/exercises/nback-stream/quality';
import { timingQuality } from './quality';
import { trainingDay, selectDaily } from './daily';
import rawWords from '../../../static/words?raw';
import { filterWords } from '$lib/words';
import { enLexicon, enLexiconVersion } from '$lib/lexicon-en';
import { paraglideMiddleware } from '$lib/paraglide/server';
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
	it('validates English word-search and memory attempts under a Russian request', async () => {
		const request = (locale: 'ru' | 'en') =>
			new Request('https://local.invalid/', {
				headers: { cookie: `PARAGLIDE_LOCALE=${locale}` }
			});
		let engine!: SearchEngine;
		let memory!: StreamEngine;
		await paraglideMiddleware(request('en'), () => {
			engine = new SearchEngine('munsterberg', 'locale-replay');
			engine.start(0);
			memory = new StreamEngine('memory', 'locale-replay');
			memory.start(0);
			return new Response();
		});
		await paraglideMiddleware(request('ru'), () => {
			engine.tick(60000);
			engine.tick(120000);
			engine.tick(180000);
			const payload = engine.payload();
			expect(payload.meta.lexiconVersion).toMatch(/^en-/);
			expect(validateStream('munsterberg', payload).results).toHaveLength(3);
			memory.tick(20000);
			memory.tick(23000);
			memory.answer(memory.stimulus!.expected, 24000);
			const memoryPayload = memory.payload();
			expect(memoryPayload.meta.lexiconVersion).toMatch(/^en-/);
			expect(validateStream('memory', memoryPayload).results).toHaveLength(1);
			return new Response();
		});
	});

	it('validates offline memory and word-search attempts from the previous dictionary', () => {
		const memory = new StreamEngine('memory', 'offline', 1, 'figures', {
			legacyMemoryWords: true
		});
		memory.start(0);
		memory.tick(20000);
		memory.tick(23000);
		memory.answer(memory.stimulus!.expected, 24000);
		expect(memory.payload().meta.lexiconVersion).toBeUndefined();
		expect(validateStream('memory', memory.payload()).results).toHaveLength(1);

		const search = new SearchEngine('munsterberg', 'offline');
		search.start(0);
		search.tick(60000);
		const payload = search.payload();
		delete payload.meta.lexiconVersion;
		payload.results[0].stimulus.board = searchBoard(
			'munsterberg',
			0,
			randomFromSeed('offline'),
			new Set(),
			false
		);
		expect(validateStream('munsterberg', payload).results).toHaveLength(1);
	});

	it('uses the pinned English memory bank for memorization and subsequent recognition', () => {
		const memory = new StreamEngine('memory', 'english-memory', 1, 'figures', {
			memoryLexiconVersion: enLexiconVersion
		});
		memory.start(0);
		const english = new Set(enLexicon);
		expect(memory.memoryWords).toHaveLength(6);
		expect(memory.memoryWords.every((word) => english.has(word))).toBe(true);
		memory.tick(20000);
		memory.tick(23000);
		for (let i = 0; i < 10; i++) {
			expect(english.has(memory.stimulus!.text)).toBe(true);
			memory.answer(memory.stimulus!.expected, 24000 + i * 1000);
		}
		expect(validateStream('memory', memory.payload()).meta.lexiconVersion).toBe(enLexiconVersion);
	});
	it('replays attempts generated from the 990-word edition', () => {
		const version = '2026-11-29';
		const memory = new StreamEngine('memory', 'edition-one', 1, 'figures', {
			memoryLexiconVersion: version
		});
		memory.start(0);
		memory.tick(20000);
		memory.tick(23000);
		memory.answer(memory.stimulus!.expected, 24000);
		expect(validateStream('memory', memory.payload()).meta.lexiconVersion).toBe(version);
		const search = new SearchEngine('munsterberg', 'edition-one');
		search.start(0);
		search.tick(60000);
		const payload = search.payload();
		payload.meta.lexiconVersion = version;
		payload.results[0].stimulus.board = searchBoard(
			'munsterberg',
			0,
			randomFromSeed('edition-one'),
			new Set(),
			version
		);
		expect(validateStream('munsterberg', payload).results).toHaveLength(1);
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
	it('introduces longer numbers only after reaching the matching difficulty', () => {
		const engine = new AdaptiveEngine('numbers', 'difficulty-seed');
		engine.start(0);
		for (let level = 1; level <= 10; level++) {
			expect(engine.level).toBe(level);
			expect(engine.sequence).toHaveLength(level + 2);
			expect(engine.sequence.filter((number) => number.length === 2)).toHaveLength(
				level >= 4 ? 1 : 0
			);
			expect(engine.sequence.filter((number) => number.length === 3)).toHaveLength(
				level >= 7 ? 1 : 0
			);
			engine.tick(engine.phaseUntil);
			engine.tick(engine.phaseUntil);
			engine.response = [...engine.sequence];
			engine.submit(engine.onset + 1000);
			engine.tick(engine.phaseUntil);
		}
		expect(engine.completed).toBe(true);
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
	it('replays both queued four-color Stroop and new six-color attempts', () => {
		for (const palette of ['four', 'six'] as const) {
			const engine = new StreamEngine('stroop', 'palette-seed', 1, 'figures', {
				stroopPalette: palette
			});
			engine.start(0);
			expect(engine.stimulus?.options).toHaveLength(palette === 'six' ? 6 : 4);
			engine.answer(engine.stimulus!.expected, 800);
			expect(validateStream('stroop', engine.payload()).results).toHaveLength(1);
		}
	});
	it('replays two- and four-direction bird flight and reverses both axes on red', () => {
		const arrows = ['←', '→', '↑', '↓'];
		const opposite = ['→', '←', '↓', '↑'];
		for (const swallowDirections of ['two', 'four'] as const) {
			const engine = new StreamEngine('swallow', 'bird-directions', 1, 'figures', {
				swallowDirections
			});
			engine.start(0);
			const presented = new Set<number>();
			for (let i = 1; i <= 30; i++) {
				const stimulus = engine.stimulus!;
				const direction = Number(stimulus.center);
				presented.add(direction);
				expect(stimulus.expected).toBe(
					stimulus.reverse ? opposite[direction] : arrows[direction]
				);
				engine.answer(stimulus.expected, i * 500);
			}
			expect(presented.size).toBe(swallowDirections === 'four' ? 4 : 2);
			expect(validateStream('swallow', engine.payload()).results).toHaveLength(30);
		}
	});
	it('draws longer words from the age-test dictionary without repeats across all three fields', () => {
		const dictionary = new Set(filterWords(rawWords).map((word) => word.trim().toLowerCase()));
		for (let seed = 0; seed < 30; seed++) {
			const previousWords = new Set<string>();
			const rng = randomFromSeed(String(seed));
			let longer = 0;
			let total = 0;
			for (let i = 0; i < 3; i++) {
				const board = searchBoard('munsterberg', i, rng, previousWords);
				expect(board.targets.length).toBeGreaterThanOrEqual([7, 9, 13][i]);
				expect(board.targets.length).toBeLessThanOrEqual([9, 13, 26][i]);
				total += board.targets.length;
				for (const target of board.targets) {
					expect(dictionary.has(target.value)).toBe(true);
					expect(target.path.map((id) => board.cells[id]).join('')).toBe(target.value);
					expect(target.value.length).toBeGreaterThanOrEqual(5);
					if (target.value.length >= 7) longer++;
				}
			}
			expect(previousWords.size).toBe(total);
			expect(longer).toBeGreaterThan(10);
		}
		const engine = new SearchEngine('munsterberg', 'legacy-dictionary', false);
		engine.start(0);
		engine.tick(60000);
		expect(validateStream('munsterberg', engine.payload()).results).toHaveLength(1);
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
			if (type === 'attention') {
				const distractor = e.board!.cells.findIndex((_, index) =>
					targets.every((path) => !path.includes(index))
				);
				e.select([distractor], (now += 1000));
				e.select(targets[0], (now += 1000));
			}
			for (const p of targets) e.select(p, (now += 1000));
		}
		const { results, meta } = validateStream(type, e.payload());
		expect(meta.score).toBe('100');
		expect(results.map((trial) => trial.stimulus.extraPresses)).toEqual(
			type === 'attention' ? [2, 2, 2] : [undefined, undefined, undefined]
		);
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

it('applies the N-back accuracy boundary for the chosen N and uses both answer classes', () => {
	const answers = Array.from({ length: 12 }, (_, i) => ({
		correct: i < 7,
		matches: i % 2 === 0,
		rt: 500
	}));
	expect(evaluateNBack(answers, 1).valid).toBe(false);
	expect(evaluateNBack(answers, 2)).toMatchObject({ valid: true, score: 58 });
	expect(evaluateNBack(answers.slice(0, 11), 2).valid).toBe(false);
	expect(
		evaluateNBack(
			answers.map((answer) => ({ ...answer, matches: true })),
			2
		).score
	).toBeNull();
	expect(
		evaluateNBack(
			answers.map((answer, i) => ({ ...answer, rt: i < 2 ? 299 : 500 })),
			2
		).valid
	).toBe(false);
});

it('replays both legacy and balanced Simon histories and treats center stimuli as neutral', () => {
	for (const simonProtocol of ['legacy', 'balanced'] as const) {
		const engine = new StreamEngine('simon', 'replay-simon', 1, 'figures', { simonProtocol });
		engine.start(0);
		expect(engine.stimulus?.position).toBe('center');
		if (simonProtocol === 'balanced') expect(engine.stimulus?.condition).toBe('Нейтральное');
		for (let answer = 1; answer <= 5; answer++)
			engine.answer(engine.stimulus!.expected, answer * 500);
		engine.tick(10000);
		expect(engine.trials).toHaveLength(5);
		engine.start(11000);
		const payload = engine.payload();
		expect(payload.meta.simonProtocol).toBe(
			simonProtocol === 'balanced' ? 'balanced' : undefined
		);
		expect(validateStream('simon', payload).results).toHaveLength(5);
	}
});

it('validates Origami replay offsets without extending response time', () => {
	const game = new ChoiceEngine('origami', 'replay-timing');
	game.start(0);
	game.open(4000);
	game.replay(5500);
	game.open(12000);
	game.answer(game.tasks[0].correctIndex, 13000);
	const payload = game.payload();
	expect(payload.results[0].stimulus).toMatchObject({ responseOpenedAt: 4000, replays: [1500] });
	expect(validateStream('origami', payload).results[0].rt).toBe(9000);
	payload.results[0].stimulus.replays = [9500];
	expect(() => validateStream('origami', payload)).toThrow('Invalid origami replay timing');
});

it('records the correct prefix and rejects further clicks after the first Corsi error', () => {
	const game = new AdaptiveEngine('corsi-block', 'first-error');
	game.start(0);
	game.tick(3000);
	game.tick(5300);
	const first = Number(game.sequence[0]);
	const wrong = (Number(game.sequence[1]) + 1) % 9;
	game.click(first, 5700);
	game.click(wrong, 6000);
	game.click(Number(game.sequence[2]), 6100);
	const payload = game.payload();
	expect(validateStream('corsi-block', payload).results[0].corsi).toEqual({
		clicks: [first, wrong],
		correctPrefix: [first],
		firstError: { position: 2, block: wrong },
		elapsedMs: 700
	});
	payload.results[0].response = JSON.stringify([String(first), String(wrong), game.sequence[2]]);
	expect(() => validateStream('corsi-block', payload)).toThrow('Invalid Corsi sequence');
});
