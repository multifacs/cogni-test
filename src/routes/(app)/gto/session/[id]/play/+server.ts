import { env } from '$env/dynamic/private';
import { generateGtoAutoplay } from '$lib/server/db/seed/gto-autoplay';
import { isVersionedResult } from '$lib/cognitive/versions';
import { ProtocolValidationError } from '$lib/exercises/protocol/validation';
import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { markParticipantTestsCompleted, getGtoSessionById } from '$lib/server/db/controllers/gto';
import { postResult } from '$lib/server/db/controllers/result';
import { db } from '$lib/server/db';
import { session } from '$lib/server/db/schema';
import { gtoSessionParticipant } from '$lib/server/db/models/gto';
import { eq, and, sql } from 'drizzle-orm';
import { GTO_TEST_ORDER, gtoTestAboutUrl } from '$lib/tests';

export const POST: RequestHandler = async ({ request, params, cookies }) => {
	const userId = cookies.get('user_id');
	if (!userId) return json({ error: 'Unauthorized' }, { status: 401 });

	// Verify user is a participant of this session
	const sessionDetail = await getGtoSessionById(params.id);
	const participant = sessionDetail.participants.find((p) => p.userId === userId);
	if (!participant) return json({ error: 'Forbidden' }, { status: 403 });

	const body = await request.json();
	const action = body.action;

	if (action === 'generate-autoplay') {
		if (env.MODE !== 'DEV') return json({ error: 'Forbidden' }, { status: 403 });
		const current = GTO_TEST_ORDER[participant.currentTestIndex];
		if (sessionDetail.status !== 'active' || participant.hasCompletedTests || current?.type !== body.testType) {
			return json({ error: 'Test is not the current GTO step' }, { status: 409 });
		}
		return json({ results: generateGtoAutoplay(current.type) });
	}

	// Action: save individual test result and link to GTO session
	if (action === 'save-result') {
		const { testType, results, sessionId: attemptId } = body;
		if (!testType || !results) {
			return json({ error: 'Missing testType or results' }, { status: 400 });
		}

		const currentIdx = GTO_TEST_ORDER.findIndex((e) => e.type === testType);
		if (currentIdx < 0 || !isVersionedResult(results) || results.meta.completed !== 'true') {
			return json({ error: 'Expected a version 2.0 GTO result' }, { status: 400 });
		}
		if (currentIdx > participant.currentTestIndex) {
			return json(
				{ error: 'Save the current test before moving to the next one' },
				{ status: 409 }
			);
		}
		const stableId =
			typeof attemptId === 'string' && /^[a-z0-9-]{1,64}$/i.test(attemptId)
				? `gto:${params.id}:${userId}:${attemptId}`
				: undefined;
		let sessionId: string;
		try {
			sessionId = await postResult(results, testType, userId, stableId);
		} catch (error) {
			if (error instanceof ProtocolValidationError)
				return json({ error: error.message }, { status: 400 });
			throw error;
		}
		await db.update(session).set({ gtoSessionId: params.id }).where(eq(session.id, sessionId));

		const nextIdx = participant.hasCompletedTests
			? GTO_TEST_ORDER.length
			: Math.max(currentIdx + 1, participant.currentTestIndex);

		if (nextIdx >= GTO_TEST_ORDER.length) {
			// All tests done
			await markParticipantTestsCompleted(params.id, userId);
		} else {
			// Update checkpoint to next test
			await db
				.update(gtoSessionParticipant)
				.set({
					currentTestIndex: sql`max(${gtoSessionParticipant.currentTestIndex}, ${nextIdx})`
				})
				.where(
					and(
						eq(gtoSessionParticipant.gtoSessionId, params.id),
						eq(gtoSessionParticipant.userId, userId)
					)
				);
		}

		return json({
			success: true,
			sessionId,
			nextTestIndex: nextIdx,
			nextTestUrl:
				nextIdx < GTO_TEST_ORDER.length
					? gtoTestAboutUrl(GTO_TEST_ORDER[nextIdx].type, nextIdx, params.id)
					: null
		});
	}

	if (action === 'complete') {
		return participant.hasCompletedTests
			? json({ success: true })
			: json(
					{ error: 'Save all test results before completing the series' },
					{ status: 409 }
				);
	}

	if (action === 'checkpoint') {
		return body.currentTestIndex === participant.currentTestIndex
			? json({ success: true })
			: json(
					{ error: 'Save the current test before moving to the next one' },
					{ status: 409 }
				);
	}

	return json({ error: 'Unknown action' }, { status: 400 });
};
