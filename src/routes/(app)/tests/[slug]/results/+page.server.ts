import { getResults } from '$lib/server/db/controllers/result.js';
import { getTestSessionCounts } from '$lib/server/db/controllers/test.js';
import { ageTests } from '$lib/tests';
import { redirect } from '@sveltejs/kit';
import { getPageLocale } from '$lib/i18n/page-locale';
import type { TestResultMap } from '$lib/tests/types';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ params, cookies, url }) => {
	const slug = params.slug as keyof TestResultMap;
	const userId = cookies.get('user_id') as string;

	// Прямой вход через хаб передаёт from=ai, а вход по ссылке ?ai — cookie.
	const fromAi = url.searchParams.get('from') === 'ai' || cookies.get('ai_flow') === '1';
	if (fromAi && cookies.get('ai_flow_done') !== '1' && getPageLocale(url) === 'ru') {
		const testSessionCounts = await getTestSessionCounts(userId);
		if (ageTests.every((test) => (testSessionCounts[test.name] ?? 0) > 0)) {
			cookies.set('ai_flow_done', '1', { path: '/', secure: true, httpOnly: true });
			redirect(307, '/ai');
		}
	}

	const results = await getResults(slug, userId, 'age');
	return { results };
};
