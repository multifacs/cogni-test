import {pdfDocument} from '$lib/server/gto-pdf';
import type { RequestHandler } from './$types';
import { error } from '@sveltejs/kit';
import { getGtoSessionById } from '$lib/server/db/controllers/gto';
import { getProfileSurvey } from '$lib/server/db/controllers/survey';
import { scoringState } from '$lib/server/gto-scoring';
import { missingAnswers } from '$lib/server/gto-documents';
export const GET: RequestHandler = async ({ cookies, params, url }) => {
	const userId = cookies.get('user_id');
	if (!userId) error(401);
	const member = (await getGtoSessionById(params.id)).participants.find(
		(p) => p.userId === userId && p.hasCompletedTests
	);
	if (!member) error(403);
	if (missingAnswers(await getProfileSurvey(userId)).length) error(403, 'Заполните анкету');
	const report = (await scoringState(params.id))?.published?.find((r) => r.id === member.id);
	if (!report) error(404);
	const kind =
		url.searchParams.get('kind') === 'norms'
			? 'norms'
			: report.verdict === 'УЧАСТНИК'
				? 'participant'
				: 'award';
	return pdfDocument(report,kind,url.searchParams.get('inline')==='1');
};
