import { scoringState } from '$lib/server/gto-scoring';
import * as m from '$lib/paraglide/messages.js';
import type { PageServerLoad } from './$types';
import { error } from '@sveltejs/kit';
import { db } from '$lib/server/db';
import { profileSurvey } from '$lib/server/db/schema';
import { inArray } from 'drizzle-orm';
import {
	getGtoSessionById,
	resolveParticipantGtoId,
	getGtoSessionMetrics,
	getWordSets,
	getAuthorizedUsers
} from '$lib/server/db/controllers/gto';

export const load: PageServerLoad = async ({ params }) => {
	const sessionDetail = await getGtoSessionById(params.id);
	if (!sessionDetail) {
		error(404, m.gto_session_not_found());
	}
	const scoring = await scoringState(params.id);
	const metrics = await getGtoSessionMetrics(params.id, scoring?.config.munsterTable);
 const reports = scoring?.draft ?? scoring?.published;
 if (reports) {
  const verdicts = new Map(reports.map(report => [report.id, report.verdict]));
  for (const metric of metrics) metric.editableMetrics.verdict = verdicts.get(metric.participantId) ?? null;
 }
 const wordSets = await getWordSets();
	const authorizedUsers = await getAuthorizedUsers();

	const userIds = sessionDetail.participants.map((p) => p.userId);
	const surveys = userIds.length
		? await db
				.select({
					userId: profileSurvey.userId,
					gtoId: profileSurvey.gtoId,
					gtoIds: profileSurvey.gtoIds
				})
				.from(profileSurvey)
				.where(inArray(profileSurvey.userId, userIds))
		: [];
	const surveysByUser = new Map(surveys.map((s) => [s.userId, s]));
	const gtoIdMap = new Map(
		sessionDetail.participants.map((p) => [
			p.userId,
			resolveParticipantGtoId(p.gtoId, surveysByUser.get(p.userId))
		])
	);
	const wordSetIdMap = new Map(sessionDetail.participants.map((p) => [p.id, p.wordSetId]));

	return {
		session: sessionDetail,
 showingDraft: Boolean(scoring?.draft),
		metrics,
		wordSets,
		authorizedUsers,
		gtoIdMap,
		wordSetIdMap
	};
};
