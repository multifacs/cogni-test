import * as m from '$lib/paraglide/messages.js';
import { loginUrl } from '$lib/gto/login-return';
import type { PageServerLoad } from './$types';
import {
	getGtoSessionById,
	getGtoSessionMetrics,
	resolveParticipantGtoId
} from '$lib/server/db/controllers/gto';
import { getProfileSurvey } from '$lib/server/db/controllers/survey';
import { error, redirect } from '@sveltejs/kit';

export const load: PageServerLoad = async ({ params, cookies, url }) => {
	const userId = cookies.get('user_id');
	if (!userId) redirect(303, loginUrl(url));

	const sessionDetail = await getGtoSessionById(params.id);
	if (!sessionDetail) error(404, m.gto_session_not_found());

	const participant = sessionDetail.participants.find((p) => p.userId === userId);
	if (!participant) error(403, m.gto_not_participant());

	const allMetrics = await getGtoSessionMetrics(params.id);
	const userMetrics = allMetrics.find((m) => m.userId === userId);
	if (!userMetrics) error(404, m.gto_metrics_not_found());

	const profile = await getProfileSurvey(userId);

	return {
		session: { ...sessionDetail, participants: [participant] },
		metrics: userMetrics,
		/** ГТО-М ID для номера сертификата. */
		gtoId: resolveParticipantGtoId(participant.gtoId, profile)
	};
};
