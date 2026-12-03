import { db } from '$lib/server/db';
import { expect, it, vi } from 'vitest';
import { GET } from './+server';

vi.mock('$lib/server/db', async () => {
	const { createClient } = await import('@libsql/client');
	const { drizzle } = await import('drizzle-orm/libsql');
	return { db: drizzle(createClient({ url: ':memory:' })) };
});

it('reports readiness once the application can read its user table', async () => {
	const event = {} as Parameters<typeof GET>[0];

	const unavailable = await GET(event);
	expect(unavailable.status).toBe(503);
	expect(unavailable.headers.get('Cache-Control')).toBe('no-store');
	await expect(unavailable.json()).resolves.toEqual({ status: 'unavailable' });

	await db.run('CREATE TABLE user (id TEXT PRIMARY KEY)');
	const ready = await GET(event);
	expect(ready.status).toBe(200);
	expect(ready.headers.get('Cache-Control')).toBe('no-store');
	await expect(ready.json()).resolves.toEqual({ status: 'ok' });
});
