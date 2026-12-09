import { randomInt } from 'node:crypto';
import { error, json } from '@sveltejs/kit';
import { env } from '$env/dynamic/private';
import { isRequiredAnswered, q6Branch, visibleQuestions } from '$lib/ai/questionnaire/branching';
import { AI_SURVEY_QUESTION_BY_ID, MATRIX_SCALE } from '$lib/ai/questionnaire/questions';
import type {
	AiSurveyAnswers,
	AiSurveyAnswerValue,
	AiSurveyQuestion
} from '$lib/ai/questionnaire/types';
import {
	getAiSurvey,
	parseAiSurveyAnswers,
	upsertAiSurvey
} from '$lib/server/db/controllers/ai-survey';
import type { RequestHandler } from './$types';

function pick<T>(items: readonly T[]): T {
	return items[randomInt(items.length)];
}

function randomAnswer(
	question: AiSurveyQuestion,
	existing?: AiSurveyAnswerValue
): AiSurveyAnswerValue {
	switch (question.type) {
		case 'single':
			return { choice: pick(question.options) };
		case 'multi':
			return { choices: [pick(question.options)] };
		case 'matrix': {
			const rows = typeof existing === 'object' && existing !== null ? existing : {};
			return Object.fromEntries(
				question.rows.map((row) => {
					const value = (rows as Record<string, unknown>)[row];
					return [
						row,
						typeof value === 'string' && value !== '' ? value : pick(MATRIX_SCALE)
					];
				})
			);
		}
		case 'open':
			return pick(['Для учёбы', 'Для поиска информации', 'Для работы с текстами']);
		case 'number':
			return question.id === 'q28' ? randomInt(1970, 2006) : randomInt(1, 6);
		case 'ladder':
			return randomInt(question.min, question.max + 1);
	}
}

export const POST: RequestHandler = async ({ cookies, request }) => {
	if (env.MODE !== 'DEV') error(403);

	const userId = cookies.get('user_id');
	if (!userId) error(401);

	let current: AiSurveyAnswers;
	try {
		current = parseAiSurveyAnswers(await request.text(), userId);
	} catch {
		error(400);
	}

	const saved = await getAiSurvey(userId);
	const answers = { ...saved?.answers, ...current };
	// Определяем ветку до заполнения остальных вопросов.
	if (q6Branch(answers) === 'unanswered') {
		const branchQuestion = AI_SURVEY_QUESTION_BY_ID.get('q6')!;
		answers.q6 = randomAnswer(branchQuestion);
	}
	for (const question of visibleQuestions(q6Branch(answers))) {
		const existing = answers[question.id];
		if (!isRequiredAnswered(question, existing)) {
			answers[question.id] = randomAnswer(question, existing);
		}
	}

	await upsertAiSurvey(userId, answers);
	return json({ ok: true });
};
