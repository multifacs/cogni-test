import { trainerTestSlug } from '$lib/cognitive/versions';
import { error, redirect } from '@sveltejs/kit';
import { testRegistry } from '$lib/tests';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ params, fetch, url }) => {
	const slug = params.slug;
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
		const response = await fetch('/words'); // Путь к файлу
		const text = await response.text();
		const words = text
			.split('\n')
			.map((x) => x.replace(/(\r\n|\n|\r)/gm, ''))
			.filter((x) => x.length <= 9 && x !== 'TRUE' && x !== 'true');
		data.words = words;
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
