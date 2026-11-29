import rawWords from '../../static/words?raw';

// Keep the order stable within each edition: saved seeds reproduce the displayed words.
export const previousLexiconVersion = '2026-11-29';
export const secondLexiconVersion = '2026-11-29.2';
export const lexiconVersion = '2026-11-29.3';
export const lexicon = rawWords.trim().split(/\r?\n/);
// The first edition occupies the first 990 lines; additions are appended for seeded replay.
export const previousLexicon = lexicon.slice(0, 990);
export const secondLexicon = lexicon.slice(0, 1090);
const normalizeSpelling = (word: string) => word.toLowerCase().replaceAll('ё', 'е');
const searchTerms = new Set([
	...lexicon.map(normalizeSpelling),
	'пар',
	'ход',
	'шина',
	'рак',
	'тина',
	'ров',
	'око',
	'сто'
]);
export function isMunsterbergWord(word: string): boolean {
	const text = normalizeSpelling(word);
	for (let start = 0; start < text.length; start++) {
		for (let end = start + 3; end <= text.length; end++) {
			if (end - start < text.length && searchTerms.has(text.slice(start, end))) return false;
		}
	}
	return true;
}

const entries = new Set(lexicon);

export function isCatalogWord(word: string): boolean {
	return entries.has(word.toLowerCase());
}
