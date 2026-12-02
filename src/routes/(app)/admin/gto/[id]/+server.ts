import * as m from '$lib/paraglide/messages.js';
import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { isGtoVerdict, type GtoVerdict } from '$lib/gto/norms';
import {
	updateGtoSessionName,
	completeGtoSession,
	updateEditableMetrics,
	pauseGtoSession,
	resumeGtoSession,
	assignWordSet,
	addParticipant,
	removeParticipant,
	rescoreSubmittedWords,
	deleteGtoSession,
	GtoSessionDeleteError
} from '$lib/server/db/controllers/gto';

export const PATCH: RequestHandler = async ({ request, params, cookies }) => {
	const loggedInAdmin = cookies.get('logged_in_admin') === 'true';
	if (!loggedInAdmin) {
		return json({ error: 'Unauthorized' }, { status: 403 });
	}

	const data = await request.formData();
	const action = data.get('action') as string;

	try {
		switch (action) {
			case 'rename': {
				const name = data.get('name') as string;
				if (!name) return json({ error: 'Name required' }, { status: 400 });
				await updateGtoSessionName(params.id, name);
				return json({ success: true });
			}
			case 'complete':
				await completeGtoSession(params.id);
				return json({ success: true });
			case 'pause':
				await pauseGtoSession(params.id);
				return json({ success: true });
			case 'resume':
				await resumeGtoSession(params.id);
				return json({ success: true });
			case 'assignWordSet': {
				const participantId = data.get('participantId') as string;
				const wordSetId = data.get('wordSetId') as string;
				if (!participantId || !wordSetId) {
					return json(
						{ error: 'Participant ID and word set ID required' },
						{ status: 400 }
					);
				}
				await assignWordSet(participantId, wordSetId);
				// Auto-score if participant already submitted words
				await rescoreSubmittedWords(participantId, wordSetId);
				return json({ success: true });
			}
			case 'updateMetrics': {
				const participantId = data.get('participantId') as string;
				if (!participantId)
					return json({ error: 'Participant ID required' }, { status: 400 });

				const metrics: Record<string, unknown> = {};
				const balanceTest = data.get('balanceTest') as string | null;
				if (balanceTest) metrics.balanceTest = balanceTest;

				for (const field of [
					'mazeQ1',
					'mazeQ2',
					'mazeQ3',
					'mazeVRNumber',
					'buttonTestNumber',
					'logic',
					'wordSetNumber'
				]) {
					const val = data.get(field) as string | null;
					if (val !== null && val !== '') {
						const parsed = parseInt(val, 10);
						if (!isNaN(parsed)) metrics[field] = parsed;
					}
				}
				for (const field of ['mazeVRFileName', 'buttonTestFileName']) {
					const val = data.get(field) as string | null;
					if (val !== null && val !== '') metrics[field] = val;
				}

				const verdict = data.get('verdict');
				if (verdict !== null) {
					const value = String(verdict);
					if (value === '') {
						metrics.verdict = null;
					} else if (isGtoVerdict(value)) {
						metrics.verdict = value;
					} else {
						return json({ error: 'Invalid verdict' }, { status: 400 });
					}
				}

				await updateEditableMetrics(participantId, metrics);
				return json({ success: true });
			}
			case 'setVerdicts': {
				const raw = data.get('verdicts');
				if (typeof raw !== 'string') {
					return json({ error: 'Verdicts required' }, { status: 400 });
				}

				let parsed: unknown;
				try {
					parsed = JSON.parse(raw);
				} catch {
					return json({ error: 'Invalid verdicts payload' }, { status: 400 });
				}

				if (!Array.isArray(parsed)) {
					return json({ error: 'Invalid verdicts payload' }, { status: 400 });
				}

				const updates: { participantId: string; verdict: GtoVerdict }[] = [];
				for (const item of parsed) {
					if (
						typeof item !== 'object' ||
						item === null ||
						typeof (item as { participantId?: unknown }).participantId !== 'string' ||
						!isGtoVerdict((item as { verdict?: unknown }).verdict)
					) {
						return json({ error: 'Invalid verdicts payload' }, { status: 400 });
					}
					updates.push({
						participantId: (item as { participantId: string }).participantId,
						verdict: (item as { verdict: GtoVerdict }).verdict
					});
				}

				for (const update of updates) {
					await updateEditableMetrics(update.participantId, {
						verdict: update.verdict
					});
				}
				return json({ success: true, updated: updates.length });
			}
			case 'addParticipant': {
				const userId = data.get('userId') as string;
				if (!userId) return json({ error: 'User ID required' }, { status: 400 });
				await addParticipant(params.id, userId);
				return json({ success: true });
			}
			case 'removeParticipant': {
				const participantId = data.get('participantId') as string;
				if (!participantId)
					return json({ error: 'Participant ID required' }, { status: 400 });
				await removeParticipant(participantId);
				return json({ success: true });
			}
			default:
				return json({ error: 'Unknown action' }, { status: 400 });
		}
	} catch {
		return json({ error: 'Internal server error' }, { status: 500 });
	}
};

export const DELETE: RequestHandler = async ({ params, cookies }) => {
	const loggedInAdmin = cookies.get('logged_in_admin') === 'true';
	if (!loggedInAdmin) {
		return json({ error: 'Unauthorized' }, { status: 403 });
	}

	try {
		await deleteGtoSession(params.id);
	} catch (e) {
		// Map by error code (instanceof), never by message text.
		if (e instanceof GtoSessionDeleteError) {
			if (e.code === 'not_found') {
				return json({ error: m.gto_session_not_found() }, { status: 404 });
			}
			return json({ error: m.gto_delete_completed_only() }, { status: 409 });
		}
		return json({ error: 'Internal server error' }, { status: 500 });
	}

	return json({ success: true });
};
