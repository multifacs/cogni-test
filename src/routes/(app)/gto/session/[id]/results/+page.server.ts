import { loginUrl } from '$lib/gto/login-return';
import type { PageServerLoad } from './$types';
import { getGtoSessionById, getGtoSessionMetrics } from '$lib/server/db/controllers/gto';
import { getProfileSurvey } from '$lib/server/db/controllers/survey';
import { error, redirect } from '@sveltejs/kit';

export const load: PageServerLoad = async ({ params, cookies, url }) => {
	const userId = cookies.get('user_id');
	if (!userId) redirect(303, loginUrl(url));

	const sessionDetail = await getGtoSessionById(params.id);
	if (!sessionDetail) error(404, 'Сессия не найдена');

	const participant = sessionDetail.participants.find((p) => p.userId === userId);
	if (!participant) error(403, 'Вы не являетесь участником этой сессии');

	const allMetrics = await getGtoSessionMetrics(params.id);
	const userMetrics = allMetrics.find((m) => m.userId === userId);
	if (!userMetrics) error(404, 'Метрики не найдены');

	const profile = await getProfileSurvey(userId);

	return {
		session: sessionDetail,
		metrics: userMetrics,
		/** ГТО-М ID для номера сертификата. */
		gtoId: profile?.gtoId ?? null
	};
};
