/**
 * Isolated unit tests for GTO ID input controller helpers.
 * Uses an in-memory LibSQL database with live Drizzle ORM.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { user, profileSurvey } from '$lib/server/db/schema';
import { gtoSession, gtoSessionParticipant, gtoEditableMetric } from '$lib/server/db/models/gto';

vi.mock('$lib/server/db', async () => {
	const { drizzle } = await import('drizzle-orm/libsql');
	const { createClient } = await import('@libsql/client');
	const { migrate } = await import('drizzle-orm/libsql/migrator');
	const schema = await import('$lib/server/db/schema');
	const { fileURLToPath } = await import('node:url');
	const { dirname, join } = await import('node:path');

	const client = createClient({ url: ':memory:' });
	const db = drizzle(client, { schema });
	const __dirname = dirname(fileURLToPath(import.meta.url));
	const migrationsFolder = join(__dirname, '../../../../../drizzle');
	await migrate(db, { migrationsFolder });

	return { db };
});

import { db } from '$lib/server/db';
import { setGtoIdAndAutoAdd, addParticipant, resolveParticipantGtoId } from './gto';
import { getProfileSurvey } from './survey';

async function seedUser(id: string) {
	await db.insert(user).values({
		id,
		firstname: 'ТЕ',
		lastname: 'УЗ',
		birthday: new Date('1990-01-01'),
		sex: 'male'
	});
}

async function seedProfileSurvey(
	userId: string,
	overrides: Partial<typeof profileSurvey.$inferInsert> = {}
) {
	await db.insert(profileSurvey).values({
		userId,
		createdAt: new Date().toISOString(),
		updatedAt: new Date().toISOString(),
		...overrides
	});
}

async function seedActiveSession(name: string): Promise<string> {
	const [row] = await db
		.insert(gtoSession)
		.values({
			name,
			status: 'active',
			createdAt: new Date().toISOString()
		})
		.returning();
	return row.id;
}

beforeEach(async () => {
	// Clean tables that tests touch (child tables first because of FKs)
	await db.delete(gtoEditableMetric);
	await db.delete(gtoSessionParticipant);
	await db.delete(gtoSession);
	await db.delete(profileSurvey);
	await db.delete(user);
});
describe('setGtoIdAndAutoAdd', () => {
	it('keeps the previous ID on legacy participation and pins the new ID to the latest active session', async () => {
		await seedUser('u1');
		await seedProfileSurvey('u1', { gtoId: 'OLD' });
		const [completed] = await db
			.insert(gtoSession)
			.values({
				name: 'Completed',
				status: 'completed'
			})
			.returning();
		await db.insert(gtoSessionParticipant).values({ gtoSessionId: completed.id, userId: 'u1' });
		await seedActiveSession('Older');
		const latest = await seedActiveSession('Latest');

		expect(resolveParticipantGtoId(null, await getProfileSurvey('u1'))).toBe('OLD');
		await setGtoIdAndAutoAdd('u1', 'NEW');
		await setGtoIdAndAutoAdd('u1', 'NEW');
		await setGtoIdAndAutoAdd('u1', 'OLD');

		expect(await getProfileSurvey('u1')).toMatchObject({
			gtoId: 'OLD',
			gtoIds: ['OLD', 'NEW']
		});
		const participants = await db.select().from(gtoSessionParticipant);
		expect(participants.map(({ gtoSessionId, gtoId }) => ({ gtoSessionId, gtoId }))).toEqual([
			{ gtoSessionId: completed.id, gtoId: 'OLD' },
			{ gtoSessionId: latest, gtoId: 'NEW' }
		]);
		expect(await db.select().from(gtoEditableMetric)).toHaveLength(1);
	});

	it('stores the ID without joining paused or completed sessions', async () => {
		await seedUser('u2');
		await db.insert(gtoSession).values({ name: 'Paused', status: 'paused' });
		await setGtoIdAndAutoAdd('u2', 'FIRST');

		expect(await getProfileSurvey('u2')).toMatchObject({ gtoId: 'FIRST', gtoIds: ['FIRST'] });
		expect(await db.select().from(gtoSessionParticipant)).toEqual([]);
	});

	it('keeps email when omitted and clears it when the submitted field is empty', async () => {
		await seedUser('contact');
		await setGtoIdAndAutoAdd('contact', 'FIRST', 'person@example.org');
		await setGtoIdAndAutoAdd('contact', 'SECOND');
		expect(await getProfileSurvey('contact')).toMatchObject({ email: 'person@example.org' });

		await setGtoIdAndAutoAdd('contact', 'SECOND', null);
		expect(await getProfileSurvey('contact')).toMatchObject({ email: null });
	});

	it('keeps old participations without a known ID unassigned after later ID changes', async () => {
		await seedUser('u4');
		const [completed] = await db
			.insert(gtoSession)
			.values({ name: 'Completed', status: 'completed' })
			.returning();
		await addParticipant(completed.id, 'u4');

		await setGtoIdAndAutoAdd('u4', 'FIRST');
		await setGtoIdAndAutoAdd('u4', 'SECOND');

		const [participant] = await db.select().from(gtoSessionParticipant);
		expect(participant.gtoId).toBeNull();
		expect(resolveParticipantGtoId(participant.gtoId, await getProfileSurvey('u4'))).toBeNull();
	});

	it('assigns the first ID to an existing active participation without replacing its progress', async () => {
		await seedUser('u3');
		const sessionId = await seedActiveSession('Active');
		const participantId = await addParticipant(sessionId, 'u3');
		await db.update(gtoSessionParticipant).set({ currentTestIndex: 2 });

		await setGtoIdAndAutoAdd('u3', 'FIRST');
		await setGtoIdAndAutoAdd('u3', 'SECOND');

		const participants = await db.select().from(gtoSessionParticipant);
		expect(participants).toHaveLength(1);
		expect(participants[0]).toMatchObject({
			id: participantId,
			gtoId: 'FIRST',
			currentTestIndex: 2
		});
	});
});
