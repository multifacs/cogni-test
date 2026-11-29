import { loginUrl } from '$lib/gto/login-return';
import type { PageServerLoad } from './$types';
import { getGtoSessionById, getParticipantLastResultAt } from '$lib/server/db/controllers/gto';
import { parseLegacyTimestampToIso } from '$lib/gto/words-cooldown';
import { error, redirect } from '@sveltejs/kit';

export const load: PageServerLoad = async ({ params, cookies, url }) => {
	const userId = cookies.get('user_id');
	if (!userId) redirect(303, loginUrl(url));

	const sessionDetail = await getGtoSessionById(params.id);
	if (!sessionDetail) error(404, 'Сессия не найдена');

	const participant = sessionDetail.participants.find((p) => p.userId === userId);
	if (!participant) error(403, 'Вы не являетесь участником этой сессии');

	if (!participant.hasCompletedTests) {
		redirect(307, `/gto/session/${params.id}/play`);
	}

	if (participant.hasSubmittedWords) {
		redirect(307, '/gto');
	}

	// Always allow word input — if no word set assigned, they type freely
	const wordCount = participant.wordSetId ? 5 : 5; // still show 5 inputs regardless
	// Fail-soft: invalid stored timestamps parse to null → no cooldown shown
	const lastResultAt = parseLegacyTimestampToIso(
		await getParticipantLastResultAt(params.id, userId)
	);
	return {
		sessionId: params.id,
		sessionName: sessionDetail.name,
		wordCount,
		hasWordSet: !!participant.wordSetId,
		lastResultAt
	};
};
