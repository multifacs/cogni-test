/**
 * Чистые данные сертификата ГТО-М: без DOM, безопасно для SSR и серверных тестов.
 *
 * Содержимое повторяет официальный бланк: заголовок, номер (ГТО-М ID), имя,
 * формулировка статуса и строка «(ГТО-М)». Вёрстка (рамка, орнамент, шрифты)
 * живёт в `generate.ts` и не зависит от этих данных.
 */
import type { GtoVerdict } from '$lib/gto/norms';

export type CertificateData = {
	/** «СЕРТИФИКАТ» */
	headline: string;
	/** «№ 0006» */
	number: string;
	/** Только имя участника, как в эталонном бланке. */
	name: string;
	/** «Награждается …» / «Присваивается статус …» */
	verdictLine: string;
	/** «(ГТО-М)» */
	orgLine: string;
};

export type CertificateInput = {
	/** ГТО-М ID из анкеты (profileSurvey.gtoId). */
	gtoId?: string | null;
	firstname?: string | null;
	verdict: GtoVerdict;
};

const MISSING = '—';

/**
 * Формулировки статуса из эталонных DOCX-шаблонов.
 * Ключи — значения `GtoVerdict`.
 */
export const VERDICT_LINES: Record<GtoVerdict, string> = {
	ЗОЛОТО: 'Награждается ЗОЛОТЫМ знаком отличия тестирования «Ментально готов к труду и обороне»',
	СЕРЕБРО:
		'Награждается СЕРЕБРЯНЫМ знаком отличия тестирования «Ментально готов к труду и обороне»',
	БРОНЗА: 'Награждается БРОНЗОВЫМ знаком отличия тестирования «Ментально готов к труду и обороне»',
	УЧАСТНИК: 'Присваивается статус УЧАСТНИКА тестирования «Ментально готов к труду и обороне»'
};

/** Собирает текстовое содержимое бланка. */
export function buildCertificateData(input: CertificateInput): CertificateData {
	const id = String(input.gtoId ?? '').trim();
	const firstname = String(input.firstname ?? '').trim();

	return {
		headline: 'СЕРТИФИКАТ',
		number: id.length > 0 ? `№ ${id}` : `№ ${MISSING}`,
		name: firstname.length > 0 ? firstname : MISSING,
		verdictLine: VERDICT_LINES[input.verdict] ?? VERDICT_LINES['УЧАСТНИК'],
		orgLine: '(ГТО-М)'
	};
}
