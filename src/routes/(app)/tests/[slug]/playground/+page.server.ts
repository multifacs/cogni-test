import { isMunsterbergWord } from '$lib/lexicon';
import { filterWords } from '$lib/words';
import { getLocale } from '$lib/paraglide/runtime';
import { trainerTestSlug } from '$lib/cognitive/versions';
import { error, redirect } from '@sveltejs/kit';
import { GTO_TEST_ORDER, testRegistry } from '$lib/tests';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ params, fetch, url }) => {
	const slug = params.slug;
	const diagnostic = GTO_TEST_ORDER.find(({ type }) => type === slug);
	if (diagnostic) {
		const query = new URLSearchParams(url?.searchParams);
		if (!query.has('gtoSessionId')) query.set('age', '1');
		const stage = query.has('gtoSessionId') ? 'about' : 'playground';
		redirect(307, `${diagnostic.route}/${stage}?${query}`);
	}
	const test = testRegistry[slug];

	if (!test) {
		error(404, 'test not found');
	}
	if (url?.searchParams.has('gtoSessionId')) {
		const params = url.searchParams.toString();
		redirect(307, `/exercises/${trainerTestSlug(slug)}/about?${params}`);
	}

	try {
		await test.playground();
	} catch {
		error(404, 'test not found');
	}

	const data: {
		words?: string[];
		silhouettes?: Record<string, string>;
	} = {};

	if (slug == 'munsterberg' || slug == 'memory') {
		// i18n: банк слов — по локали запроса (static/words — русский, static/words-en — EN).
		const en = getLocale() === 'en';
		const response = await fetch(en ? '/words-en' : '/words');
		const text = await response.text();
		const words = filterWords(text);
		// isMunsterbergWord — русский embedded-слова фильтр; для EN-банка — no-op.
		data.words = en || slug !== 'munsterberg' ? words : words.filter(isMunsterbergWord);
	}

	if (slug == 'campimetry') {
		const silhouettes = {
			bird: '/campimetry/bird.svg',
			butterfly: '/campimetry/butterfly.svg',
			cat: '/campimetry/cat.svg',
			dog: '/campimetry/dog.svg',
			shark: '/campimetry/shark.svg'
		};

		data.silhouettes = silhouettes;
	}

	return data;
};
