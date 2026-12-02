import * as m from '$lib/paraglide/messages.js';
import { randomFromSeed, integer, shuffle } from '$lib/exercises/protocol/generators';
import { generateBoard, generateSequence } from '$lib/exercises/corsi-block/logic/engine';
import type { StreamTrial, StreamPayload } from './stream';
import { clampScore } from './quality';

export const adaptiveTypes = ['numbers', 'letters', 'corsi-block'] as const;
export type AdaptiveType = (typeof adaptiveTypes)[number];
export const isAdaptiveType = (s: string): s is AdaptiveType =>
	(adaptiveTypes as readonly string[]).includes(s);
export function corsiResponseDetails(response: string[], sequence: string[], elapsedMs: number) {
	const clicks = response.filter((item) => item !== '').map(Number);
	const wrongIndex = clicks.findIndex((click, index) => String(click) !== sequence[index]);
	return {
		clicks,
		correctPrefix: wrongIndex < 0 ? clicks : clicks.slice(0, wrongIndex),
		firstError: wrongIndex < 0 ? null : { position: wrongIndex + 1, block: clicks[wrongIndex] },
		elapsedMs
	};
}
export class AdaptiveEngine {
	phase: 'ready' | 'show' | 'countdown' | 'answer' | 'feedback' | 'finished' = 'ready';
	level = 1;
	length: number;
	sequence: string[] = [];
	response: string[] = [];
	board: { x: number; y: number }[] = [];
	options: string[] = [];
	trials: StreamTrial[] = [];
	deadline = 0;
	phaseUntil = 0;
	onset = 0;
	showStart = 0;
	completed = false;
	private rng: () => number;
	constructor(
		public type: AdaptiveType,
		public seed: string = crypto.randomUUID()
	) {
		this.rng = randomFromSeed(seed);
		this.length = type === 'letters' ? 2 : 3;
	}
	start(now: number) {
		if (this.phase === 'ready') {
			if (this.type === 'corsi-block') {
				this.phase = 'countdown';
				this.phaseUntil = now + 3000;
			} else this.next(now);
		}
	}
	private numberSequence() {
		const numbers = Array.from({ length: this.length }, () => String(integer(this.rng, 0, 9)));
		if (this.level < 4) return numbers;

		numbers[0] = String(integer(this.rng, 10, 99));
		if (this.level >= 7) numbers[1] = String(integer(this.rng, 100, 999));
		return shuffle(numbers, this.rng);
	}
	private next(now: number) {
		this.response = Array(this.length).fill('');
		if (this.type === 'corsi-block') {
			this.board = generateBoard(this.rng);
			this.sequence = generateSequence(this.rng, this.length).map(String);
		} else if (this.type === 'numbers') {
			this.sequence = this.numberSequence();
		} else {
			this.sequence = Array.from(
				{ length: this.length },
				() => 'АБВГДЕЖЗИКЛМНОПРСТУФХЦЧШЭЮЯ'[integer(this.rng, 0, 25)]
			);
		}
		this.options =
			this.type === 'letters'
				? shuffle(
						[
							...new Set([
								...this.sequence,
								...shuffle([...'АБВГДЕЖЗИКЛМНОПРСТУФХЦЧШЭЮЯ'], this.rng).slice(0, 8)
							])
						],
						this.rng
					)
				: [];
		this.phase = 'show';
		this.showStart = now;
		this.phaseUntil =
			now +
			(this.type === 'corsi-block'
				? this.length * 850 - 250
				: this.type === 'numbers'
					? 10000
					: 5000);
	}
	tick(now: number) {
		if (this.phase === 'show' && now >= this.phaseUntil) {
			if (this.type === 'corsi-block') this.open(now);
			else {
				this.phase = 'countdown';
				this.phaseUntil = now + 3000;
			}
		} else if (this.phase === 'countdown' && now >= this.phaseUntil) {
			if (this.type === 'corsi-block') this.next(now);
			else this.open(now);
		} else if (this.phase === 'answer' && now >= this.deadline)
			this.submit(this.deadline, true);
		else if (this.phase === 'feedback' && now >= this.phaseUntil) {
			if (this.trials.length === 10) {
				this.phase = 'finished';
				this.completed = true;
			} else this.next(now);
		}
	}
	private open(now: number) {
		this.phase = 'answer';
		this.onset = now;
		this.deadline = now + (this.type === 'corsi-block' ? 15000 : 30000);
	}
	click(id: number, now: number) {
		if (this.type !== 'corsi-block' || this.phase !== 'answer') return;
		if (now >= this.deadline) {
			this.tick(now);
			return;
		}
		if (!Number.isInteger(id) || id < 0 || id >= this.board.length) return;
		const position = this.response.findIndex((x) => x === '');
		this.response[position] = String(id);
		if (this.sequence[position] !== String(id) || position === this.length - 1)
			this.submit(now);
	}
	submit(now: number, timeout = false) {
		if (this.phase !== 'answer') return;
		if (now >= this.deadline && !timeout) {
			this.tick(now);
			return;
		}
		const correct = !timeout && this.response.every((x, i) => x === this.sequence[i]);
		this.trials.push({
			trial: this.trials.length + 1,
			part: 1,
			stimulus: {
				text: this.sequence.join(' '),
				options: [],
				expected: JSON.stringify(this.sequence),
				rule: this.type,
				level: this.level,
				length: this.length,
				sequence: [...this.sequence],
				board: structuredClone(this.board),
				letterOptions: [...this.options]
			},
			response: JSON.stringify(this.response),
			rt: timeout ? null : now - this.onset,
			correct,
			timeout,
			...(this.type === 'corsi-block' && {
				corsi: corsiResponseDetails(this.response, this.sequence, now - this.onset)
			}),
			deadline: this.type === 'corsi-block' ? 15000 : 30000
		});
		if (correct) {
			this.level++;
			this.length++;
		}
		this.phase = 'feedback';
		this.phaseUntil = now + 500;
	}
	payload(): StreamPayload {
		return {
			results: structuredClone(this.trials),
			meta: {
				finished_at: new Date().toISOString(),
				catalog_version: '1',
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
export function evaluateAdaptive(type: AdaptiveType, trials: StreamTrial[], completed: boolean) {
	const start = type === 'letters' ? 2 : 3;
	const lengths = trials.filter((t) => t.correct).map((t) => Number(t.stimulus.length));
	const invalidReason =
		!completed || trials.length !== 10
			? type === 'corsi-block'
				? m.adaptive_tasks_incomplete()
				: m.adaptive_trials_incomplete()
			: [start, start + 1].every((n) => lengths.includes(n))
				? null
				: m.adaptive_start_lengths({
						start: String(start),
						start2: String(start + 1)
					});
	const valid = invalidReason === null;
	const span = Math.max(0, ...lengths);
	return {
		valid,
		invalidReason,
		score: valid ? clampScore((100 * (span - (start - 1))) / 10) : null
	};
}
