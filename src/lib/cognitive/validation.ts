import { enLexiconVersion } from '$lib/lexicon-en';
import { measuresSpeed, splitVersion } from './speed';
import { lexiconVersion, previousLexiconVersion, secondLexiconVersion } from '$lib/lexicon';
import { createTrialSource } from '$lib/exercises/simon/logic/engine';
import { isNativeType, evaluateNative } from './native';
import { isAdaptiveType, AdaptiveEngine, evaluateAdaptive, corsiResponseDetails } from './adaptive';
import { isChoiceType, choicePlan, evaluateChoice } from './choice';
import { isSearchType, searchBoard, evaluateSearch } from './search';
import {
	isStreamType,
	StreamEngine,
	evaluateStream,
	generateStream,
	type StreamPayload,
	type StreamStimulus
} from './stream';
import { randomFromSeed } from '$lib/exercises/protocol/generators';
import { isCatalogType } from './tasks';
import { ProtocolValidationError } from '$lib/exercises/protocol/validation';
// Database projections can rebuild the same stimulus with a different property order.
function canonical(_key: string, value: unknown): unknown {
	if (!value || typeof value !== 'object' || Array.isArray(value)) return value;
	return Object.fromEntries(Object.entries(value).sort(([a], [b]) => a.localeCompare(b)));
}
const same = (a: unknown, b: unknown) =>
	JSON.stringify(a, canonical) === JSON.stringify(b, canonical);
function validatePayload(type: string, input: unknown): StreamPayload {
	const fail = (message: string): never => {
		throw new ProtocolValidationError(message);
	};
	if (!isCatalogType(type) || !input || typeof input !== 'object') return fail('Invalid task');
	const payload = structuredClone(input) as StreamPayload;
	const m = payload.meta;
	if (
		!Array.isArray(payload.results) ||
		payload.results.length > 3000 ||
		!m ||
		m.task !== type ||
		m.catalog_version !== '1' ||
		typeof m.seed !== 'string' ||
		m.seed.length > 200 ||
		!['true', 'false'].includes(m.completed)
	)
		return fail('Invalid catalog payload');
	if (
		m.lexiconVersion !== undefined &&
		m.lexiconVersion !== lexiconVersion &&
		m.lexiconVersion !== previousLexiconVersion &&
		m.lexiconVersion !== secondLexiconVersion &&
		m.lexiconVersion !== enLexiconVersion
	)
		return fail('Unknown word dictionary version');
	const completed = m.completed === 'true';
	const timing = (rt: unknown, deadline: number, timeout: boolean) =>
		timeout
			? rt === null
			: typeof rt === 'number' && Number.isFinite(rt) && rt >= 0 && rt < deadline;
	let evaluation: {
		valid: boolean;
		score: number | null;
		invalidReason: string | null;
		speed?: number | null;
		speedReason?: string | null;
	};
	if (isNativeType(type)) {
		if (
			payload.results.some(
				(t) => !t.stimulus?.nativeRow || typeof t.stimulus.nativeRow !== 'object'
			)
		)
			return fail('Missing native history');
		evaluation = evaluateNative(type, payload.results, m);
	} else if (isAdaptiveType(type)) {
		if (payload.results.length > 10) return fail('Invalid adaptive count');
		const replay = new AdaptiveEngine(type, m.seed);
		replay.start(0);
		for (const [i, t] of payload.results.entries()) {
			if (replay.phase === 'countdown') replay.tick(replay.phaseUntil);
			if (
				!same(t.stimulus.sequence, replay.sequence) ||
				!same(t.stimulus.board, replay.board) ||
				t.stimulus.length !== replay.length ||
				t.trial !== i + 1 ||
				t.part !== 1
			)
				return fail('Adaptive stimulus mismatch');
			const deadline = type === 'corsi-block' ? 15000 : 30000;
			if (t.deadline !== deadline || !timing(t.rt, deadline, t.timeout))
				return fail('Invalid adaptive timing');
			let response: unknown;
			try {
				response = JSON.parse(t.response ?? '[]');
			} catch {
				return fail('Invalid response');
			}
			if (
				!Array.isArray(response) ||
				response.length !== replay.length ||
				response.some((x) => typeof x !== 'string')
			)
				return fail('Invalid positional answer');
			if (type === 'corsi-block') {
				const details = corsiResponseDetails(response, replay.sequence, t.rt ?? deadline);
				const filled = details.clicks.length;
				const invalidClicks = response.some((item, index) =>
					index >= filled ? item !== '' : !/^[0-8]$/.test(item)
				);
				const endedOnError = details.firstError?.position === filled;
				if (
					invalidClicks ||
					(t.timeout
						? !!details.firstError || filled === replay.length
						: details.firstError
							? !endedOnError
							: filled !== replay.length)
				)
					return fail('Invalid Corsi sequence');
				t.corsi = details;
			}
			t.correct = !t.timeout && same(response, replay.sequence);
			replay.tick(replay.phaseUntil);
			if (replay.phase === 'countdown') replay.tick(replay.phaseUntil);
			replay.response = response;
			replay.submit(replay.onset + (t.timeout ? deadline : Number(t.rt)), t.timeout);
			replay.tick(replay.phaseUntil);
		}
		evaluation = evaluateAdaptive(type, payload.results, completed);
	} else if (isSearchType(type)) {
		const usedWords =
			type === 'munsterberg' && m.wordSource === 'shared' ? new Set<string>() : undefined;
		if (payload.results.length > 3) return fail('Invalid search count');
		const rng = randomFromSeed(m.seed);
		for (const [i, t] of payload.results.entries()) {
			const board = searchBoard(type, i, rng, usedWords, m.lexiconVersion ?? false);
			if (
				t.trial !== i + 1 ||
				!same(t.stimulus.board, board) ||
				typeof t.rt !== 'number' ||
				!Number.isFinite(t.rt) ||
				t.rt < 0 ||
				t.rt > 60000
			)
				return fail('Invalid search board');
			let found: { target: number; time: number }[];
			try {
				found = JSON.parse(t.response ?? '[]');
			} catch {
				return fail('Invalid findings');
			}
			if (!Array.isArray(found) || new Set(found.map((f) => f.target)).size !== found.length)
				return fail('Duplicate findings');
			let previous = 0;
			for (const f of found) {
				if (
					!Number.isInteger(f.target) ||
					!board.targets[f.target] ||
					!Number.isFinite(f.time) ||
					f.time < previous ||
					f.time > t.rt
				)
					return fail('Invalid finding');
				previous = f.time;
			}
			if (found.length < board.targets.length && t.rt !== 60000)
				return fail('Premature search completion');
			t.correct = found.length === board.targets.length;
		}
		evaluation = evaluateSearch(type, payload.results, completed);
	} else if (isChoiceType(type)) {
		if (payload.results.length > 10) return fail('Invalid choice count');
		const plan = choicePlan(type, m.seed, m.origamiProtocol ?? 'legacy');
		for (const [i, t] of payload.results.entries()) {
			const task = plan[i];
			if (
				t.trial !== i + 1 ||
				t.stimulus.level !== task.level ||
				!same(t.stimulus.task, task) ||
				t.deadline !== 30000 ||
				!timing(t.rt, 30000, t.timeout)
			)
				return fail('Invalid choice stimulus');
			if (type === 'origami') {
				const openedAt = t.stimulus.responseOpenedAt;
				const replays = t.stimulus.replays;
				if (
					typeof openedAt !== 'number' ||
					!Number.isFinite(openedAt) ||
					openedAt < 0 ||
					!Array.isArray(replays) ||
					replays.some(
						(offset, index) =>
							typeof offset !== 'number' ||
							!Number.isFinite(offset) ||
							offset < 0 ||
							offset >= t.deadline ||
							offset > (t.rt ?? t.deadline) ||
							(index > 0 && offset < replays[index - 1])
					)
				)
					return fail('Invalid origami replay timing');
			}
			if (
				t.timeout
					? t.response !== null
					: t.response === null ||
						!Number.isInteger(Number(t.response)) ||
						Number(t.response) < 0 ||
						Number(t.response) >= (task.raven ? 6 : 4)
			)
				return fail('Invalid choice');
			t.correct = !t.timeout && Number(t.response) === task.correctIndex;
		}
		evaluation = evaluateChoice(payload.results, completed);
	} else if (isStreamType(type)) {
		const n = Number(m.n);
		if (![1, 2, 3].includes(n) || !['figures', 'numbers', 'emoji'].includes(m.material))
			return fail('Invalid settings');
		const variants = {
			legacyMemoryWords: m.lexiconVersion === undefined,
			memoryLexiconVersion: m.lexiconVersion,
			stroopPalette: m.stroopPalette === 'six' ? 'six' : 'four',
			swallowDirections: m.swallowDirections === 'four' ? 'four' : 'two',
			simonProtocol: m.simonProtocol === 'balanced' ? 'balanced' : 'legacy'
		} as const;
		const replay = new StreamEngine(type, m.seed, n, m.material, variants);
		replay.start(0);
		if (m.parts !== JSON.stringify(replay.durations)) return fail('Invalid block durations');
		let history: StreamStimulus[];
		try {
			history = JSON.parse(m.history ?? '[]');
		} catch {
			return fail('Missing stimulus history');
		}
		if (!Array.isArray(history) || history.length > 3100)
			return fail('Invalid stimulus history');
		const rng = randomFromSeed(m.seed);
		const stimulusVariants =
			type === 'simon' && m.simonProtocol === 'balanced'
				? { ...variants, simonSource: createTrialSource(rng) }
				: variants;
		// Memory consumes its seed while drawing the study list and recognition plan.
		const generated: StreamStimulus[] = [];
		let lastPart = 1;
		for (const [i, s] of history.entries()) {
			const part = Number(s.part ?? 1);
			if (part < lastPart || part > replay.durations.length)
				return fail('Invalid history part');
			lastPart = part;
			const expected =
				type === 'memory'
					? replay.history[i]
					: generateStream(
							type,
							part,
							rng,
							generated,
							n,
							m.material,
							[],
							[],
							stimulusVariants
						);
			if (type === 'memory') {
				if (i === 0) {
					replay.tick(20000);
					replay.tick(23000);
				}
				const current = replay.stimulus!;
				if (!same(s, current)) return fail('Memory stimulus mismatch');
				if (i < 9) replay.answer(current.expected, replay.onset + 300);
			} else {
				expected.historyIndex = i;
				expected.part = part;
				if (!same(s, expected)) return fail('Stimulus seed mismatch');
			}
			generated.push(s);
		}
		let historyIndex = -1;
		for (const [i, t] of payload.results.entries()) {
			const index = Number(t.stimulus.historyIndex);
			if (
				t.trial !== i + 1 ||
				!Number.isInteger(index) ||
				index <= historyIndex ||
				!same(history[index], t.stimulus) ||
				t.stimulus.context ||
				t.part !== Number(t.stimulus.part ?? 1)
			)
				return fail('Invalid response history');
			historyIndex = index;
			const limit = type === 'memory' ? 5000 : replay.durations[t.part - 1];
			if (
				t.deadline !== limit ||
				!timing(t.rt, limit, t.timeout) ||
				(t.timeout && type !== 'memory')
			)
				return fail('Invalid timing');
			if (t.timeout ? t.response !== null : !t.stimulus.options.includes(t.response!))
				return fail('Invalid answer');
			t.correct = !t.timeout && t.response === t.stimulus.expected;
		}
		evaluation = evaluateStream(type, payload.results, completed, n);
	} else return fail('Unsupported catalog task');
	delete m.speed_score;
	delete m.score_version;
	if (measuresSpeed(type) || type === 'math') {
		m.score_version = splitVersion;
		m.skill_reason = evaluation.invalidReason ?? '';
		if (measuresSpeed(type)) {
			m.speed_score = JSON.stringify(evaluation.speed ?? null);
			m.speed_reason = evaluation.speedReason ?? '';
		}
	}
	m.eligible_for_profile = String(evaluation.valid);
	m.score = JSON.stringify(evaluation.score);
	return payload;
}

export function validateStream(type: string, input: unknown): StreamPayload {
	try {
		return validatePayload(type, input);
	} catch (error) {
		if (error instanceof ProtocolValidationError) throw error;
		throw new ProtocolValidationError(
			error instanceof Error ? error.message : 'Malformed catalog payload'
		);
	}
}

export function historicalSplitMeta(
	type: string,
	meta: StreamPayload['meta'],
	results: StreamPayload['results']
) {
	if (
		meta.catalog_version !== '1' ||
		meta.score_version !== undefined ||
		(!measuresSpeed(type) && type !== 'math')
	)
		return meta;
	try {
		return validateStream(type, { meta, results }).meta;
	} catch {
		return { ...meta, score: 'null', eligible_for_profile: 'false', speed_score: 'null' };
	}
}
