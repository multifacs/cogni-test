import { getRanking } from '$lib/server/db/controllers/ranking';
import { getUserById } from '$lib/server/db';
import { redirect } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ cookies, depends }) => {
	const userId = cookies.get('user_id');
	if (!userId || !(await getUserById(userId))) redirect(307, '/');
	depends('app:ranking');
	return { ranking: await getRanking(userId) };
};
