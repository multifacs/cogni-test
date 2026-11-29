import { loginUrl } from '$lib/gto/login-return';
import type { PageServerLoad } from './$types';
import { canEnterGtoWords, getGtoSessionById } from '$lib/server/db/controllers/gto';
import { error, redirect } from '@sveltejs/kit';

export const load: PageServerLoad = async ({ params, cookies, url }) => {
	const userId = cookies.get('user_id');
	if (!userId) redirect(303, loginUrl(url));

	const sessionDetail = await getGtoSessionById(params.id);
	if (!sessionDetail) error(404, 'Сессия не найдена');

	const participant = sessionDetail.participants.find((p) => p.userId === userId);
	if (!participant) error(403, 'Вы не являетесь участником этой сессии');

	if (!canEnterGtoWords(sessionDetail.status, participant)) {
		redirect(307, '/gto');
	}

	return {
		sessionId: params.id,
		sessionName: sessionDetail.name,
		wordCount: 5,
		hasWordSet: !!participant.wordSetId,
		lastResultAt: participant.wordSetSelectedAt
	};
};
