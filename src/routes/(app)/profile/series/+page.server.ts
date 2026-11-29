import { getCognitiveProfile } from '$lib/server/db/controllers/cognitive';
import type { PageServerLoad } from './$types';
export const load: PageServerLoad = async ({ cookies }) => {
	const profile = await getCognitiveProfile(cookies.get('user_id')!);
	return {
		cycles: profile.cycles
			.slice()
			.reverse()
			.map((c) => {
				const days = profile.series
					.map((d) => ({
						...d,
						items: d.items.filter((i) => i.cycle === c.number && i.completedAt)
					}))
					.filter((d) => d.items.length);
				const done = new Set(days.flatMap((d) => d.items.map((i) => i.id)));
				const pending = c.end
					? []
					: profile.candidates.filter((t) => !done.has(t.id)).map((t) => t.title);
				return { ...c, days, pending };
			})
	};
};
