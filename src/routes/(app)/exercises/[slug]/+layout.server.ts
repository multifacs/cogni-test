import type { LayoutServerLoad } from './$types';
import { redirect } from '@sveltejs/kit';
import { getDailyTrainingStep } from '$lib/server/db/controllers/cognitive';

export const load: LayoutServerLoad = async ({ params, cookies, url }) => {
	const slug = params.slug;
	const day = url.searchParams.get('daily');
	if (day) {
		const userId = cookies.get('user_id');
		if (!userId) redirect(303, '/');
		const step = await getDailyTrainingStep(userId, day);
		if (step?.current?.id !== slug) redirect(303, step?.nextTestUrl ?? '/exercises');
	}
	return { slug };
};
