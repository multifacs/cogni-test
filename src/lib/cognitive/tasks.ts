import { isNativeType } from './native';
import { isStreamType } from './stream';
import { isAdaptiveType } from './adaptive';
import { isSearchType } from './search';
import { isChoiceType } from './choice';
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
