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
		pending?.wordSetId ? getWordSetWords(pending.wordSetId) : []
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
				memorizationError: 'Не удалось начать отсчёт. Обновите страницу и попробуйте снова.'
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
			return fail(400, { wordSetError: 'Не удалось сохранить набор слов.', sessionId });
		}
		redirect(303, '/gto');
	},
	saveGtoId: async ({ cookies, request, url }) => {
		const userId = cookies.get('user_id');
		if (!userId) redirect(303, loginUrl(url));

		const formData = await request.formData();
		const gtoId = (formData.get('gtoId') as string | null)?.trim() ?? '';

		if (!gtoId) {
			return fail(400, { error: 'Введите ваш ГТО-М ID' });
		}

		await setGtoIdAndAutoAdd(userId, gtoId);
	}
} satisfies Actions;
