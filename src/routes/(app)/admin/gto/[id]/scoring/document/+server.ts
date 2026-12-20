import {pdfDocument} from '$lib/server/gto-pdf';
import type { RequestHandler } from './$types';
import { error } from '@sveltejs/kit';
import { ensureScoring } from '$lib/server/gto-scoring';
import { kinds, templateBytes, attachment } from '$lib/server/gto-documents';
import { isGtoVerdict } from '$lib/gto/norms';
export const GET: RequestHandler = async ({ cookies, url, params }) => {
	if (cookies.get('logged_in_admin') !== 'true') error(403);
	const state = await ensureScoring(url.searchParams.has('defaults') ? 'defaults' : params.id);
	const template = kinds.find((k) => k === url.searchParams.get('template'));
	if (template)
		return attachment(
			await templateBytes(template, state.config.designs?.[template]),
			'Шаблон-' + template
		);
	const report = (url.searchParams.has('published') ? state.published : state.draft)?.find(
		(r) => r.id === url.searchParams.get('member')
	);
	if (!report) error(404);
	const sample = url.searchParams.get('sample');
	const r = sample && isGtoVerdict(sample) ? { ...report, verdict: sample } : report;
	const kind =
		url.searchParams.get('kind') === 'norms'
			? 'norms'
			: r.verdict === 'УЧАСТНИК'
				? 'participant'
				: 'award';
	return pdfDocument(r,kind,url.searchParams.get('inline')==='1');
};
