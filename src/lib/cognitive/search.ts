import {
	lexicon,
	lexiconVersion,
	previousLexicon,
	previousLexiconVersion,
	secondLexicon,
	secondLexiconVersion,
	isMunsterbergWord
} from '$lib/lexicon';
import legacySearchWords from './search-words-v1.json';
import { randomFromSeed, shuffle, integer } from '$lib/exercises/protocol/generators';
import type { StreamTrial, StreamPayload } from './stream';
import { clampScore } from './quality';
export const searchTypes = ['attention', 'munsterberg'] as const;
export type SearchType = (typeof searchTypes)[number];
export const isSearchType = (s: string): s is SearchType =>
	(searchTypes as readonly string[]).includes(s);
export type SearchTarget = { value: string; path: number[] };
export type SearchBoard = {
	rows: number;
	columns: number;
	cells: string[];
	targets: SearchTarget[];
};
const searchPool = (words: readonly string[]) =>
	words.filter((word) => word.length >= 5 && word.length <= 9);
const sharedWords = searchPool(lexicon).filter(isMunsterbergWord);
const secondEditionSearchWords = searchPool(secondLexicon);
const firstEditionSearchWords = searchPool(previousLexicon);
const bank = [
	'дом',
	'кот',
	'лес',
	'мир',
	'нос',
	'рот',
	'сон',
	'мак',
	'лук',
	'сок',
	'год',
	'сыр',
	'рис',
	'мяч',
	'жук',
	'чай',
	'глаз',
	'мост',
	'лист',
	'поле',
	'река',
	'рука',
	'нога',
	'окно',
	'мама',
	'папа',
	'море',
	'небо',
	'гора',
	'стол',
	'стул',
	'ваза',
	'роза',
	'рыба',
	'птица',
	'трава',
	'книга',
	'лампа',
	'лодка',
	'город'
];
function sharedWordBoard(
	index: number,
	rng: () => number,
	usedWords: Set<string>,
	pool: readonly string[]
): SearchBoard {
	const rows = [9, 11, 15][index];
	const columns = [11, 13, 15][index];
	const count = integer(rng, [7, 9, 13][index], [9, 13, 26][index]);
	const alphabet = 'абвгдеёжзийклмнопрстуфхцчшщъыьэюя';
	const cells = Array.from(
		{ length: rows * columns },
		() => alphabet[integer(rng, 0, alphabet.length - 1)]
	);
	const targets: SearchTarget[] = [];
	const available = shuffle(
		pool.filter((word) => !usedWords.has(word)),
		rng
	);
	const rowOrder = shuffle(
		Array.from({ length: rows }, (_, row) => row),
		rng
	);

	for (const [i, row] of rowOrder.entries()) {
		const needed = Math.ceil((count - targets.length) / (rows - i));
		if (needed === 0) break;

		const chosen: string[] = [];
		let remaining = columns;
		for (let j = 0; j < needed; j++) {
			const slots = needed - j;
			const maxLength = Math.min(
				9,
				Math.floor((remaining - slots + 1) / slots) + (slots > 1 ? 1 : 0)
			);
			const preferred = Math.max(5, maxLength - 2);
			let wordIndex = available.findIndex(
				(word) => word.length >= preferred && word.length <= maxLength
			);
			if (wordIndex < 0) wordIndex = available.findIndex((word) => word.length <= maxLength);
			if (wordIndex < 0) throw new Error('Not enough words from the shared dictionary');
			const [word] = available.splice(wordIndex, 1);
			chosen.push(word);
			remaining -= word.length + 1;
		}

		let spare = remaining + 1;
		let column = 0;
		for (const word of chosen) {
			const gap = integer(rng, 0, spare);
			spare -= gap;
			column += gap;
			const path = Array.from(
				{ length: word.length },
				(_, offset) => row * columns + column + offset
			);
			path.forEach((id, offset) => (cells[id] = word[offset]));
			targets.push({ value: word, path });
			usedWords.add(word);
			column += word.length + 1;
		}
	}
	return { rows, columns, cells, targets };
}

export function searchBoard(
	type: SearchType,
	index: number,
	rng: () => number,
	usedWords?: Set<string>,
	dictionaryVersion: string | false = lexiconVersion
): SearchBoard {
	if (type === 'attention') {
		const size = [20, 30, 40][index],
			count = [3, 5, 7][index];
		const numbers = shuffle(
			Array.from({ length: 999 }, (_, i) => String(i + 1)),
			rng
		).slice(0, size);
		return {
			rows: size / 5,
			columns: 5,
			cells: numbers,
			targets: shuffle(
				numbers.map((value, id) => ({ value, path: [id] })),
				rng
			).slice(0, count)
		};
	}
	if (usedWords)
		return sharedWordBoard(
			index,
			rng,
			usedWords,
			dictionaryVersion === false
				? legacySearchWords
				: dictionaryVersion === previousLexiconVersion
					? firstEditionSearchWords
					: dictionaryVersion === secondLexiconVersion
						? secondEditionSearchWords
						: sharedWords
		);
	const rows = [9, 11, 15][index],
		columns = [11, 13, 15][index];
	const count = integer(rng, [7, 9, 13][index], [9, 13, 26][index]);
	const cells = Array.from(
		{ length: rows * columns },
		() => 'абвгдежзиклмнопрстуфхцчшэюя'[integer(rng, 0, 25)] ?? 'а'
	);
	const targets: SearchTarget[] = [];
	const available = shuffle(bank, rng);
	const perRow = index + 1;
	const rowOrder = shuffle(
		Array.from({ length: rows }, (_, i) => i),
		rng
	);
	for (const row of rowOrder) {
		const left = count - targets.length;
		if (!left) break;
		const needed = Math.min(
			perRow,
			left,
			Math.max(1, Math.ceil(left / (rows - rowOrder.indexOf(row))))
		);
		let offset = 0;
		for (let j = 0; j < needed; j++) {
			const maxLength = Math.floor((columns - offset - (needed - j - 1)) / (needed - j));
			const word = available.find((w) => w.length <= maxLength);
			if (!word) break;
			available.splice(available.indexOf(word), 1);
			const room = columns - offset - word.length - (needed - j - 1) * 4;
			const gap = room > 0 ? integer(rng, 0, room) : 0;
			offset += gap;
			const path = Array.from({ length: word.length }, (_, i) => row * columns + offset + i);
			path.forEach((id, i) => (cells[id] = word[i]));
			targets.push({ value: word, path });
			offset += word.length + 1;
		}
	}
	if (targets.length !== count) return searchBoard(type, index, rng);
	return { rows, columns, cells, targets };
}
export class SearchEngine {
	board: SearchBoard | null = null;
	index = 0;
	trials: StreamTrial[] = [];
	found: { target: number; time: number }[] = [];
	onset = 0;
	deadline = 0;
	completed = false;
	phase: 'ready' | 'answer' | 'finished' = 'ready';
	private rng: () => number;
	private extraPresses = 0;
	private usedWords = new Set<string>();
	constructor(
		public type: SearchType,
		public seed: string = crypto.randomUUID(),
		private useSharedWords = true
	) {
		this.rng = randomFromSeed(seed);
	}
	start(now: number) {
		if (this.phase === 'ready') this.next(now);
	}
	private next(now: number) {
		this.board = searchBoard(
			this.type,
			this.index,
			this.rng,
			this.type === 'munsterberg' && this.useSharedWords ? this.usedWords : undefined
		);
		this.found = [];
		this.extraPresses = 0;
		this.onset = now;
		this.deadline = now + 60000;
		this.phase = 'answer';
	}
	select(path: number[], now: number) {
		if (this.phase !== 'answer') return;
		if (now >= this.deadline) {
			this.tick(now);
			return;
		}
		const index = this.board!.targets.findIndex(
			(t) => JSON.stringify(t.path) === JSON.stringify(path)
		);
		if (index < 0 || this.found.some((f) => f.target === index)) {
			if (this.type === 'attention') this.extraPresses++;
			return;
		}
		this.found.push({ target: index, time: now - this.onset });
		if (this.found.length === this.board!.targets.length) this.close(now);
	}
	tick(now: number) {
		if (this.phase === 'answer' && now >= this.deadline) this.close(this.deadline);
	}
	private close(now: number) {
		this.trials.push({
			trial: this.index + 1,
			part: 1,
			stimulus: {
				text: `Поле ${this.index + 1}`,
				options: [],
				expected: '',
				rule: this.type,
				board: structuredClone(this.board),
				...(this.type === 'attention' && { extraPresses: this.extraPresses })
			},
			response: JSON.stringify(this.found),
			rt: now - this.onset,
			correct: this.found.length === this.board!.targets.length,
			timeout: false,
			deadline: 60000
		});
		this.index++;
		if (this.index === 3) {
			this.phase = 'finished';
			this.completed = true;
		} else this.next(now);
	}
	payload(): StreamPayload {
		return {
			results: structuredClone(this.trials),
			meta: {
				finished_at: new Date().toISOString(),
				catalog_version: '1',
				...(this.type === 'munsterberg' &&
					this.useSharedWords && { wordSource: 'shared' as const, lexiconVersion }),
				task: this.type,
				seed: this.seed,
				completed: String(this.completed),
				parts: '[]',
				n: '1',
				material: 'figures'
			}
		};
	}
}
export function evaluateSearch(type: SearchType, trials: StreamTrial[], completed: boolean) {
	const ratios = trials.map((t) => {
		const b = t.stimulus.board as SearchBoard;
		const found = JSON.parse(t.response ?? '[]') as { target: number }[];
		return found.length / b.targets.length;
	});
	const invalidReason =
		!completed || trials.length !== 3
			? 'Пройдены не все три поля.'
			: ratios[0] >= (type === 'attention' ? 2 / 3 : 0.5)
				? null
				: type === 'attention'
					? 'На первом поле найдено меньше двух третей целей.'
					: 'На первом поле найдено меньше половины слов.';
	const valid = invalidReason === null;
	return {
		valid,
		invalidReason,
		score: valid ? clampScore((100 * ratios.reduce((a, b) => a + b, 0)) / 3) : null
	};
}
