import * as m from '$lib/paraglide/messages.js';
import { loginUrl } from '$lib/gto/login-return';
import type { PageServerLoad } from './$types';
import { getGtoSessionById } from '$lib/server/db/controllers/gto';
import { error, redirect } from '@sveltejs/kit';
import { GTO_TEST_ORDER, gtoTestAboutUrl } from '$lib/tests';
import { localizePageHref } from '$lib/i18n/page-locale';

export const load: PageServerLoad = async ({ params, cookies, url }) => {
	const userId = cookies.get('user_id');
	if (!userId) redirect(303, loginUrl(url));

	const sessionDetail = await getGtoSessionById(params.id);
	if (!sessionDetail) error(404, m.gto_session_not_found());

	if (sessionDetail.status === 'paused') {
		redirect(307, localizePageHref('/gto', url));
	}

	const participant = sessionDetail.participants.find((p) => p.userId === userId);
	if (!participant) error(403, m.gto_not_participant());

	if (participant.hasCompletedTests) {
		if (!participant.hasSubmittedWords) {
			redirect(307, localizePageHref(`/gto/session/${params.id}/words`, url));
		}
		redirect(307, localizePageHref('/gto', url));
	}

	const currentTestType =
		GTO_TEST_ORDER[participant.currentTestIndex]?.type ?? GTO_TEST_ORDER[0].type;

	// Redirect to the test/exercise about page with gtoSessionId param
	redirect(307, localizePageHref(gtoTestAboutUrl(currentTestType, participant.currentTestIndex, params.id), url));
};
