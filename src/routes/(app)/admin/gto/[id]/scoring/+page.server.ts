import { kinds, archive, templateBytes, uploadTemplate } from '$lib/server/gto-documents';
import { error, fail } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';
import { ensureScoring } from '$lib/server/gto-scoring';
import { valid, evaluate, rank, measurements, type Report } from '$lib/gto/scoring';
import { ageMatches, normalizeSex } from '$lib/gto/norms';
import { db } from '$lib/server/db';
import { gtoScoring, gtoSession } from '$lib/server/db/schema';
import { eq, and } from 'drizzle-orm';
import {
	getGtoSessionById,
	getGtoSessionMetrics,
	resolveParticipantGtoId
} from '$lib/server/db/controllers/gto';
import { getProfileSurvey } from '$lib/server/db/controllers/survey';
import { mergeReadings,readingKey,type MotorPair } from '$lib/gto/motor-readings';

export const load: PageServerLoad = async ({ cookies, params, url }) => {
	if (cookies.get('logged_in_admin') !== 'true') error(403);
	const session = await getGtoSessionById(params.id);
	const global = url.searchParams.has('defaults');
	const state = await ensureScoring(global ? 'defaults' : params.id);
	const metrics = global ? [] : await getGtoSessionMetrics(params.id, state.config.munsterTable);
	return {
		id: params.id,
		name: session.name,
		global,
		state,
		completed: (
			await db
				.select({ id: gtoSession.id, name: gtoSession.name })
				.from(gtoSession)
				.where(eq(gtoSession.status, 'completed'))
		).filter((s) => s.id !== params.id),
		buttons: metrics
			.filter((m) =>
				session.participants.some((p) => p.id === m.participantId && p.hasCompletedTests)
			)
			.map((m) => ({
				id: m.participantId,
				file: m.editableMetrics.buttonTestFileName,
				number: m.editableMetrics.buttonTestNumber
			}))
	};
};
export const actions: Actions = {
	default: async ({ cookies, params, request, url }) => {
		if (cookies.get('logged_in_admin') !== 'true') error(403);
		await getGtoSessionById(params.id);
		const form = await request.formData(),
			op = form.get('op'),
			global = url.searchParams.has('defaults');
		const key = global ? 'defaults' : params.id,
			state = await ensureScoring(key);
		const where = and(
			eq(gtoScoring.key, key),
			eq(gtoScoring.revision, Number(form.get('revision')))
		);
		let patch: Partial<typeof gtoScoring.$inferInsert> = { revision: state.revision + 1 };
		if (op === 'copy' && !global) {
			const source = String(form.get('source'));
			if (source === key) return fail(400, { message: 'Выберите другую сессию' });
			if (source !== 'defaults' && (await getGtoSessionById(source)).status !== 'completed')
				return fail(400, { message: 'Можно копировать только завершённую сессию' });
			const c = (await ensureScoring(source)).config;
			patch.config = JSON.stringify({ ...c, designs: state.config.designs });
			patch.draft = null;
		} else if (op === 'design') {
			const kind = kinds.find((k) => k === form.get('kind'));
			if (!kind) error(400);
			const designs = { ...state.config.designs };
			if (form.get('builtin') === 'yes') delete designs[kind];
			else {
				const file = form.get('file');
				if (!(file instanceof File)) return fail(400, { message: 'Выберите DOCX' });
				try {
					designs[kind] = await uploadTemplate(file, kind);
				} catch (e) {
					return fail(400, {
						message: e instanceof Error ? e.message : 'Ошибка чтения DOCX'
					});
				}
			}
			patch.config = JSON.stringify({ ...state.config, designs });
			patch.draft = null;
		} else if (op === 'save') {
			let c;
			try {
				c = JSON.parse(String(form.get('config')));
				if (!valid(c)) throw Error();
			} catch {
				return fail(400, { message: 'Проверьте источники, пороги и выбор нормативов.' });
			}
			patch = {
				...patch,
				config: JSON.stringify({ ...c, designs: state.config.designs }),
				draft: null
			};
		} else if (op === 'calculate' && !global) {
			if (!form.has('motors'))
				return fail(400, { message: 'Дождитесь загрузки страницы и повторите расчёт.' });
			let motors:Record<string,MotorPair & {file:string; button:number}>;
 try{motors=JSON.parse(String(form.get('motors')));if(!motors||typeof motors!=='object'||Array.isArray(motors))throw Error()}catch{error(400,'Некорректные данные кнопки')}
 const readings={...state.motorReadings};
			const session = await getGtoSessionById(params.id);
			const eligible = new Map(
				session.participants.filter((p) => p.hasCompletedTests).map((p) => [p.id, p])
			);
			const metrics = (await getGtoSessionMetrics(params.id, state.config.munsterTable)).filter((m) =>
				eligible.has(m.participantId)
			);
			if (!metrics.length)
				return fail(400, { message: 'Ещё никто не завершил электронную часть.' });
			const designs = { ...state.config.designs };
			for (const kind of kinds)
				if (!designs[kind]) designs[kind] = await archive(await templateBytes(kind));
			const reports: Report[] = await Promise.all(
				metrics.map(async (m) => {
					const member = session.participants.find((p) => p.id === m.participantId)!;
					const {buttonTestFileName:file,buttonTestNumber:button}=m.editableMetrics;
 const binding=file&&button!==null?readingKey(m.participantId,file,button):null;
 const fresh=motors[m.participantId];
 if(fresh && (fresh.file!==file || fresh.button!==button))error(409,'Привязка кнопки изменилась. Обновите страницу.');
 for(const h of [fresh?.left,fresh?.right]){
 if(h && ((h.avgReaction!=null&&(!Number.isFinite(h.avgReaction)||h.avgReaction<=0)) || (h.accuracy!=null&&(!Number.isFinite(h.accuracy)||h.accuracy<0||h.accuracy>1))))error(400,'Некорректные показатели кнопки');
 }
 const motor=mergeReadings(binding?readings[binding]:undefined,fresh);
 if(binding&&(motor.left||motor.right))readings[binding]=motor;
 return {
						ageGroup: state.config.rows.find(
							(r) => r.sex === normalizeSex(m.sex) && ageMatches(m.age, r.age)
						)?.age,
						sex: normalizeSex(m.sex) ?? undefined,
						designs,
						surname: m.lastname,
						age: m.age,
						sessionName: session.name,
						id: m.participantId,
						firstname: m.firstname,
						gtoId: resolveParticipantGtoId(
							member.gtoId,
							await getProfileSurvey(m.userId)
						),
						details: evaluate(state.config, m.age, m.sex, measurements(m, motor), m.munsterberg),
						points: 0,
						verdict: 'УЧАСТНИК' as const
					};
				})
			);
			patch.motorReadings=JSON.stringify(readings);
 patch.draft = JSON.stringify(rank(reports,state.config.distribution));
		} else if (op === 'publishOne' && !global && state.draft) {
            const report = state.draft.find(r => r.id === form.get('participantId'));
            if (!report) return fail(400, { message: 'Выберите участника с рассчитанным вердиктом.' });
            const published = new Map((state.published ?? []).map(r => [r.id, r]));
            published.set(report.id, report);
            patch.published = JSON.stringify([...published.values()]);
		} else if (op === 'publish' && !global && state.draft?.length) {
			patch.published = JSON.stringify(state.draft);
		} else error(400);
		const saved = await db
			.update(gtoScoring)
			.set(patch)
			.where(where)
			.returning({ key: gtoScoring.key });
		if (!saved.length)
			return fail(409, {
				message: 'Настройки изменились в другой вкладке. Обновите страницу.'
			});
		return {
			message:
				op === 'publishOne' ? 'Результат опубликован в кабинете выбранного участника.' : op === 'publish'
					? 'Опубликовано в кабинетах участников.'
					: op !== 'calculate'
						? 'Настройки сохранены.'
						: 'Черновики готовы.'
		};
	}
};
