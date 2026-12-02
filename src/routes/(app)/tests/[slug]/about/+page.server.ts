import { trainerTestSlug } from '$lib/cognitive/versions';
import { error, redirect } from '@sveltejs/kit';
import { GTO_TEST_ORDER, testRegistry } from '$lib/tests';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ params, url }) => {
	const slug = params.slug;
	const diagnostic = GTO_TEST_ORDER.find(({ type }) => type === slug);
	if (diagnostic) {
		const query = new URLSearchParams(url?.searchParams);
		if (!query.has('gtoSessionId')) query.set('age', '1');
		redirect(307, `${diagnostic.route}/about?${query}`);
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
		await test.about();
	} catch {
		error(404, 'test not found');
	}
};
