import { trainingDay } from '$lib/cognitive/daily';
import { getCognitiveProfile } from '$lib/server/db/controllers/cognitive';
import { getFeaturesFromDB } from '$lib/server/age/getFeaturesFromDB';
import { runAgeModel } from '$lib/server/age/runAgeModel';
import type { Actions, PageServerLoad } from './$types';
import { saveGtoId } from '$lib/server/gto/save-id';

export const load: PageServerLoad = async ({ cookies }) => {
	const userId = cookies.get('user_id');
	let predictedAge: number | null = null;

	if (userId) {
		// та же логика, что в /tests — считаем когнитивный возраст по фичам из БД
		const features = await getFeaturesFromDB(userId);
		if (features) {
			const cleanFeatures = Object.fromEntries(
				Object.entries(features).filter(([, v]) => v !== null)
			) as Record<string, number>;
			if (Object.keys(cleanFeatures).length > 0) {
				predictedAge = await runAgeModel(cleanFeatures);
			}
		}
	}

	const profile = userId ? await getCognitiveProfile(userId) : null;
	const full =
		profile?.series.filter((d) => d.items.length && d.items.every((i) => i.completedAt)) ?? [];
	const today = trainingDay(new Date(), profile?.days.at(-1)?.timezone ?? 'UTC');
	const lastDay = profile?.series
		.slice()
		.reverse()
		.find((d) => d.items.some((t) => t.scores.length))?.day;
	return {
		predictedAge,
		lastDay,
		trendEnd: today,
		trends: Object.fromEntries(
			Object.entries(profile?.points ?? {}).map(([skill, points]) => [
				skill,
				points.filter(
					(p) => p.day <= today && Date.parse(p.day) >= Date.parse(today) - 29 * 86400000
				)
			])
		),
		total: full.length,
		streak: profile?.cycles.filter((c) => c.end).length ?? 0,
		cognitiveSkills: profile?.skills ?? []
	};
};

export const actions = { saveGtoId } satisfies Actions;
