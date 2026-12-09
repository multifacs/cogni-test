import { beforeEach, describe, expect, it, vi } from 'vitest';
import { getProfileSurvey, updateProfileSurvey } from '$lib/server/db/controllers/survey';
import type { SelectProfileSurvey } from '$lib/server/db/models/survey';
import { fullFlow } from '../flows';
import { POST } from './+server';

const env = vi.hoisted(() => ({ MODE: 'DEV' }));
vi.mock('$env/dynamic/private', () => ({ env }));
vi.mock('$lib/server/db/controllers/survey', () => ({
	getProfileSurvey: vi.fn(),
	updateProfileSurvey: vi.fn()
}));

function event(userId?: string): Parameters<typeof POST>[0] {
	return {
		cookies: { get: (name: string) => (name === 'user_id' ? userId : undefined) }
	} as Parameters<typeof POST>[0];
}

describe('questionary autoplay', () => {
	beforeEach(() => {
		vi.resetAllMocks();
		env.MODE = 'DEV';
	});

	it('requires DEV mode and an authenticated user before accessing the database', async () => {
		env.MODE = 'PROD';
		await expect(POST(event('user-1'))).rejects.toMatchObject({ status: 403 });
		env.MODE = 'DEV';
		await expect(POST(event())).rejects.toMatchObject({ status: 401 });
		expect(getProfileSurvey).not.toHaveBeenCalled();
		expect(updateProfileSurvey).not.toHaveBeenCalled();
	});

	it('fills unanswered questions in one save and preserves existing answers', async () => {
		const existing = {
			userId: 'user-1',
			gtoId: 'GTO-ID',
			birthCity: '   ',
			yearsProfessional: 0,
			isGamer: false
		} as SelectProfileSurvey;
		vi.mocked(getProfileSurvey).mockResolvedValue(existing);
		vi.mocked(updateProfileSurvey).mockImplementation(async (_userId, answers) => ({
			...existing,
			...answers
		}));

		const result = await POST(event('user-1'));
		const [userId, answers] = vi.mocked(updateProfileSurvey).mock.calls[0];

		expect(updateProfileSurvey).toHaveBeenCalledTimes(1);
		expect(userId).toBe('user-1');
		expect(Object.keys(answers)).toHaveLength(fullFlow.questions.length - 2);
		expect(answers).not.toHaveProperty('gtoId');
		expect(answers).not.toHaveProperty('yearsProfessional');
		expect(answers).not.toHaveProperty('isGamer');
		await expect(result.json()).resolves.toMatchObject({
			survey: {
				gtoId: 'GTO-ID',
				birthCity: expect.stringMatching(/\S/),
				sports: expect.stringMatching(/^.+: \S+$/),
				yearsProfessional: 0,
				isGamer: false
			}
		});
	});
});
