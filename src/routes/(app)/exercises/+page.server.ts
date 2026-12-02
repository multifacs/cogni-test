import { exercises, EXERCISE_SLUG_TO_TEST_TYPE } from '$lib/exercises';
import { isStandaloneOnlyExercise, trainerTestType } from '$lib/cognitive/versions';
import { translate } from '$lib/utils/common';
import { exerciseTitle, exerciseLabel, testTitle, testLabel } from '$lib/i18n/task-titles';
import { getFeaturesFromDB } from '$lib/server/age/getFeaturesFromDB';
import { runAgeModel } from '$lib/server/age/runAgeModel';
import { getTestSessionCounts } from '$lib/server/db/controllers/test';
import { m } from '$lib/paraglide/messages.js';
import { getLocale } from '$lib/paraglide/runtime';
import type { PageServerLoad } from './$types';

const standalone = exercises.filter((exercise) => exercise.name !== 'emoji' && exercise.name !== 'raven-matrices' && !trainerTestType(exercise.name));

// i18n: сортировка и title/label материализуются ВНУТРИ load (request-контекст):
// раньше каталог сортировался на module init по русским строкам и замораживал
// порядок. localeCompare-коллатор берётся из текущей локали запроса.
function localizedCatalog() {
	return standalone
		.map((exercise) => {
			const testType = trainerTestType(exercise.name);
			const canonicalTitle = testType ? testLabel(testType).trim() : '';
			return {
				...exercise,
				title: testType
					? m.trainer_title_2_0({ title: canonicalTitle || testTitle(testType) })
					: exerciseTitle(exercise.name),
				label: testType
					? canonicalTitle
						? testTitle(testType)
						: testLabel(testType)
					: exerciseLabel(exercise.name)
			};
		})
		.sort((a, b) => {
			const group =
				Number(isStandaloneOnlyExercise(a.name)) - Number(isStandaloneOnlyExercise(b.name));
			if (group) return group;
			const skillA = translate(a.primarySkill ?? a.user_metrics?.[0] ?? '');
			const skillB = translate(b.primarySkill ?? b.user_metrics?.[0] ?? '');
			return (
				skillA.localeCompare(skillB, getLocale()) ||
				a.title.localeCompare(b.title, getLocale())
			);
		});
}

export const load: PageServerLoad = async ({ cookies }) => {
	const userId = cookies.get('user_id');
	let predictedAge = null;
	const exerciseSessionCounts: Record<string, number> = {};
	if (!userId) return { exercises: localizedCatalog() };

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
		exercises: localizedCatalog(),
		userId,
		predictedAge,
		exerciseSessionCounts
	};
};
