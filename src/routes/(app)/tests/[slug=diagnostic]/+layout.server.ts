import { error } from '@sveltejs/kit';
import { GTO_TEST_ORDER } from '$lib/tests';
import type { LayoutServerLoad } from './$types';

export const load: LayoutServerLoad = ({ params }) => {
	const entry = GTO_TEST_ORDER.find(({ type }) => `${type}2` === params.slug);
	if (!entry) error(404, 'test not found');
	return { slug: entry.route.split('/').at(-1)! };
};
