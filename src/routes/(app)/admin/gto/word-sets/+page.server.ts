import * as m from '$lib/paraglide/messages.js';
import type { PageServerLoad, Actions } from './$types';
import { fail } from '@sveltejs/kit';
import {
	getWordSets,
	createWordSet,
	updateWordSet,
	generateWordSets,
	deleteWordSet
} from '$lib/server/db/controllers/gto';
import { filterWords } from '$lib/words';
import { enLexicon } from '$lib/lexicon-en';

export const load: PageServerLoad = async () => {
	const wordSets = await getWordSets();
	return { wordSets };
};

/**
 * Парсит поле со словами (RU или EN): split по запятым/переносам, lower, trim.
 * EN-поле опционально: пустое → null (набор без EN-варианта).
 */
function parseWordsField(raw: FormDataEntryValue | null): string[] | null {
	const text = typeof raw === 'string' ? raw : '';
	if (!text.trim()) return null;
	return text
		.split(/[,\n]/)
		.map((w) => w.trim().toLowerCase())
		.filter(Boolean);
}

export const actions: Actions = {
	create: async ({ request }) => {
		const data = await request.formData();
		const wordsRaw = data.get('words') as string;
		if (!wordsRaw) return fail(400, { error: m.ws_words_required() });

		const words = parseWordsField(wordsRaw)!;

		if (words.length !== 5) {
			return fail(400, { error: m.ws_exactly_five() });
		}

		const wordsEn = parseWordsField(data.get('wordsEn'));
		if (wordsEn && wordsEn.length !== 5) {
			return fail(400, { error: m.ws_exactly_five_en() });
		}

		try {
			await createWordSet(words, wordsEn);
			return { success: true };
		} catch (e) {
			return fail(500, { error: e instanceof Error ? e.message : m.ws_unknown_error() });
		}
	},

	update: async ({ request }) => {
		const data = await request.formData();
		const id = data.get('id') as string;
		const wordsRaw = data.get('words') as string;
		if (!id || !wordsRaw) return fail(400, { error: m.ws_id_and_words_required() });

		const words = parseWordsField(wordsRaw)!;

		if (words.length !== 5) {
			return fail(400, { error: m.ws_exactly_five() });
		}

		const wordsEn = parseWordsField(data.get('wordsEn'));
		if (wordsEn && wordsEn.length !== 5) {
			return fail(400, { error: m.ws_exactly_five_en() });
		}

		try {
			await updateWordSet(id, words, wordsEn);
			return { success: true };
		} catch (e) {
			return fail(500, { error: e instanceof Error ? e.message : m.ws_unknown_error() });
		}
	},

	generate: async ({ request, fetch }) => {
		const data = await request.formData();
		const countRaw = data.get('count') as string;
		const count = parseInt(countRaw, 10);
		if (!count || count < 1) {
			return fail(400, { error: m.ws_invalid_count() });
		}

		const response = await fetch('/words');
		if (!response.ok) {
			return fail(500, { error: m.ws_read_failed() });
		}
		const text = await response.text();
		const allWords = filterWords(text);
		// EN-вариант заполняется из EN-лексикона (static/words-en) — тот же
		// банк, что и в играх; если его нет, наборы создаются RU-only.
		await generateWordSets(count, allWords, enLexicon);
		return { success: true };
	},

	delete: async ({ request }) => {
		const data = await request.formData();
		const id = data.get('id') as string;
		if (!id) return fail(400, { error: m.ws_id_required() });

		try {
			await deleteWordSet(id);
			return { success: true };
		} catch (e) {
			return fail(400, { error: e instanceof Error ? e.message : m.ws_unknown_error() });
		}
	}
};
