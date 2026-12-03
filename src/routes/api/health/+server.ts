import { db } from '$lib/server/db';
import { user } from '$lib/server/db/schema';
import { json } from '@sveltejs/kit';
import { sql } from 'drizzle-orm';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = async () => {
	const headers = { 'Cache-Control': 'no-store' };
	try {
		await db.select({ ok: sql<number>`1` }).from(user).limit(1);
		return json({ status: 'ok' }, { headers });
	} catch {
		return json({ status: 'unavailable' }, { status: 503, headers });
	}
};
