import { pictureAnswers } from '$lib/exercises/pictures/answers';
import { clampScore, timingQuality } from './quality';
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
				text: String(row.phrase ?? row.expectedCombo ?? row.color ?? `Проба ${i + 1}`),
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
	let valid = meta.completed === 'true';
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
		valid &&= scored.length === 5;
		score = 20 * scored.filter((r) => r.isCorrect === true).length;
	} else if (type === 'syllable-formation') {
		valid &&= rows.length === 5 && new Set(rows.map((r) => r.pairIndex)).size === 5;
		score =
			20 *
			rows.filter(
				(r) => normalize(String(r.recalledPhrase ?? '')) === normalize(String(r.phrase))
			).length;
	} else if (type === 'word-morphing') {
		valid &&=
			rows.length === 3 &&
			rows.every(
				(r) =>
					num(r, 'recallOpenedAt') - num(r, 'createdAtMs') >
					num(r, 'durationSeconds') * 1000
			);
		score =
			(100 *
				rows.filter(
					(r) =>
						normalize(String(r.recalledCombo ?? '')) ===
						normalize(String(r.expectedCombo))
				).length) /
			Math.max(1, rows.length);
	} else if (type === 'memory-match') {
		valid &&=
			rows.length === 3 &&
			num(rows[0], 'flipsCount') / num(rows[0], 'cardsCount') <= 5 &&
			rows.reduce((n, r) => n + num(r, 'durationMs'), 0) <= 600000;
		score =
			(100 * rows.reduce((n, r) => n + num(r, 'cardsCount') / num(r, 'flipsCount'), 0)) / 3;
	} else if (type === 'dot-position') {
		valid &&=
			rows.length === 9 &&
			rows.filter((r) => r.distance === null || num(r, 'distance') > 0.5).length < 5;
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
			valid = false;
		}
		valid &&=
			meta.cycles === '8' &&
			repetitions.length === 4 &&
			repetitions.some((r) => r.taps.length > 0) &&
			repetitions.every(
				(r) => r.notes.length > 0 && [...r.notes, ...r.taps].every(Number.isFinite)
			);
		const count = repetitions.reduce((n, r) => n + r.notes.length, 0);
		score = count
			? 100 *
				(1 -
					repetitions.reduce((n, r) => n + rhythmPenalty(r.notes, r.taps), 0) /
						(300 * count))
			: null;
	} else {
		valid &&= rows.length > 0 && timingQuality(rows.map((r) => num(r, 'time')));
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
	return {
		valid,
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
