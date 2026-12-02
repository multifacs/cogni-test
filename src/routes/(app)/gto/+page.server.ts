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
	setGtoIdAndAutoAdd
} from '$lib/server/db/controllers/gto';
import { redirect, fail } from '@sveltejs/kit';
import { getLocale } from '$lib/paraglide/runtime';

export const load: PageServerLoad = async ({ cookies, url }) => {
	const userId = cookies.get('user_id');
	if (!userId) redirect(303, loginUrl(url));

	const [activeSessions, wordSets] = await Promise.all([
		getActiveGtoSessionsForUser(userId),
		getWordSetOptions()
	]);
	const pending = activeSessions.find((entry) => entry.isMemorizingWords && entry.wordSetId);
	const [completedSessions, words] = await Promise.all([
		activeSessions.length ? [] : getCompletedGtoSessionsForUser(userId),
		pending?.wordSetId
			? getWordSetWords(pending.wordSetId, getLocale() === 'en' ? 'en' : 'ru')
			: []
	]);
	const memorization = pending ? { sessionId: pending.gtoSessionId, words } : null;
	return { activeSessions, completedSessions, wordSets, memorization, userId };
};

export const actions = {
	finishMemorizing: async ({ cookies, request }) => {
		const userId = cookies.get('user_id');
		if (!userId) redirect(307, '/');
		const data = await request.formData();
		const sessionId = data.get('sessionId');
		if (typeof sessionId !== 'string' || !(await finishMemorizingGtoWords(sessionId, userId))) {
			return fail(400, {
				memorizationError: m.gto_memorization_start_failed()
			});
		}
		redirect(303, '/gto');
	},
	selectWordSet: async ({ cookies, request }) => {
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
		redirect(303, '/gto');
	},
	saveGtoId: async ({ cookies, request, url }) => {
		const userId = cookies.get('user_id');
		if (!userId) redirect(303, loginUrl(url));

		const formData = await request.formData();
		const gtoId = (formData.get('gtoId') as string | null)?.trim() ?? '';

		if (!gtoId) {
			return fail(400, { error: m.gto_id_required() });
		}

		await setGtoIdAndAutoAdd(userId, gtoId);
	}
} satisfies Actions;
