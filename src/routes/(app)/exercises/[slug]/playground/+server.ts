import { env } from '$env/dynamic/private';
import { generateGtoAutoplay } from '$lib/server/db/seed/gto-autoplay';
import { GTO_TEST_ORDER } from '$lib/tests';
import { ProtocolValidationError } from '$lib/exercises/protocol/validation';
import { EXERCISE_SLUG_TO_TEST_TYPE } from '$lib/exercises';
import { isVersionedResult, trainerTestType } from '$lib/cognitive/versions';
import { postResult, SessionOwnershipError } from '$lib/server/db/controllers/result.js';
import { recordRankingTraining } from '$lib/server/db/controllers/ranking';
import { generateDevRandomResults } from '$lib/server/db/seed/generators.js';
import {
	completeDailyTrainingStep,
	getDailyTrainingStep
} from '$lib/server/db/controllers/cognitive';
import { json } from '@sveltejs/kit';
import type { ExerciseResults, MetaResult } from '$lib/exercises/types.js';
import type { RequestHandler } from '@sveltejs/kit';
export const POST: RequestHandler = async ({ params, request, cookies }) => {
	const slug = params.slug!;
	const exerciseType = EXERCISE_SLUG_TO_TEST_TYPE[slug];
	if (!slug || !exerciseType) {
		return json({ error: 'unknown exercise' }, { status: 400 });
	}
	const userId = cookies.get('user_id');
	if (!userId) return json({ error: 'Unauthorized' }, { status: 401 });
	const {
		results,
		sessionId,
		action,
		dailyDay
	}: {
		results: ExerciseResults | MetaResult;
		sessionId?: string;
		action?: string;
		dailyDay?: string;
	} = await request.json();
	if (action === 'generate-autoplay') {
		if (env.MODE !== 'DEV') return json({ error: 'Forbidden' }, { status: 403 });
		if (!GTO_TEST_ORDER.some(({ type }) => type === exerciseType))
			return json({ error: 'Unknown GTO test' }, { status: 400 });
		return json({ results: generateGtoAutoplay(exerciseType) });
	}
	if (action === 'generate-random') {
		if (slug !== 'raven-matrices') {
			return json(
				{ error: 'generate-random is only available for raven-matrices' },
				{ status: 400 }
			);
		}
		try {
			const generated = generateDevRandomResults(slug);
			return json({ results: generated }, { status: 200 });
		} catch {
			// generateDevRandomResults is fail-closed: it throws unless MODE === 'DEV'.
			return json({ error: 'Forbidden' }, { status: 403 });
		}
	}
	if (trainerTestType(slug) && !isVersionedResult(results)) {
		return json({ error: 'Expected a version 2.0 result' }, { status: 400 });
	}
	try {
		if (dailyDay) {
			if (!Array.isArray(results) && results.meta?.completed === 'false') {
				return json({ error: 'Daily exercise was interrupted' }, { status: 400 });
			}
			const step = await getDailyTrainingStep(userId, dailyDay);
			if (
				sessionId &&
				step?.items.some(
					(item) => item.id === slug && item.completedSessionId === sessionId
				)
			) {
				await recordRankingTraining(
					userId,
					sessionId,
					exerciseType,
					!step.nextTestUrl && step.items.at(-1)?.completedSessionId === sessionId
				);
				return json({ sessionId, nextTestUrl: step.nextTestUrl }, { status: 201 });
			}
			if (step?.current?.id !== slug) {
				return json({ error: 'Exercise is not the current daily step' }, { status: 409 });
			}
		}
		const storedSessionId = sessionId
			? await postResult(results, exerciseType, userId, sessionId)
			: await postResult(results, exerciseType, userId);
		const daily = dailyDay
			? await completeDailyTrainingStep(userId, dailyDay, slug, storedSessionId)
			: undefined;
		if (dailyDay && !daily) {
			return json({ error: 'Daily progress could not be saved' }, { status: 409 });
		}
		await recordRankingTraining(
			userId,
			storedSessionId,
			exerciseType,
			!!daily && !daily.nextTestUrl
		);
		return json({ sessionId: storedSessionId, ...daily }, { status: 201 });
	} catch (err) {
		if (err instanceof ProtocolValidationError || err instanceof SyntaxError)
			return json({ error: err.message }, { status: 400 });
		if (err instanceof SessionOwnershipError) {
			return json({ error: 'session belongs to another user' }, { status: 409 });
		}
		throw err;
	}
};
