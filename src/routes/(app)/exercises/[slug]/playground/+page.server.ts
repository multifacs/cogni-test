import { redirect, error } from '@sveltejs/kit';
import { exerciseRegistry } from '$lib/exercises';
import { getSessionList } from '$lib/server/db/controllers/result';
import { dailyNBackDomain } from '$lib/exercises/nback-stream/logic/generator';
import { getPageLocale } from '$lib/i18n/page-locale';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ params, cookies, url }) => {
	const slug = params.slug;
	if (slug === 'emoji') redirect(307, '/exercises/nback-stream/about');
	const exercise = exerciseRegistry[slug];

	if (!exercise?.playground) {
		error(404, 'test not found');
	}

	try {
		await exercise.playground();
	} catch {
		error(404, 'test not found');
	}

	if (slug === 'memory') return { memoryLocale: getPageLocale(url) };

	if (slug === 'nback-stream') {
		const day = url.searchParams.get('daily');
		const userId = cookies.get('user_id');
		if (day && userId) return { nbackDailyDomain: dailyNBackDomain(day, userId) };
	}

	if (slug.includes('campimetry')) {
		const silhouettes = {
			bird: '/campimetry/bird.svg',
			butterfly: '/campimetry/butterfly.svg',
			cat: '/campimetry/cat.svg',
			dog: '/campimetry/dog.svg',
			shark: '/campimetry/shark.svg'
		};

		return { silhouettes };
	}

	if (slug === 'rhythm') {
		const userId = cookies.get('user_id');
		const counts = { easy: 0, medium: 0, hard: 0 };

		if (userId) {
			const sessions = await getSessionList('rhythm', userId);
			for (const s of sessions) {
				if (!s.meta) continue;
				try {
					const meta = JSON.parse(s.meta) as Record<string, unknown>;
					const d = meta.difficulty;
					if (d === 'easy' || d === 'medium' || d === 'hard') {
						counts[d]++;
					}
				} catch {
					// ignore malformed meta
				}
			}
		}

		return { difficultyCounts: counts };
	}
};
