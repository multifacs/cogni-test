import PizZip from 'pizzip';
import { DOMParser, XMLSerializer } from '@xmldom/xmldom';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { eq } from 'drizzle-orm';
import { db } from './db';
import { gtoDocumentTemplate } from './db/schema';
import { groups, type Report, type TemplateKind } from '$lib/gto/scoring';
import { MEDALS } from '$lib/gto/norms';
import { computeMissingSurveyFields } from './db/controllers/gto';

export const kinds = ['award', 'participant', 'norms'] as const;
function reportRow(r:Report,g:typeof groups[number]){
 return r.details.find(d=>d.code===g.code || d.name===g.name || d.name===g.legacyName);
}
const word = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main';
const parser = new DOMParser();
const keyPattern = /\{\{\s*([^{}]+?)\s*\}\}|\{\s*(ID|ФИО|ИМЯ|Итого)\s*\}/gu;
type XmlElement = ReturnType<typeof parser.parseFromString>['documentElement'] & {};
const elements = (e: XmlElement, tag: string) => Array.from(e.getElementsByTagNameNS(word, tag));
export function missingAnswers(profile: Record<string, unknown> | null) {
	return computeMissingSurveyFields(profile).filter(
		(k) => !['sports', 'chronicDiseases', 'gtoId'].includes(k)
	);
}
export async function templateBytes(kind: TemplateKind, hash?: string) {
	if (!hash) return readFile(join(process.cwd(), 'src/lib/server/gto-templates', kind + '.docx'));
	const [asset] = await db
		.select()
		.from(gtoDocumentTemplate)
		.where(eq(gtoDocumentTemplate.hash, hash));
	if (!asset) throw Error('Шаблон не найден');
	return Buffer.from(asset.content, 'base64');
}
export async function archive(bytes: Buffer) {
	const hash = createHash('sha256').update(bytes).digest('hex');
	await db
		.insert(gtoDocumentTemplate)
		.values({ hash, content: bytes.toString('base64') })
		.onConflictDoNothing();
	return hash;
}
function values(r: Report) {
	const adjective: Record<string, string> = {
		ЗОЛОТО: 'ЗОЛОТЫМ',
		СЕРЕБРО: 'СЕРЕБРЯНЫМ',
		БРОНЗА: 'БРОНЗОВЫМ'
	};
	const fields: Record<string, string> = {
		ID: r.gtoId ?? '—',
		ФИО: r.firstname,
		ИМЯ: r.firstname,
		Итого: adjective[r.verdict] ?? r.verdict,
		USER_ID: r.gtoId ?? '—',
		USER_NAME: r.firstname,
		LAST_NAME: r.surname ?? '',
		AGE: String(r.age ?? '—'),
		SEX: r.sex ?? '—',
		SESSION: r.sessionName ?? '',
		VERDICT: r.verdict,
		POINTS: String(r.points),
		PLACE: String(r.position ?? '—'),
		TOTAL: String(r.total ?? '—'),
		NORM_HEADER: 'Нормативы · ' + (r.sex ?? '') + ' · ' + (r.ageGroup ?? '—') + ' лет'
	};
	for (const g of groups) {
		const row = reportRow(r,g),
			code = g.code;
		fields['PCT_' + code] = r.comparisons?.[row?.name??g.name]?.replace('% других участников с результатом','% участников') ?? '—';
		fields['RESULT_' + code] = row?.status ?? 'Исключён';
		const display = (v: number | null, unit: string) =>
			v === null
				? '—'
				: (unit === 'доля' ? 100 * v : v).toLocaleString('ru-RU', {
						maximumFractionDigits: 2
					}) + (unit === 'доля' ? '%' : ' ' + unit);
		fields['RES_' + code] =
			row?.metrics.some(m=>m.value!==null || m.resultText) ? row.metrics.map((m) => (m.resultText ?? display(m.value, m.unit))).join(' / ') : '—';
		['G', 'S', 'B'].forEach(
			(suffix, k) =>
				(fields['N_' + code + '_' + suffix] =
					row?.metrics
						.map((m) => m.sign + ' ' + display(m.limits[k], m.unit))
						.join(' / ') ?? '—')
		);
	}
	return fields;
}
function processDoc(bytes: Buffer, r: Report, checkKind?: TemplateKind) {
	const zip = new PizZip(bytes);
	if (!zip.file('word/document.xml')) throw Error('Нужен файл Word в формате DOCX');
	let total = 0;
	const seen = new Set<string>(),
		fields = values(r);
	for (const entry of Object.values(zip.files)) {
		const name = entry.name;
		total += Number(
			(entry as unknown as { _data?: { uncompressedSize?: number } })._data
				?.uncompressedSize ?? 0
		);
		if (total > 80 * 1024 * 1024 || /vbaProject|embeddings\/|activeX\/|altChunk/i.test(name))
			throw Error('Шаблон содержит вложения или слишком велик');
	}
	for (const entry of Object.values(zip.files)) {
		if (entry.name.endsWith('.rels') && /TargetMode\s*=\s*["']External/i.test(entry.asText()))
			throw Error('В шаблоне есть внешние ссылки. Вставьте изображения в сам документ');
		if (!/^word\/(document|header\d+|footer\d+)\.xml$/.test(entry.name)) continue;
		const xml = entry.asText();
		if (
			/<!DOCTYPE|<w:(?:altChunk|object)\b|\b(?:DDEAUTO|INCLUDETEXT|INCLUDEPICTURE)\b/i.test(
				xml
			)
		)
			throw Error('Неподдерживаемая вставка в файле Word');
		const doc = parser.parseFromString(xml, 'application/xml'),
			root = doc.documentElement!;
		const paragraphs = elements(root, 'p');
		for (const p of paragraphs) {
			const runs = elements(p, 't').filter((node) => {
				let parent = node.parentNode;
				while (parent && parent !== p) {
					if (parent.nodeName === 'w:p') return false;
					parent = parent.parentNode;
				}
				return true;
			});
			const content = runs.map((n) => n.textContent ?? '');
			const joined = content.join('');
   // Ранее опубликованные отчёты сохраняют свою копию шаблона.
   if(joined.trim()==='Рейтинг приложения'){
    runs[0].textContent='Рейтинг на мероприятии';
    for(const run of runs.slice(1))run.textContent='';
    continue;
   }
			for (const hit of Array.from(joined.matchAll(keyPattern)).reverse()) {
				const key = (hit[1] ?? hit[2]).trim();
				if (!Object.hasOwn(fields, key)) throw Error('Неизвестное поле ' + key);
				seen.add(key);
				const start = hit.index!,
					end = start + hit[0].length;
				let offset = 0;
				for (const [i, old] of content.entries()) {
					const next = offset + old.length;
					if (offset < end && next > start) {
						const text = runs[i].textContent ?? '';
						runs[i].textContent =
							text.slice(0, Math.max(0, start - offset)) +
							(offset <= start ? fields[key] : '') +
							text.slice(Math.max(0, end - offset));
					}
					offset = next;
				}
				const match = /^(?:RES_|N_)(.+?)(?:_([GSB]))?$/.exec(key);
				if (match) {
					const g=groups.find(g=>g.code===match[1]);
					if (!g) continue;
					const row = reportRow(r,g);
					let cell = p.parentNode;
					while (cell && cell.nodeName !== 'w:tc') cell = cell.parentNode;
					if (cell && !row && !checkKind) {
						let tr = cell.parentNode;
						while (tr && tr.nodeName !== 'w:tr') tr = tr.parentNode;
						tr?.parentNode?.removeChild(tr);
					}
					if (cell && row?.medal && match[2] === 'GSB'[MEDALS.indexOf(row.medal)]) {
						const tc = cell as XmlElement;
						let props = elements(tc, 'tcPr')[0];
						if (!props) {
							props = doc.createElementNS(word, 'w:tcPr');
							tc.insertBefore(props, tc.firstChild);
						}
						let shade = elements(props, 'shd')[0];
						if (!shade) {
							shade = doc.createElementNS(word, 'w:shd');
							props.appendChild(shade);
						}
						shade.setAttributeNS(word, 'w:fill', '92D050');
					}
				}
			}
		}
		zip.file(entry.name, new XMLSerializer().serializeToString(doc));
	}
	if (
		checkKind &&
		(!['USER_NAME', 'ФИО', 'ИМЯ', 'USER_ID', 'ID'].some((k) => seen.has(k)) ||
			(checkKind === 'norms' && ![...seen].some((k) => k.startsWith('RES_'))))
	)
		throw Error('Добавьте поле участника и для отчёта хотя бы одно поле результата RES_…');
	return zip;
}
export async function uploadTemplate(file: File, kind: TemplateKind) {
	if (!file.size || file.size > 12 * 1024 * 1024)
		throw Error('Допустимый размер DOCX — до 12 МБ');
	const bytes = Buffer.from(await file.arrayBuffer());
	processDoc(
		bytes,
		{ id: '', firstname: '', gtoId: null, details: [], points: 0, verdict: 'УЧАСТНИК' },
		kind
	);
	return archive(bytes);
}
export async function makeDocument(r: Report, kind: TemplateKind) {
	return processDoc(await templateBytes(kind, r.designs?.[kind]), r).generate({
		type: 'uint8array',
		compression: 'DEFLATE'
	});
}
export function attachment(bytes: Uint8Array, name: string) {
	return new Response(new Uint8Array(bytes), {
		headers: {
			'Content-Type':
				'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
			'Content-Disposition':
				"attachment; filename*=UTF-8''" + encodeURIComponent(name + '.docx'),
			'Cache-Control': 'private, no-store',
			'X-Content-Type-Options': 'nosniff'
		}
	});
}
