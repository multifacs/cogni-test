import { measuresSpeed, splitMetrics } from './speed';
import {
	lexicon,
	lexiconVersion,
	previousLexicon,
	previousLexiconVersion,
	secondLexicon,
	secondLexiconVersion
} from '$lib/lexicon';
import { enLexicon, enLexiconVersion } from '$lib/lexicon-en';
import { getLocale } from '$lib/paraglide/runtime';
import {
	BLOCK_DURATIONS_MS,
	createTrialSource,
	type SimonTrialSource
} from '$lib/exercises/simon/logic/engine';
import type { SimonBlock } from '$lib/exercises/simon/types';
import { evaluateNBack } from '$lib/exercises/nback-stream/quality';
import { randomFromSeed, integer, shuffle } from '$lib/exercises/protocol/generators';
import { stroopColors } from './stroop-colors';
import { timingInvalidReason } from './quality';
export const streamTypes = [
	'stroop',
	'math',
	'swallow',
	'numericStroop',
	'flanker',
	'simon',
	'nback-stream',
	'memory'
] as const;
export type StreamType = (typeof streamTypes)[number];
export const isStreamType = (s: string): s is StreamType =>
	(streamTypes as readonly string[]).includes(s);
export type StreamStimulus = {
	text: string;
	options: string[];
	expected: string;
	color?: string;
	position?: string;
	sizes?: number[];
	rule: string;
	condition?: string;
	truth?: boolean;
	word?: string;
	context?: boolean;
	material?: string;
	n?: number;
	sequenceIndex?: number;
	[key: string]: unknown;
};
export type StreamTrial = {
	trial: number;
	part: number;
	stimulus: StreamStimulus;
	response: string | null;
	rt: number | null;
	correct: boolean;
	timeout: boolean;
	deadline: number;
	corsi?: {
		clicks: number[];
		correctPrefix: number[];
		firstError: { position: number; block: number } | null;
		elapsedMs: number;
	};
};
export type StreamPayload = {
	results: StreamTrial[];
	meta: {
		catalog_version: string;
		task: string;
		seed: string;
		completed: string;
		parts: string;
		n: string;
		material: string;
		score?: string;
		input_mode?: string;
		score_version?: string;
		speed_score?: string;
		skill_reason?: string;
		speed_reason?: string;
		eligible_for_profile?: string;
		history?: string;
		finished_at?: string;
		memoryWords?: string;
		stroopPalette?: 'six';
		swallowDirections?: 'four';
		simonProtocol?: 'balanced';
		origamiProtocol?:
			| 'two-punctures'
			| 'uniform-fold'
			| 'deepest-puncture'
			| 'three-layer-puncture'
			| 'puncture-clearance';
		wordSource?: 'shared';
		lexiconVersion?: string;
	};
};
const colors = ['красный', 'синий', 'зелёный', 'жёлтый'];
const css = ['#dc2626', '#2563eb', '#16a34a', '#ca8a04'];
const arrows = ['←', '→', '↑', '↓'];
const oppositeArrows = ['→', '←', '↓', '↑'];
type StreamVariants = {
	legacyMemoryWords?: boolean;
	memoryLexiconVersion?: string;
	stroopPalette?: 'four' | 'six';
	swallowDirections?: 'two' | 'four';
	simonProtocol?: 'legacy' | 'balanced';
	simonSource?: SimonTrialSource;
};
const memoryPool = (words: readonly string[]) =>
	words.filter((word) => word.length >= 3 && word.length <= 9);
const memoryWords = memoryPool(lexicon);
const secondEditionMemoryWords = memoryPool(secondLexicon);
const firstEditionMemoryWords = memoryPool(previousLexicon);
// i18n (Фаза 3.1): EN-пул памяти — единая версия, без русских editions.
const enMemoryWords = memoryPool(enLexicon);
function activeMemoryVersion(): string {
	return getLocale() === 'en' ? enLexiconVersion : lexiconVersion;
}
const legacyMemoryWords = [
	'берёза',
	'ракета',
	'дорога',
	'машина',
	'яблоко',
	'зеркало',
	'лампа',
	'мост',
	'облако',
	'письмо',
	'ветер',
	'молоко',
	'стакан',
	'озеро',
	'картина',
	'лодка',
	'кукла',
	'город',
	'солнце',
	'книга'
];
export function generateStream(
	type: StreamType,
	part: number,
	rng: () => number,
	history: StreamStimulus[] = [],
	n = 1,
	material = 'figures',
	memoryWords: string[] = [],
	memoryPlan: string[] = [],
	variants: StreamVariants = {}
): StreamStimulus {
	const pick = (max: number) => integer(rng, 0, max - 1);
	if (type === 'math') {
		const op = pick(3);
		const a = integer(rng, 1, 9);
		const maxB = op === 1 ? a : 9;
		const b = integer(rng, 1, maxB);
		const truth = pick(2) === 1;
		const actual = op === 0 ? a + b : op === 1 ? a - b : a * b;
		const offset = truth ? 0 : integer(rng, 1, 9);
		const result = actual + (offset <= actual && pick(2) ? -offset : offset);
		return {
			text: `${a} ${['+', '−', '×'][op]} ${b} = ${result}`,
			options: ['Да', 'Нет'],
			expected: truth ? 'Да' : 'Нет',
			rule: 'Равенство верно?',
			truth,
			operation: ['+', '−', '×'][op],
			difficulty: op + 1,
			a,
			b,
			result
		};
	}
	if (type === 'stroop') {
		const names =
			variants.stroopPalette !== 'four' ? stroopColors.map((choice) => choice.name) : colors;
		const inkColors =
			variants.stroopPalette !== 'four' ? stroopColors.map((choice) => choice.color) : css;
		const ink = pick(names.length),
			word = part === 1 ? ink : pick(names.length);
		return {
			text: names[word],
			color: inkColors[ink],
			options: names,
			expected: names[part === 2 ? word : ink],
			rule: part === 2 ? 'Выберите значение слова' : 'Выберите цвет надписи',
			word: names[word],
			ink: names[ink],
			condition: ink === word ? 'Согласованный' : 'Конфликтный'
		};
	}
	if (type === 'numericStroop') {
		const nums = shuffle([1, 2, 3, 4, 5, 6, 7, 8, 9], rng).slice(0, 2),
			large = pick(2),
			numeric = pick(2) === 1;
		const expected = numeric ? (nums[0] > nums[1] ? 0 : 1) : large;
		return {
			text: nums.join(' · '),
			options: nums.map(String),
			expected: String(nums[expected]),
			sizes: nums.map((_, i) => (i === large ? 72 : 36)),
			color: numeric ? '#dcfce7' : '#fef9c3',
			rule: numeric ? 'Большее по значению' : 'Визуально более крупное',
			numbers: nums,
			large,
			condition: nums[large] > nums[1 - large] ? 'Согласованная' : 'Конфликтная'
		};
	}
	if (type === 'swallow' || type === 'flanker') {
		const directions = type === 'swallow' && variants.swallowDirections !== 'two' ? 4 : 2;
		const center = pick(directions),
			side = pick(2),
			reverse = pick(2) === 1;
		return {
			text:
				type === 'swallow'
					? `🐦 ${arrows[center]}`
					: `${arrows[side]} ${arrows[side]} ${arrows[center]} ${arrows[side]} ${arrows[side]}`,
			options: arrows.slice(0, directions),
			expected:
				type === 'swallow' && reverse
					? oppositeArrows[center]
					: arrows[type === 'flanker' && reverse ? side : center],
			color: reverse ? '#dc2626' : '#2563eb',
			rule:
				type === 'swallow'
					? reverse
						? 'Откуда прилетела'
						: 'Куда летит'
					: reverse
						? 'Направление боковых стрелок'
						: 'Направление центральной стрелки',
			center,
			side,
			reverse,
			condition: center === side ? 'Согласованный' : 'Конфликтный'
		};
	}
	if (type === 'simon') {
		if (variants.simonSource) {
			const trial = variants.simonSource.next(part as SimonBlock);
			const index = ['red', 'blue', 'green', 'yellow'].indexOf(trial.color);
			return {
				text: '●',
				color: css[index],
				options: arrows.slice(0, part === 3 ? 4 : 2),
				expected: arrows[index],
				position: trial.position,
				rule: 'Отвечайте стрелкой по цвету кружка',
				colorIndex: index,
				condition:
					trial.congruency === 'neutral'
						? 'Нейтральное'
						: trial.congruency === 'congruent'
							? 'Совместимое'
							: 'Несовместимое'
			};
		}
		const index = pick(part === 3 ? 4 : 2),
			position =
				part === 1 ? 'center' : ['left', 'right', 'up', 'down'][pick(part === 3 ? 4 : 2)];
		return {
			text: '●',
			color: css[index],
			options: arrows.slice(0, part === 3 ? 4 : 2),
			expected: arrows[index],
			position,
			rule: 'По цвету: красный ←, синий →, зелёный ↑, жёлтый ↓',
			colorIndex: index,
			condition:
				position === ['left', 'right', 'up', 'down'][index]
					? 'Совместимый'
					: 'Несовместимый'
		};
	}
	if (type === 'memory') {
		const word = memoryPlan[history.length];
		const truth = memoryWords.includes(word);
		return {
			text: word,
			options: ['Было', 'Не было'],
			expected: truth ? 'Было' : 'Не было',
			rule: 'Было ли слово в списке?',
			truth,
			word
		};
	}
	const pool =
		material === 'emoji'
			? ['😀', '🐱', '🌻', '🚀', '🍎', '🎈']
			: material === 'numbers'
				? ['1', '2', '3', '4', '5', '6']
				: ['●', '■', '▲', '◆', '★', '✚'];
	const context = history.length < n;
	const reference = history.at(-n)?.text;
	const text = !context && pick(2) === 1 ? reference! : pool[pick(pool.length)];
	const truth = !context && reference === text;
	return {
		text,
		options: context ? ['Запомнил. Следующая'] : ['Совпадает', 'Не совпадает'],
		expected: context ? 'Запомнил. Следующая' : truth ? 'Совпадает' : 'Не совпадает',
		rule: `${n}-back · ${material === 'emoji' ? 'Эмодзи' : material === 'numbers' ? 'Числа' : 'Фигуры'}`,
		truth,
		context,
		material,
		n,
		sequenceIndex: history.length + 1
	};
}
export class StreamEngine {
	phase: 'intro' | 'memorize' | 'countdown' | 'answer' | 'finished' = 'intro';
	part = 1;
	trials: StreamTrial[] = [];
	history: StreamStimulus[] = [];
	stimulus: StreamStimulus | null = null;
	deadline = 0;
	onset = 0;
	phaseUntil = 0;
	completed = false;
	durations: number[];
	memoryWords: string[] = [];
	memoryPlan: string[] = [];
	private rng: () => number;
	constructor(
		public type: StreamType,
		public seed: string = crypto.randomUUID(),
		public n = 1,
		public material = 'figures',
		private variants: StreamVariants = {}
	) {
		this.rng = randomFromSeed(seed);
		if (type === 'simon' && variants.simonProtocol !== 'legacy')
			this.variants = { ...variants, simonSource: createTrialSource(this.rng) };
		this.durations =
			type === 'stroop'
				? [10000, 60000, 60000]
				: type === 'simon'
					? Object.values(BLOCK_DURATIONS_MS)
					: [60000];
	}
	private memoryVersion?: string;

	start(now: number) {
		if (this.phase !== 'intro') return;
		if (this.type === 'memory') {
			// i18n: пул выбирается по локали в момент генерации; русские editions
			// работают для replay-сессий через variants.memoryLexiconVersion.
			this.memoryVersion = this.variants.memoryLexiconVersion ?? activeMemoryVersion();
			let pool: string[];
			if (this.variants.legacyMemoryWords) pool = legacyMemoryWords;
			else if (this.variants.memoryLexiconVersion === previousLexiconVersion)
				pool = firstEditionMemoryWords;
			else if (this.variants.memoryLexiconVersion === secondLexiconVersion)
				pool = secondEditionMemoryWords;
			else pool = this.memoryVersion === enLexiconVersion ? enMemoryWords : memoryWords;
			const selected = shuffle(pool, this.rng);
			this.memoryWords = selected.slice(0, 6);
			this.memoryPlan = shuffle(
				[...this.memoryWords.slice(0, 5), ...selected.slice(6, 11)],
				this.rng
			);
			this.phase = 'memorize';
			this.phaseUntil = now + 20000;
			return;
		}
		this.deadline = now + this.durations[this.part - 1];
		this.phase = 'answer';
		this.next(now);
	}
	private next(now: number) {
		this.stimulus = generateStream(
			this.type,
			this.part,
			this.rng,
			this.history,
			this.n,
			this.material,
			this.memoryWords,
			this.memoryPlan,
			this.variants
		);
		this.stimulus.historyIndex = this.history.length;
		this.stimulus.part = this.part;
		this.history.push(this.stimulus);
		this.onset = now;
		if (this.type === 'memory') this.deadline = now + 5000;
	}
	tick(now: number) {
		if (this.phase === 'memorize' && now >= this.phaseUntil) {
			this.phase = 'countdown';
			this.phaseUntil = now + 3000;
		} else if (this.phase === 'countdown' && now >= this.phaseUntil) {
			this.phase = 'answer';
			this.next(now);
		} else if (this.phase === 'answer' && now >= this.deadline) {
			if (this.type === 'memory') {
				this.record(null, null, true);
				if (this.trials.length === 10) this.finish();
				else this.next(now);
			} else {
				this.stimulus = null;
				if (this.part < this.durations.length) {
					this.part++;
					this.phase = 'intro';
				} else this.finish();
			}
		}
	}
	answer(response: string, now: number) {
		if (this.phase !== 'answer' || !this.stimulus) return;
		if (now >= this.deadline) {
			this.tick(now);
			return;
		}
		if (!this.stimulus.options.includes(response)) return;
		if (!this.stimulus.context) this.record(response, now - this.onset, false);
		if (this.type === 'memory' && this.trials.length === 10) this.finish();
		else this.next(now);
	}
	private record(response: string | null, rt: number | null, timeout: boolean) {
		this.trials.push({
			trial: this.trials.length + 1,
			part: this.part,
			stimulus: { ...this.stimulus! },
			response,
			rt,
			correct: !timeout && response === this.stimulus!.expected,
			timeout,
			deadline: this.type === 'memory' ? 5000 : this.durations[this.part - 1]
		});
	}
	private finish() {
		this.phase = 'finished';
		this.completed = true;
		this.stimulus = null;
	}
	abort() {
		this.phase = 'finished';
		this.completed = false;
		this.stimulus = null;
	}
	payload(): StreamPayload {
		return {
			results: structuredClone(this.trials),
			meta: {
				finished_at: new Date().toISOString(),
				catalog_version: '1',
				...(this.type === 'memory' &&
					!this.variants.legacyMemoryWords && {
						lexiconVersion: this.memoryVersion ?? this.variants.memoryLexiconVersion ?? activeMemoryVersion()
					}),
				...(this.type === 'stroop' &&
					this.variants.stroopPalette !== 'four' && { stroopPalette: 'six' as const }),
				...(this.type === 'swallow' &&
					this.variants.swallowDirections !== 'two' && {
						swallowDirections: 'four' as const
					}),
				...(this.type === 'simon' &&
					this.variants.simonSource && { simonProtocol: 'balanced' as const }),
				task: this.type,
				seed: this.seed,
				completed: String(this.completed),
				parts: JSON.stringify(this.durations),
				n: String(this.n),
				material: this.material,
				history: JSON.stringify(this.history),
				memoryWords: JSON.stringify(this.memoryWords)
			}
		};
	}
}
export function evaluateStream(type: StreamType, trials: StreamTrial[], completed: boolean, n = 1) {
	if (measuresSpeed(type) || type === 'math') return splitMetrics(type, trials, completed);
	if (type === 'nback-stream' && completed) {
		return evaluateNBack(
			trials.flatMap((trial) =>
				!trial.timeout && trial.rt !== null && trial.response !== null
					? [{ correct: trial.correct, matches: !!trial.stimulus.truth, rt: trial.rt }]
					: []
			),
			n
		);
	}
	const correct = trials.filter((t) => t.correct).length;
	const times = trials.flatMap((t) => (t.rt === null ? [] : [t.rt]));
	const invalidReason = !completed
		? 'Попытка не завершена.'
		: trials.length !== 10
			? 'Пройдено меньше десяти проб.'
			: correct < 6
				? 'Меньше шести правильных ответов.'
				: timingInvalidReason(times, 300, 0.85, 0.6);
	return {
		valid: invalidReason === null,
		invalidReason,
		score: invalidReason ? null : 10 * correct
	};
}
