import { randomInt } from 'node:crypto';
import { error, json } from '@sveltejs/kit';
import { env } from '$env/dynamic/private';
import { getProfileSurvey, updateProfileSurvey } from '$lib/server/db/controllers/survey';
import { fullFlow, type Question } from '../flows';
import { isQuestionAnswered } from '../progress';
import type { RequestHandler } from './$types';

function pick<T>(items: readonly T[]): T {
	return items[randomInt(items.length)];
}

function randomAnswer({ key, type }: Question): string | number | boolean {
	switch (type.kind) {
		case 'range':
			if (key === 'height') return randomInt(150, 196);
			if (key === 'weight') return randomInt(50, 106);
			return randomInt(type.min, type.max + 1);
		case 'boolean':
			return randomInt(2) === 1;
		case 'choice':
			return pick(type.options).value;
		case 'autocomplete':
			return pick(['Москва', 'Санкт-Петербург', 'Казань', 'Екатеринбург']);
		case 'custom-choice':
			return type.options?.length
				? `${pick(['Плавание', 'Бег', 'Велоспорт'])}: ${pick(type.options).value}`
				: pick(['Нет', 'Аллергия', 'Астма']);
		case 'input':
			return pick(['Тестовый ответ', 'Другой ответ']);
	}
}

export const POST: RequestHandler = async ({ cookies }) => {
	if (env.MODE !== 'DEV') error(403);

	const userId = cookies.get('user_id');
	if (!userId) error(401);

	const existing = await getProfileSurvey(userId);
	const unanswered = fullFlow.questions.filter(
		(question) => !isQuestionAnswered(question, existing)
	);
	if (existing && unanswered.length === 0) return json({ survey: existing });

	const answers = Object.fromEntries(
		unanswered.map((question) => [question.key, randomAnswer(question)])
	);
	return json({ survey: await updateProfileSurvey(userId, answers) });
};
