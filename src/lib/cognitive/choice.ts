import * as m from '$lib/paraglide/messages.js';
import { generateRavenTask } from '$lib/exercises/raven-matrices/logic/generator';
import { generateRotationTask } from '$lib/exercises/rotation/logic/generator';
import { generateOrigamiTask } from '$lib/exercises/origami/logic/engine';
import { randomFromSeed, shuffle, integer } from '$lib/exercises/protocol/generators';
import { timingInvalidReason, clampScore } from './quality';
import type { StreamPayload, StreamTrial } from './stream';
export const choiceTypes = ['raven-matrices', 'rotation', 'origami'] as const;
export type ChoiceType = (typeof choiceTypes)[number];
export const isChoiceType = (s: string): s is ChoiceType =>
	(choiceTypes as readonly string[]).includes(s);
export function choicePlan(
	type: ChoiceType,
	seed: string,
	origamiProtocol: StreamPayload['meta']['origamiProtocol'] | 'legacy' = 'puncture-clearance'
) {
	const rng = randomFromSeed(seed);
	const levels = shuffle([1, 1, 1, 2, 2, 2, 3, 3, 3, integer(rng, 1, 3)], rng) as (1 | 2 | 3)[];
	return levels.map((level, index) => {
		const taskSeed = `${seed}-${index + 1}`;
		const raven =
			type === 'raven-matrices'
				? generateRavenTask(
						{ seed: taskSeed, difficulty: { exact: level }, answerCount: 6 },
						index + 1
					)
				: null;
		const rotation =
			type === 'rotation'
				? generateRotationTask(
						(['easy', 'medium', 'hard'] as const)[level - 1],
						taskSeed,
						index + 1
					)
				: null;
		const origami =
			type === 'origami'
				? generateOrigamiTask({
						seed: taskSeed,
						difficulty: (['simple', 'medium', 'hard'] as const)[level - 1],
						legacy: origamiProtocol === 'legacy',
						legacyFold: origamiProtocol === 'two-punctures',
						legacyPuncture: origamiProtocol === 'uniform-fold',
						legacySecondPuncture: origamiProtocol === 'deepest-puncture',
						legacyClearance: origamiProtocol === 'three-layer-puncture',
						taskIndex: index + 1
					})
				: null;
		return {
			level,
			raven,
			rotation,
			origami,
			correctIndex: (raven ?? rotation ?? origami)!.correctIndex
		};
	});
}
export class ChoiceEngine {
	tasks: ReturnType<typeof choicePlan>;
	index = 0;
	phase: 'ready' | 'animation' | 'answer' | 'pause' | 'finished' = 'ready';
	onset = 0;
	deadline = 0;
	phaseUntil = 0;
	trials: StreamTrial[] = [];
	completed = false;
	replays: number[] = [];
	constructor(
		public type: ChoiceType,
		public seed: string = crypto.randomUUID()
	) {
		this.tasks = choicePlan(type, seed);
	}
	start(now: number) {
		if (this.phase === 'ready') this.next(now);
	}
	private next(now: number) {
		this.replays = [];
		if (this.type === 'origami') this.phase = 'animation';
		else this.open(now);
	}
	open(now: number) {
		if (this.phase !== 'animation' && this.type === 'origami') return;
		this.phase = 'answer';
		this.onset = now;
		this.deadline = now + 30000;
	}
	replay(now: number) {
		if (this.phase !== 'answer') return;
		if (now >= this.deadline) this.tick(now);
		else this.replays.push(now - this.onset);
	}
	tick(now: number) {
		if (this.phase === 'answer' && now >= this.deadline) this.answer(null, this.deadline);
		else if (this.phase === 'pause' && now >= this.phaseUntil) {
			this.index++;
			if (this.index === 10) {
				this.phase = 'finished';
				this.completed = true;
			} else this.next(now);
		}
	}
	answer(response: number | null, now: number) {
		if (this.phase !== 'answer') return;
		if (now >= this.deadline) response = null;
		const task = this.tasks[this.index];
		this.trials.push({
			trial: this.index + 1,
			part: 1,
			stimulus: {
				text: m.trial_level({ level: String(task.level) }),
				rule: this.type,
				level: task.level,
				task: structuredClone(task),
				options: Array.from({ length: task.raven ? 6 : 4 }, (_, i) => String(i)),
				expected: String(task.correctIndex),
				replays: [...this.replays],
				responseOpenedAt: this.onset
			},
			response: response === null ? null : String(response),
			rt: response === null ? null : now - this.onset,
			correct: response === task.correctIndex,
			timeout: response === null,
			deadline: 30000
		});
		this.phase = 'pause';
		this.phaseUntil = now + 500;
	}
	payload(): StreamPayload {
		return {
			results: structuredClone(this.trials),
			meta: {
				finished_at: new Date().toISOString(),
				catalog_version: '1',
				...(this.type === 'origami' && {
					origamiProtocol: 'puncture-clearance' as const
				}),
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
export function evaluateChoice(trials: StreamTrial[], completed: boolean) {
	const invalidReason =
		!completed || trials.length !== 10
			? m.choice_tasks_incomplete()
			: !trials.some((t) => t.correct && t.stimulus.level === 1)
				? m.choice_no_first_level()
				: timingInvalidReason(trials.flatMap((t) => (t.rt === null ? [] : [t.rt])));
	const valid = invalidReason === null;
	const total = trials.reduce((n, t) => n + Number(t.stimulus.level), 0);
	return {
		valid,
		invalidReason,
		score: valid
			? clampScore(
					(100 *
						trials.reduce(
							(n, t) => n + (t.correct ? Number(t.stimulus.level) : 0),
							0
						)) /
						total
				)
			: null
	};
}
