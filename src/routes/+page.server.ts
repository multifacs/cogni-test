import { gtoDestination } from '$lib/gto/login-return';
import { fail, redirect } from '@sveltejs/kit';
import { createUser, getUserById, getUsersAnalytics } from '$lib/server/db';
import { checkFormData, formDataToUser } from '$lib/utils';
import type { User } from '$lib/server/db/types';
import type { Actions } from './$types';
import type { PageServerLoad } from './$types';
import { getProfileSurvey, updateProfileSurvey } from '$lib/server/db/controllers/survey';
import { setGtoIdAndAutoAdd } from '$lib/server/db/controllers/gto';
import { env } from '$env/dynamic/private';
import { DEFAULT_USER, shouldSeedDefaultUser } from '$lib/server/db/seed/default-user';
import * as m from '$lib/paraglide/messages.js';

function formatDDMMYYYY(d: Date): string {
	const day = String(d.getUTCDate()).padStart(2, '0');
	const month = String(d.getUTCMonth() + 1).padStart(2, '0');
	return `${day}.${month}.${d.getUTCFullYear()}`;
}

export const load: PageServerLoad = async ({ cookies, url }) => {
	const userId = cookies.get('user_id');
	if (userId) {
		const user: User | null = await getUserById(userId);
		if (user)
			redirect(
				307,
				gtoDestination(url.searchParams.get('returnTo')) ??
					(url.searchParams.has('ai') ? '/ai' : '/home')
			);
		// Кука есть, но пользователя нет — чистим и показываем логин,
		// вместо редиректа на /home (иначе петля: /home → / → /home).
		cookies.delete('user_id', { path: '/' });
	}
	// DEV-only префилл логина сид-юзером, fail-closed. Гейт — чистый предикат
	// shouldSeedDefaultUser, тот же, что у сида: единый контракт, оба сайта вызывают
	// одну функцию с одними аргументами. СОЗНАТЕЛЬНО не читаем состояние сида
	// (seedDefaultUserOnStartup().seeded): его {seeded:false} при уже существующем
	// юзере и сброс промиса в finally сделали бы префилл одноразовым. Префилл —
	// свойство DEV-режима, а не факта сида: юзер может быть удалён из БД,
	// форма всё равно заполняется.
	if (shouldSeedDefaultUser({ mode: env.MODE, nodeEnv: process.env.NODE_ENV })) {
		return {
			devUser: {
				firstname: DEFAULT_USER.firstname,
				lastname: DEFAULT_USER.lastname,
				birthday: formatDDMMYYYY(DEFAULT_USER.birthday),
				sex: DEFAULT_USER.sex
			}
		};
	}
};

export const actions = {
	login: async ({ cookies, request }) => {
		// Форма может поститься на URL, сохраняющий query-строку `?ai`, но
		// action `?/login` заменяет её целиком — поэтому ИИ-поток читаем И из
		// hidden-поля формы, И из URL (fallback для прямых POST с ?ai).
		const data = await request.formData();
		const aiFlow = data.has('ai') || new URL(request.url).searchParams.has('ai');
		if (!checkFormData(data)) {
			return fail(400, { message: m.login_error_fields() });
		}
		let id;
		try {
			const response = await createUser(formDataToUser(null, data));
			if (response) {
				id = response.id;
			}
		} catch (error) {
			console.error('createUser failed:', error);
			return fail(500, { message: m.login_error_save() });
		}

		if (id) {
			cookies.set('user_id', id, { path: '/', secure: true, maxAge: 60 * 60 * 24 * 30 });
			if (aiFlow) {
				// Маркер ИИ-потока: читается позже (авто-редирект после тестов).
				cookies.set('ai_flow', '1', {
					path: '/',
					secure: true,
					httpOnly: true,
					maxAge: 60 * 60 * 24 * 30
				});
			}
			const destination = gtoDestination(data.get('returnTo'));
			// 303 See Other: браузер обязан сбросить метод на GET. При 307 Пост
			// сохранялся и повторялся на /home → 405 (у /(app)/home нет actions).
			if (destination) redirect(303, destination);
			redirect(303, aiFlow ? '/ai' : '/home');
		}

		return fail(500, { message: m.login_error_create() });
	},

	logout: async ({ cookies }) => {
		cookies.delete('user_id', { path: '/', secure: true });
		// 303: как и в login — 307 сохранял бы POST на следующую страницу.
		redirect(303, '/');
	},

	save: async ({ cookies, request }) => {
		const data = await request.formData();
		const dataAsObject = Object.fromEntries(data.entries()) as Record<
			string,
			FormDataEntryValue | boolean
		>;
		if ('isGamer' in dataAsObject) {
			dataAsObject.isGamer = dataAsObject.isGamer === '0' ? false : true;
		}
		if ('isAmbidextrous' in dataAsObject) {
			dataAsObject.isAmbidextrous = dataAsObject.isAmbidextrous === '0' ? false : true;
		}
		const userId = cookies.get('user_id');
		if (!userId) redirect(303, '/');

		const { gtoId, gtoIds: _gtoIds, ...survey } = dataAsObject;
		const existingSurvey = await getProfileSurvey(userId);
		await updateProfileSurvey(userId, survey);

		// Old survey clients can supply their initial ID.
		if (!existingSurvey?.gtoId && typeof gtoId === 'string' && gtoId.trim()) {
			await setGtoIdAndAutoAdd(userId, gtoId.trim());
		}
	},

	getUsersAnalytics: async () => {
		const analytics = await getUsersAnalytics();
		console.log('Analytics data retrieved:', analytics);
		return { analytics };
	}
} satisfies Actions;
