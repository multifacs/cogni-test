import * as m from '$lib/paraglide/messages.js';
import { evaluateNative, isNativeType } from './native';
import { evaluateStream, isStreamType, type StreamTrial } from './stream';
import { evaluateAdaptive, isAdaptiveType } from './adaptive';
import { evaluateSearch, isSearchType } from './search';
import { evaluateChoice, isChoiceType } from './choice';
export const sessionToTask: Record<string, string> = {
	campimetry: 'campimetry-test',
	campimetryExercise: 'campimetry-exercise',
	memoryMatchExercise: 'memory-match',
	dotPosition: 'dot-position',
	wordMorphingExercise: 'word-morphing',
	syllableFormation: 'syllable-formation',
	simonTask: 'simon',
	nbackExercise: 'nback-stream',
	corsiBlock: 'corsi-block',
	ravenMatrices: 'raven-matrices',
	origamiExercise: 'origami'
};
export const taskToSession: Record<string, string> = Object.fromEntries(
	Object.entries(sessionToTask).map(([a, b]) => [b, a])
);
export const isCatalogType = (type: string) =>
	isStreamType(type) ||
	isAdaptiveType(type) ||
	isSearchType(type) ||
	isChoiceType(type) ||
	isNativeType(type);

export function catalogInvalidReason(
	type: string,
	trials: StreamTrial[],
	meta: Record<string, string>
): string | null {
	const completed = meta.completed === 'true';
	if (!completed) return m.attempt_incomplete();
	if (isStreamType(type))
		return evaluateStream(type, trials, completed, Number(meta.n)).invalidReason;
	if (isSearchType(type)) return evaluateSearch(type, trials, completed).invalidReason;
	if (isAdaptiveType(type)) return evaluateAdaptive(type, trials, completed).invalidReason;
	if (isChoiceType(type)) return evaluateChoice(trials, completed).invalidReason;
	if (isNativeType(type)) {
		const copies = trials.map((trial) => {
			const row = trial.stimulus.nativeRow;
			return {
				...trial,
				stimulus: {
					...trial.stimulus,
					nativeRow: row && typeof row === 'object' ? { ...row } : {}
				}
			};
		});
		return evaluateNative(type, copies, meta).invalidReason;
	}
	return null;
}
