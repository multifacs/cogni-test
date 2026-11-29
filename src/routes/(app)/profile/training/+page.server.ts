import { getCognitiveProfile } from '$lib/server/db/controllers/cognitive';
import { trainingDay } from '$lib/cognitive/daily';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ cookies }) => {
	const profile = await getCognitiveProfile(cookies.get('user_id')!);
	const end = trainingDay(new Date(), profile.days.at(-1)?.timezone ?? 'UTC');
	const start = Date.parse(end) - 29 * 86400000;
	return {
		end,
		skills: profile.skills.map((s) => ({
			skill: s.skill,
			points: (profile.points[s.skill] ?? []).filter(
				(p) => Date.parse(p.day) >= start && p.day <= end
			)
		}))
	};
};
