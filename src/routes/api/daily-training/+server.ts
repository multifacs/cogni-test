import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { getDailyTraining, nextDailyTestUrl } from '$lib/server/db/controllers/cognitive';
export const GET: RequestHandler = async ({ cookies, url }) => {
	const userId = cookies.get('user_id');
	if (!userId) return json({ error: 'Unauthorized' }, { status: 401 });
	const timezone = url.searchParams.get('timezone') ?? 'UTC';
	try {
		new Intl.DateTimeFormat('en', { timeZone: timezone }).format();
	} catch {
		return json({ error: 'Invalid timezone' }, { status: 400 });
	}
	const training = await getDailyTraining(userId, timezone);
	return json(
		{
			completed: training.items.filter((item) => item.completedAt).length,
			total: training.items.length,
			speed: training.speed,
			nextTestUrl: nextDailyTestUrl(training.day, training.items)
		},
		{
			headers: { 'Cache-Control': 'no-store' }
		}
	);
};
