import { beforeEach, describe, expect, it, vi } from 'vitest';
import { isRequiredAnswered, q6Branch, visibleQuestions } from '$lib/ai/questionnaire/branching';
import type { AiSurveyAnswers, MatrixQuestion } from '$lib/ai/questionnaire/types';
import { getAiSurvey, upsertAiSurvey } from '$lib/server/db/controllers/ai-survey';
import { POST } from './+server';

const env = vi.hoisted(() => ({ MODE: 'DEV' }));
vi.mock('$env/dynamic/private', () => ({ env }));
vi.mock('$lib/server/db/controllers/ai-survey', () => ({
	getAiSurvey: vi.fn(),
	parseAiSurveyAnswers: JSON.parse,
	upsertAiSurvey: vi.fn()
}));

function event(userId?: string, answers: AiSurveyAnswers = {}): Parameters<typeof POST>[0] {
	return {
		cookies: { get: (name: string) => (name === 'user_id' ? userId : undefined) },
		request: new Request('https://localhost/ai/ai-life/autoplay', {
			method: 'POST',
			body: JSON.stringify(answers)
		})
	} as Parameters<typeof POST>[0];
}

describe('AI questionnaire autoplay', () => {
	beforeEach(() => {
		vi.resetAllMocks();
		env.MODE = 'DEV';
		vi.mocked(getAiSurvey).mockResolvedValue(null);
	});

	it('requires DEV mode and an authenticated user', async () => {
		env.MODE = 'PROD';
		await expect(POST(event('user-1'))).rejects.toMatchObject({ status: 403 });
		env.MODE = 'DEV';
		await expect(POST(event())).rejects.toMatchObject({ status: 401 });
		expect(upsertAiSurvey).not.toHaveBeenCalled();
	});

	it('selects a branch before filling a blank survey', async () => {
		expect((await POST(event('user-1'))).ok).toBe(true);

		const [userId, answers] = vi.mocked(upsertAiSurvey).mock.calls[0];
		const branch = q6Branch(answers);
		expect(userId).toBe('user-1');
		expect(branch).not.toBe('unanswered');
		const visible = visibleQuestions(branch);
		expect(Object.keys(answers)).toHaveLength(visible.length);
		expect(
			visible.every((question) => isRequiredAnswered(question, answers[question.id]))
		).toBe(true);
	});

	it('preserves current and stored answers and fills missing matrix rows in the selected branch', async () => {
		const matrix = visibleQuestions('no').find(
			(question): question is MatrixQuestion => question.type === 'matrix'
		)!;
		vi.mocked(getAiSurvey).mockResolvedValue({
			id: 'survey-1',
			userId: 'user-1',
			answers: { q7: 'Сохранённый ответ из другой ветки', q31: 2 },
			createdAt: '',
			updatedAt: ''
		});
		const current = {
			q6: { choice: 'Нет, не использую' },
			q28: 2001,
			[matrix.id]: { [matrix.rows[0]]: '5' }
		};
		expect((await POST(event('user-1', current))).ok).toBe(true);

		expect(upsertAiSurvey).toHaveBeenCalledTimes(1);
		const [, answers] = vi.mocked(upsertAiSurvey).mock.calls[0];
		expect(answers).toMatchObject({
			...current,
			q7: 'Сохранённый ответ из другой ветки',
			q31: 2
		});
		expect(answers.q9).toBeUndefined();
		expect(visibleQuestions('no').every((q) => isRequiredAnswered(q, answers[q.id]))).toBe(
			true
		);
	});
});
