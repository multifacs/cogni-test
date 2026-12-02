/**
 * Тесты параллельного EN-контента наборов слов ГТО (gto_word_set):
 * пары полей word1..word5 / word1_en..word5_en, display-fallback,
 * scoring против обоих вариантов, generate с EN-банком.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { eq } from 'drizzle-orm';
import { gtoSession, gtoSessionParticipant, gtoWordSet } from '$lib/server/db/models/gto';
import { db } from '$lib/server/db';
import { user } from '$lib/server/db/schema';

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

import {
	createWordSet,
	updateWordSet,
	generateWordSets,
	getWordSets,
	getWordSetVariants,
	getWordSetWords,
	saveSubmittedWords,
	rescoreSubmittedWords
} from './gto';

const RU_WORDS = ['зима', 'море', 'гора', 'луна', 'ветер'];
const EN_WORDS = ['winter', 'sea', 'mountain', 'moon', 'wind'];

async function seedUser(id: string) {
	await db.insert(user).values({
		id,
		firstname: 'ТЕ',
		lastname: 'УЗ',
		birthday: new Date('1990-01-01'),
		sex: 'male'
	});
}

async function seedParticipant(wordSetId: string, submittedWords?: string[]) {
	await seedUser('user-en-1');
	const [session] = await db
		.insert(gtoSession)
		.values({ id: 'sess-en-1', name: 'Сессия EN' })
		.returning();
	const [participant] = await db
		.insert(gtoSessionParticipant)
		.values({
			id: 'part-en-1',
			gtoSessionId: session.id,
			userId: 'user-en-1',
			wordSetId,
			...(submittedWords
				? { submittedWords: JSON.stringify(submittedWords), hasSubmittedWords: true }
				: {})
		})
		.returning();
	return { session, participant };
}

beforeEach(async () => {
	await db.delete(gtoSessionParticipant);
	await db.delete(gtoSession);
	await db.delete(gtoWordSet);
	await db.delete(user).where(eq(user.id, 'user-en-1'));
});

describe('createWordSet with EN variant', () => {
	it('stores both RU and EN words', async () => {
		const set = await createWordSet(RU_WORDS, EN_WORDS);
		expect(set.words).toEqual(RU_WORDS);
		expect(set.wordsEn).toEqual(EN_WORDS);
	});

	it('accepts sets without EN variant (nullable)', async () => {
		const set = await createWordSet(RU_WORDS);
		expect(set.wordsEn).toEqual([null, null, null, null, null]);
	});

	it('rejects partial EN variant (must be 5 or empty)', async () => {
		await expect(createWordSet(RU_WORDS, ['winter', 'sea'])).rejects.toThrow();
		await expect(createWordSet(RU_WORDS, ['a', ' ', 'b', 'c', 'd'])).rejects.toThrow();
	});

	it('lowercases EN words', async () => {
		const set = await createWordSet(RU_WORDS, ['Winter', 'Sea', 'MOUNTAIN', 'Moon', 'Wind']);
		expect(set.wordsEn).toEqual(EN_WORDS);
	});
});

describe('getWordSetWords locale display', () => {
	it('returns EN words for en locale when variant exists', async () => {
		const { id } = await createWordSet(RU_WORDS, EN_WORDS);
		expect(await getWordSetWords(id, 'en')).toEqual(EN_WORDS);
	});

	it('returns RU words for ru locale (wire)', async () => {
		const { id } = await createWordSet(RU_WORDS, EN_WORDS);
		expect(await getWordSetWords(id, 'ru')).toEqual(RU_WORDS);
		expect(await getWordSetWords(id)).toEqual(RU_WORDS);
	});

	it('falls back to RU per position when EN variant is missing', async () => {
		const { id } = await createWordSet(RU_WORDS);
		expect(await getWordSetWords(id, 'en')).toEqual(RU_WORDS);
	});

	it('getWordSetVariants returns both arrays', async () => {
		const { id } = await createWordSet(RU_WORDS, EN_WORDS);
		const variants = await getWordSetVariants(id);
		expect(variants.words).toEqual(RU_WORDS);
		expect(variants.wordsEn).toEqual(EN_WORDS);
	});
});

describe('updateWordSet EN variant', () => {
	it('sets EN variant on update', async () => {
		const { id } = await createWordSet(RU_WORDS);
		const updated = await updateWordSet(id, RU_WORDS, EN_WORDS);
		expect(updated.wordsEn).toEqual(EN_WORDS);
		expect(await getWordSetWords(id, 'en')).toEqual(EN_WORDS);
	});

	it('clears EN variant when empty array passed', async () => {
		const { id } = await createWordSet(RU_WORDS, EN_WORDS);
		const updated = await updateWordSet(id, RU_WORDS, []);
		expect(updated.wordsEn).toEqual([null, null, null, null, null]);
		// display-fallback снова RU
		expect(await getWordSetWords(id, 'en')).toEqual(RU_WORDS);
	});
});

describe('generateWordSets with EN bank', () => {
	it('fills EN variants from the bank', async () => {
		const bank = Array.from({ length: 30 }, (_, i) => `w${i}`);
		await generateWordSets(3, RU_WORDS, bank);
		const sets = await getWordSets();
		expect(sets).toHaveLength(3);
		for (const set of sets) {
			expect(set.wordsEn.every((w) => w !== null)).toBe(true);
			expect([...set.words].sort()).toEqual([...RU_WORDS].sort());
		}
	});

	it('creates RU-only sets when EN bank is empty', async () => {
		await generateWordSets(2, RU_WORDS);
		const sets = await getWordSets();
		expect(sets).toHaveLength(2);
		for (const set of sets) {
			expect(set.wordsEn).toEqual([null, null, null, null, null]);
		}
	});
});

describe('scoring accepts RU and EN submissions', () => {
	it('scores EN submission against EN variant', async () => {
		const { id } = await createWordSet(RU_WORDS, EN_WORDS);
		const { session } = await seedParticipant(id);
		const result = await saveSubmittedWords(session.id, 'user-en-1', EN_WORDS);
		expect(result.score).toBe(5);
	});

	it('scores RU submission against RU variant (unchanged)', async () => {
		const { id } = await createWordSet(RU_WORDS, EN_WORDS);
		const { session } = await seedParticipant(id);
		const result = await saveSubmittedWords(session.id, 'user-en-1', RU_WORDS);
		expect(result.score).toBe(5);
	});

	it('scores mixed submission (some positions EN, some RU)', async () => {
		const { id } = await createWordSet(RU_WORDS, EN_WORDS);
		const { session } = await seedParticipant(id);
		const mixed = [EN_WORDS[0], RU_WORDS[1], EN_WORDS[2], 'неправильно', RU_WORDS[4]];
		const result = await saveSubmittedWords(session.id, 'user-en-1', mixed);
		expect(result.score).toBe(4);
	});

	it('RU-only set: EN-style input scores nothing extra', async () => {
		const { id } = await createWordSet(RU_WORDS);
		const { session } = await seedParticipant(id);
		const result = await saveSubmittedWords(session.id, 'user-en-1', EN_WORDS);
		expect(result.score).toBe(0);
	});

	it('normalization still applies (ё→е, case)', async () => {
		const { id } = await createWordSet(['ёлка', 'море', 'гора', 'луна', 'ветер'], EN_WORDS);
		const { session } = await seedParticipant(id);
		const result = await saveSubmittedWords(session.id, 'user-en-1', [
			'Елка'.toLowerCase(),
			'Море',
			'гОра',
			'ЛУНА',
			'Veter'
		]);
		expect(result.score).toBe(4);
	});
});

describe('rescoreSubmittedWords with EN variant', () => {
	it('scores stored EN words against the EN variant', async () => {
		const { id } = await createWordSet(RU_WORDS, EN_WORDS);
		const { participant } = await seedParticipant(id, EN_WORDS);
		const score = await rescoreSubmittedWords('part-en-1', id);
		expect(score).toBe(5);
		const [row] = await db
			.select()
			.from(gtoSessionParticipant)
			.where(eq(gtoSessionParticipant.id, participant.id));
		expect(row.wordScore).toBe(5);
	});
});
