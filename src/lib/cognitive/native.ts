import {
	isRecallCorrect,
	normalizePhrase
} from '$lib/exercises/syllable-formation/logic/validation';
import * as m from '$lib/paraglide/messages.js';
import { PAIRS_PER_SESSION } from '$lib/exercises/syllable-formation/logic/generation';
import { pictureAnswers } from '$lib/exercises/pictures/answers';
import { clampScore, timingInvalidReason } from './quality';
import { normalize } from '$lib/exercises/protocol/generators';
import type { StreamPayload, StreamTrial } from './stream';
export const nativeTypes = [
	'campimetry-test',
	'campimetry-exercise',
	'memory-match',
	'pictures',
	'rhythm',
	'dot-position',
	'word-morphing',
	'syllable-formation'
] as const;
export type NativeType = (typeof nativeTypes)[number];
export const isNativeType = (s: string): s is NativeType =>
	(nativeTypes as readonly string[]).includes(s);
export function nativePayload(type: NativeType, input: unknown): StreamPayload {
	const payload = input as { results?: Record<string, unknown>[]; meta?: Record<string, string> };
	const rows = Array.isArray(input)
		? (input as Record<string, unknown>[])
		: (payload.results ?? []);
	const meta = Array.isArray(input) ? {} : (payload.meta ?? {});
	return {
		results: rows.map((row, i) => ({
			trial: i + 1,
			part: 1,
			stimulus: {
				text: String(row.phrase ?? row.expectedCombo ?? row.color ?? m.native_trial({ n: String(i + 1) })),
				rule: type,
				options: [],
				expected: '',
				nativeRow: row
			},
			response: String(row.recalledPhrase ?? row.recalledCombo ?? row.answer ?? ''),
			rt:
				row.timedOut === true || row.distance === null
					? null
					: typeof row.reactionTimeMs === 'number'
						? row.reactionTimeMs
						: typeof row.time === 'number'
							? row.time
							: typeof row.reactionMs === 'number'
								? row.reactionMs
								: null,
			correct: row.isCorrect === true || row.correct === true,
			timeout: row.timedOut === true || row.distance === null,
			deadline: 120000
		})),
		meta: {
			...meta,
			finished_at: new Date().toISOString(),
			catalog_version: '1',
			task: type,
			seed: 'native',
			completed: 'true',
			parts: '[]',
			n: '1',
			material: 'figures'
		}
	};
}
/** Minimum-cost monotone one-to-one note matching; missing=300 ms, extra=200 ms. */
export function rhythmPenalty(notes: number[], taps: number[]): number {
	let previous = Array.from({ length: taps.length + 1 }, (_, i) => i * 200);
	for (let i = 1; i <= notes.length; i++) {
		const current = [i * 300];
		for (let j = 1; j <= taps.length; j++)
			current[j] = Math.min(
				previous[j] + 300,
				current[j - 1] + 200,
				previous[j - 1] + Math.min(300, Math.abs(notes[i - 1] - taps[j - 1]))
			);
		previous = current;
	}
	return previous[taps.length];
}
export function evaluateNative(
	type: NativeType,
	trials: StreamTrial[],
	meta: Record<string, string | undefined>
) {
	const rows = trials.map((t) => t.stimulus.nativeRow as Record<string, unknown>);
	const num = (r: Record<string, unknown>, k: string) =>
		typeof r[k] === 'number' ? (r[k] as number) : NaN;
	let invalidReason: string | null = meta.completed === 'true' ? null : m.attempt_incomplete();
	let score: number | null;
	if (type === 'pictures') {
		for (const [i, row] of rows.entries()) {
			row.scored = Object.hasOwn(pictureAnswers, String(row.questionId));
			row.isCorrect = row.scored
				? row.answer === pictureAnswers[String(row.questionId)]
				: null;
			trials[i].correct = row.isCorrect === true;
		}
		const scored = rows.filter((r) => r.scored === true);
		score = 20 * scored.filter((r) => r.isCorrect === true).length;
	} else if (type === 'syllable-formation') {
		const pairs = new Set(rows.map((row) => row.pairIndex));
		if (
			rows.length !== PAIRS_PER_SESSION ||
			!Array.from({ length: PAIRS_PER_SESSION }, (_, i) => pairs.has(i + 1)).every(Boolean)
		)
			invalidReason ??= m.native_missing_combos();
		for (const [index, row] of rows.entries()) {
			const phrase = String(row.phrase ?? '');
			const correct =
				normalizePhrase(phrase) !== '' &&
				isRecallCorrect(String(row.recalledPhrase ?? ''), phrase);
			row.isCorrect = correct;
			trials[index].correct = correct;
		}
		score = (100 / PAIRS_PER_SESSION) * trials.filter((trial) => trial.correct).length;
	} else if (type === 'word-morphing') {
		invalidReason ??=
			rows.length === 3 &&
			rows.every(
				(r) =>
					num(r, 'recallOpenedAt') - num(r, 'createdAtMs') >
					num(r, 'durationSeconds') * 1000
			)
				? null
				: m.native_tapping_incomplete();
		score =
			(100 *
				rows.filter(
					(r) =>
						normalize(String(r.recalledCombo ?? '')) ===
						normalize(String(r.expectedCombo))
				).length) /
			Math.max(1, rows.length);
	} else if (type === 'memory-match') {
		for (const row of rows) {
			if (row.board === undefined && row.flips === undefined) continue;
			const { board, flips } = row;
			if (
				!Array.isArray(board) ||
				board.length !== row.cardsCount ||
				!board.every((key) => typeof key === 'string') ||
				!Array.isArray(flips) ||
				flips.length % 2 !== 0
			) {
				invalidReason ??= m.native_bad_history();
				continue;
			}
			const matched = new Set<number>();
			let mistakes = 0;
			let elapsed = 0;
			for (let i = 0; i < flips.length; i++) {
				const flip = flips[i];
				if (
					!flip ||
					!Number.isInteger(flip.position) ||
					flip.position < 0 ||
					flip.position >= board.length ||
					matched.has(flip.position) ||
					!Number.isFinite(flip.elapsedMs) ||
					flip.elapsedMs < elapsed ||
					flip.elapsedMs > num(row, 'durationMs')
				) {
					invalidReason ??= m.native_bad_reveal();
					break;
				}
				elapsed = flip.elapsedMs;
				if (i % 2 === 0) continue;
				const first = flips[i - 1].position;
				if (first === flip.position) {
					invalidReason ??= m.native_duplicate_card();
					break;
				}
				if (board[first] === board[flip.position]) {
					matched.add(first);
					matched.add(flip.position);
				} else mistakes++;
			}
			if (matched.size !== board.length) invalidReason ??= m.native_pairs_missing();
			row.flipsCount = flips.length;
			row.efficiency = flips.length ? (100 * board.length) / flips.length : 0;
			row.mistakes = mistakes;
		}
		const first = rows.find((row) => row.stage === 1);
		if (rows.length !== 3 || new Set(rows.map((row) => row.stage)).size !== 3 || !first)
			invalidReason ??= m.native_stages_missing();
		else if (!(num(first, 'flipsCount') / num(first, 'cardsCount') <= 5))
			invalidReason ??= m.native_first_stage_presses();
		else if (!(rows.reduce((n, row) => n + num(row, 'durationMs'), 0) <= 600000))
			invalidReason ??= m.native_time_exceeded();
		score =
			(100 * rows.reduce((n, r) => n + num(r, 'cardsCount') / num(r, 'flipsCount'), 0)) / 3;
	} else if (type === 'dot-position') {
		invalidReason ??=
			rows.length === 9 &&
			rows.filter((r) => r.distance === null || num(r, 'distance') > 0.5).length < 5
				? null
				: m.native_tapping_field_incomplete();
		score =
			rows.reduce(
				(n, r) =>
					n +
					(r.distance === null ? 0 : Math.max(0, 100 * (1 - num(r, 'distance') / 0.5))),
				0
			) / 9;
	} else if (type === 'rhythm') {
		let repetitions: { notes: number[]; taps: number[] }[] = [];
		try {
			repetitions = JSON.parse(meta.rhythm_repetitions ?? '[]');
		} catch {
			invalidReason ??= m.native_rhythm_data();
		}
		invalidReason ??=
			meta.cycles === '8' &&
			repetitions.length === 4 &&
			repetitions.some((r) => r.taps.length > 0) &&
			repetitions.every(
				(r) => r.notes.length > 0 && [...r.notes, ...r.taps].every(Number.isFinite)
			)
				? null
				: m.native_rhythm_incomplete();
		const count = repetitions.reduce((n, r) => n + r.notes.length, 0);
		score = count
			? 100 *
				(1 -
					repetitions.reduce((n, r) => n + rhythmPenalty(r.notes, r.taps), 0) /
						(300 * count))
			: null;
	} else {
		invalidReason ??= timingInvalidReason(rows.map((r) => num(r, 'time')));
		const conceal = rows.filter((r) => r.stage === 2);
		const bounds = conceal.map((r) => num(r, 'maxDelta'));
		if (!conceal.length || bounds.some((d) => !Number.isFinite(d) || d <= 0)) score = null;
		else
			score =
				conceal.reduce(
					(n, r, i) => n + Math.max(0, 100 * (1 - Math.abs(num(r, 'delta')) / bounds[i])),
					0
				) / conceal.length;
	}
	const valid = invalidReason === null;
	return {
		valid,
		invalidReason,
		score: valid && score !== null && Number.isFinite(score) ? clampScore(score) : null
	};
}

/** Reconstruct the same optimal matching to report omissions and extra taps separately. */
export function rhythmAlignment(notes: number[], taps: number[]) {
	const costs = Array.from(
		{ length: notes.length + 1 },
		() => Array(taps.length + 1).fill(0) as number[]
	);
	for (let i = 0; i <= notes.length; i++) costs[i][0] = i * 300;
	for (let j = 0; j <= taps.length; j++) costs[0][j] = j * 200;
	for (let i = 1; i <= notes.length; i++)
		for (let j = 1; j <= taps.length; j++)
			costs[i][j] = Math.min(
				costs[i - 1][j] + 300,
				costs[i][j - 1] + 200,
				costs[i - 1][j - 1] + Math.min(300, Math.abs(notes[i - 1] - taps[j - 1]))
			);
	let i = notes.length,
		j = taps.length,
		missing = 0,
		extra = 0;
	const deviations: number[] = [];
	while (i || j) {
		if (
			i &&
			j &&
			costs[i][j] ===
				costs[i - 1][j - 1] + Math.min(300, Math.abs(notes[i - 1] - taps[j - 1]))
		) {
			deviations.push(Math.abs(notes[--i] - taps[--j]));
		} else if (i && costs[i][j] === costs[i - 1][j] + 300) {
			missing++;
			i--;
		} else {
			extra++;
			j--;
		}
	}
	return {
		penalty: costs[notes.length][taps.length],
		missing,
		extra,
		meanDeviation: deviations.length
			? deviations.reduce((a, b) => a + b, 0) / deviations.length
			: null
	};
}
