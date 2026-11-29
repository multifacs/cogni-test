import { exercises, EXERCISE_SLUG_TO_TEST_TYPE } from '$lib/exercises';
import { isStandaloneOnlyExercise } from '$lib/cognitive/versions';
import { translate } from '$lib/utils/common';
import { getFeaturesFromDB } from '$lib/server/age/getFeaturesFromDB';
import { runAgeModel } from '$lib/server/age/runAgeModel';
import { getTestSessionCounts } from '$lib/server/db/controllers/test';
import type { PageServerLoad } from './$types';

const catalog = exercises.filter((exercise) => exercise.name !== 'emoji').sort((a, b) => {
	const group = Number(isStandaloneOnlyExercise(a.name)) - Number(isStandaloneOnlyExercise(b.name));
	if (group) return group;
	const skillA = translate(a.primarySkill ?? a.user_metrics?.[0] ?? '');
	const skillB = translate(b.primarySkill ?? b.user_metrics?.[0] ?? '');
	return skillA.localeCompare(skillB, 'ru') || a.title.localeCompare(b.title, 'ru');
});

export const load: PageServerLoad = async ({ cookies }) => {
	const userId = cookies.get('user_id');
	let predictedAge = null;
	const exerciseSessionCounts: Record<string, number> = {};
	if (!userId) return { exercises: catalog };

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
		exercises: catalog,
		userId,
		predictedAge,
		exerciseSessionCounts
	};
};
