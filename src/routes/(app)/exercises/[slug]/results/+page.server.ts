import { isAgeCatalogResult, trainerTestType } from '$lib/cognitive/versions';
import { EXERCISE_SLUG_TO_TEST_TYPE } from '$lib/exercises';
import { getResults } from '$lib/server/db/controllers/result.js';
import { getDailyTrainingSessionIds } from '$lib/server/db/controllers/cognitive';
import type { PageServerLoad } from './$types';
export const load: PageServerLoad = async ({ params, cookies }) => {
	const slug = params.slug;
	const originalType = trainerTestType(slug);
	const exerciseType = EXERCISE_SLUG_TO_TEST_TYPE[slug];
	if (!exerciseType) {
		return { results: [] };
	}
	const userId = cookies.get('user_id') as string;
	const [results, dailySessionIds] = await Promise.all([
		originalType
			? getResults(exerciseType, userId, 'trainer')
			: getResults(exerciseType, userId),
		getDailyTrainingSessionIds(userId)
	]);
	return {
		results: results.filter((result) => !isAgeCatalogResult(result)),
		dailyResultIds: results
			.filter((result) => dailySessionIds.has(result.sessionId))
			.map((result) => result.sessionId)
	};
};
