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

export const load: PageServerLoad = async () => {
	const wordSets = await getWordSets();
	return { wordSets };
};

export const actions: Actions = {
	create: async ({ request }) => {
		const data = await request.formData();
		const wordsRaw = data.get('words') as string;
		if (!wordsRaw) return fail(400, { error: m.ws_words_required() });

		const words = wordsRaw
			.split(/[,\n]/)
			.map((w) => w.trim().toLowerCase())
			.filter(Boolean);

		if (words.length !== 5) {
			return fail(400, { error: m.ws_exactly_five() });
		}

		try {
			await createWordSet(words);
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

		const words = wordsRaw
			.split(/[,\n]/)
			.map((w) => w.trim().toLowerCase())
			.filter(Boolean);

		if (words.length !== 5) {
			return fail(400, { error: m.ws_exactly_five() });
		}

		try {
			await updateWordSet(id, words);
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
		await generateWordSets(count, allWords);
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
