import * as m from '$lib/paraglide/messages.js';
import { loginUrl } from '$lib/gto/login-return';
import type { PageServerLoad, Actions } from './$types';
import {
	getActiveGtoSessionsForUser,
	getCompletedGtoSessionsForUser,
	getWordSetOptions,
	getWordSetWords,
	finishMemorizingGtoWords,
	selectParticipantWordSet,
	shortenGtoWordTimers
} from '$lib/server/db/controllers/gto';
import { env } from '$env/dynamic/private';
import { redirect, fail } from '@sveltejs/kit';
import { saveGtoId } from '$lib/server/gto/save-id';
import { getPageLocale, localizePageHref } from '$lib/i18n/page-locale';

export const load: PageServerLoad = async ({ cookies, url }) => {
	const userId = cookies.get('user_id');
	if (!userId) redirect(303, loginUrl(url));

	const [activeSessions, completedSessions, wordSets] = await Promise.all([
		getActiveGtoSessionsForUser(userId),
		getCompletedGtoSessionsForUser(userId),
		getWordSetOptions()
	]);
	const pending = activeSessions.find((entry) => entry.isMemorizingWords && entry.wordSetId);
	const words = pending?.wordSetId
		? await getWordSetWords(pending.wordSetId, getPageLocale(url))
		: [];
	const memorization = pending ? { sessionId: pending.gtoSessionId, words } : null;
	return { activeSessions, completedSessions, wordSets, memorization, userId };
};

export const actions = {
	finishMemorizing: async ({ cookies, request, url }) => {
		const userId = cookies.get('user_id');
		if (!userId) redirect(307, '/');
		const data = await request.formData();
		const sessionId = data.get('sessionId');
		if (typeof sessionId !== 'string' || !(await finishMemorizingGtoWords(sessionId, userId))) {
			return fail(400, {
				memorizationError: m.gto_memorization_start_failed()
			});
		}
		redirect(303, localizePageHref('/gto', url));
	},
	selectWordSet: async ({ cookies, request, url }) => {
		const userId = cookies.get('user_id');
		if (!userId) redirect(307, '/');
		const data = await request.formData();
		const sessionId = data.get('sessionId');
		const wordSetId = data.get('wordSetId');
		if (
			typeof sessionId !== 'string' ||
			typeof wordSetId !== 'string' ||
			!(await selectParticipantWordSet(sessionId, userId, wordSetId))
		) {
			return fail(400, { wordSetError: m.gto_wordset_save_failed(), sessionId });
		}
		redirect(303, localizePageHref('/gto', url));
	},
	shortenTimers: async ({ cookies }) => {
		const userId = cookies.get('user_id');
		if (!userId) return fail(401);
		if (env.MODE !== 'DEV') return fail(403);
		await shortenGtoWordTimers(userId);
		return { shortened: true };
	},
	saveGtoId
} satisfies Actions;
