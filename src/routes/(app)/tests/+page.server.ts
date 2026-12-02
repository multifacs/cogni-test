import { ageTests, tests } from '$lib/tests';
import { testTitle, testLabel } from '$lib/i18n/task-titles';

// Import age-related helpers
import { getFeaturesFromDB } from '$lib/server/age/getFeaturesFromDB';
import { runAgeModel } from '$lib/server/age/runAgeModel';
import type { PageServerLoad } from './$types';

// Import the session-count query
import { getTestSessionCounts } from '$lib/server/db/controllers/test';

// i18n: реестр несёт только структурные поля; локализованные title/label
// материализуются внутри request-контекста (локаль Paraglide request-scoped).
function withLocalizedText<T extends { name: string }>(
	entry: T
): T & { title: string; label: string } {
	return {
		...entry,
		title: testTitle(entry.name),
		label: testLabel(entry.name)
	};
}

export const load: PageServerLoad = async ({ cookies }) => {
	// Read the user ID from cookies
	const userId = cookies.get('user_id');

	// Default values for optional data
	let predictedAge: number | null = null;

	// If the user is not logged in, return minimal data
	if (!userId) {
		return { tests: ageTests.map(withLocalizedText), legacyTests: tests.filter((test) => !test.hidden).map(withLocalizedText) };
	}

	// Fetch features used for age prediction
	const features = await getFeaturesFromDB(userId);
	if (features) {
		// отсекаем метрики без данных — модель ждёт только числа
		const cleanFeatures = Object.fromEntries(
			Object.entries(features).filter(([, v]) => v !== null)
		) as Record<string, number>;
		if (Object.keys(cleanFeatures).length > 0) {
			predictedAge = await runAgeModel(cleanFeatures);
		}
	}

	// Data returned here is available as `data` in +page.svelte
	return {
		tests: ageTests.map(withLocalizedText), legacyTests: tests.filter((test) => !test.hidden).map(withLocalizedText),
		userId,
		predictedAge,
		testSessionCounts: await getTestSessionCounts(userId)
	};
};
