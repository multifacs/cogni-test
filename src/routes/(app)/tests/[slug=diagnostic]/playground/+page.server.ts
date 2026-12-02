import { load as loadExercise } from '../../../exercises/[slug]/playground/+page.server';
import { GTO_TEST_ORDER } from '$lib/tests';
import { error } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = (event) => {
	const entry = GTO_TEST_ORDER.find(({ type }) => `${type}2` === event.params.slug);
	if (!entry) error(404, 'test not found');
	return loadExercise({ ...event, params: { slug: entry.route.split('/').at(-1)! } } as unknown as Parameters<typeof loadExercise>[0]);
};
