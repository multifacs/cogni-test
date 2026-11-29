import { exercises, EXERCISE_SLUG_TO_TEST_TYPE } from '$lib/exercises';
import { getFeaturesFromDB } from '$lib/server/age/getFeaturesFromDB';
import { runAgeModel } from '$lib/server/age/runAgeModel';
import { getTestSessionCounts } from '$lib/server/db/controllers/test';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ cookies }) => {
	const userId = cookies.get('user_id');
	let predictedAge = null;
	const exerciseSessionCounts: Record<string, number> = {};
	if (!userId) return { exercises: exercises.filter((e) => e.name !== 'emoji') };

	const features = await getFeaturesFromDB(userId);
	if (features) {
		// отсекаем метрики без данных — модель ждёт только числа
		const cleanFeatures = Object.fromEntries(
			Object.entries(features).filter(([, v]) => v !== null)
		) as Record<string, number>;
		predictedAge = await runAgeModel(cleanFeatures);
	}

	const rawCounts = await getTestSessionCounts(userId, undefined, 'trainer');
	for (const ex of exercises) {
		const sessionType = EXERCISE_SLUG_TO_TEST_TYPE[ex.name];
		if (sessionType && rawCounts[sessionType]) {
			exerciseSessionCounts[ex.name] = rawCounts[sessionType];
		}
	}

	return {
		exercises: exercises.filter((e) => e.name !== 'emoji'),
		userId,
		predictedAge,
		exerciseSessionCounts
	};
};
