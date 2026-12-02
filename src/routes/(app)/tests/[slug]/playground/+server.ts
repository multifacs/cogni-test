import { ProtocolValidationError } from '$lib/exercises/protocol/validation';
import { postResult, SessionOwnershipError } from '$lib/server/db/controllers/result.js';
import { generateDevRandomResults, UnknownDevSlugError } from '$lib/server/db/seed/generators.js';
import { json, redirect } from '@sveltejs/kit';
import type { StreamPayload } from '$lib/cognitive/stream';
import { isVersionedResult, trainerTestSlug } from '$lib/cognitive/versions';
import { GTO_TEST_ORDER, testRegistry } from '$lib/tests';
import type { MetaResult, RegularResults, TestResultMap } from '$lib/tests/types.js';
import type { RequestHandler } from '@sveltejs/kit';

export const POST: RequestHandler<{
	slug: keyof TestResultMap;
}> = async ({ params, request, cookies }) => {
	const slug = params.slug as keyof TestResultMap;
	const body: {
		results?: RegularResults | MetaResult | StreamPayload;
		sessionId?: string;
		action?: string;
	} = await request.json();

	if (body.action === 'generate-random') {
		const userid = cookies.get('user_id');
		if (!userid) {
			return json({ error: 'Unauthorized' }, { status: 401 });
		}

		if (!testRegistry[slug]) {
			return json({ error: 'test not found' }, { status: 404 });
		}

		try {
			const results = generateDevRandomResults(slug);
			return json({ results }, { status: 200 });
		} catch (err) {
			if (err instanceof UnknownDevSlugError) {
				// slug is in testRegistry but missing from the generator map
				return json({ error: 'test not found' }, { status: 404 });
			}
			// generateDevRandomResults is fail-closed: throws when MODE !== 'DEV'
			return json({ error: 'Forbidden' }, { status: 403 });
		}
	}

	if (!body.results) {
		return json({ error: 'results are required' }, { status: 400 });
	}
	const { sessionId } = body;
	const userid = cookies.get('user_id');
	if (!userid) return json({ error: 'Unauthorized' }, { status: 401 });

	// Queued 2.0 attempts can still target the former endpoint.
	if (body.action === 'save-age-result') {
		if (
			!GTO_TEST_ORDER.some(({ type }) => type === slug) ||
			!isVersionedResult(body.results) ||
			(body.results as StreamPayload).meta.completed !== 'true'
		) {
			return json(
				{ error: 'Expected a completed version 2.0 diagnostic result' },
				{ status: 400 }
			);
		}
	} else if (isVersionedResult(body.results) && testRegistry[slug]) {
		redirect(307, `/exercises/${trainerTestSlug(slug)}/playground`);
	}
	console.log(userid, 'posted', body.results);
	// postResult returns the sessionId for both a fresh insert and an
	// already-existing session (unique-constraint path) — the client can
	// safely retry with the same id.
	try {
		const storedSessionId =
			body.action === 'save-age-result'
				? await postResult(body.results, slug, userid, sessionId, 'age')
				: await postResult(body.results, slug, userid, sessionId);
		return json({ sessionId: storedSessionId }, { status: 201 });
	} catch (err) {
		if (err instanceof ProtocolValidationError)
			return json({ error: err.message }, { status: 400 });
		if (err instanceof SessionOwnershipError) {
			return json({ error: 'session belongs to another user' }, { status: 409 });
		}
		throw err;
	}
};
