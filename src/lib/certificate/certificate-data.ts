/**
 * Чистые данные сертификата ГТО-М: без DOM, безопасно для SSR и серверных тестов.
 *
 * Содержимое повторяет официальный бланк: заголовок, номер (ГТО-М ID), имя,
 * формулировка статуса и строка «(ГТО-М)». Вёрстка (рамка, орнамент, шрифты)
 * живёт в `generate.ts` и не зависит от этих данных.
 *
 * locale='en' — МАШИННЫЙ ПЕРЕВОД бланка (черновик): формулировка статуса
 * переводится, под ней добавляется строка-дисклеймер. Юридически значима
 * только русская версия.
 */
import type { GtoVerdict } from '$lib/gto/norms';

export type CertificateLocale = 'ru' | 'en';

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
	/** Мелкий дисклеймер под формулировкой — только EN-черновик (машинный перевод). */
	disclaimer?: string;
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

/** EN-черновик формулировок (машинный перевод, требует ревью владельцев программы ГТО-М). */
export const VERDICT_LINES_EN: Record<GtoVerdict, string> = {
	ЗОЛОТО:
		'Is awarded the GOLD badge of distinction of the testing “Mentally Ready for Labor and Defense”',
	СЕРЕБРО:
		'Is awarded the SILVER badge of distinction of the testing “Mentally Ready for Labor and Defense”',
	БРОНЗА:
		'Is awarded the BRONZE badge of distinction of the testing “Mentally Ready for Labor and Defense”',
	УЧАСТНИК:
		'Is granted the PARTICIPANT status of the testing “Mentally Ready for Labor and Defense”'
};

/** Дисклеймер машинного перевода — только для EN-черновика бланка. */
export const CERTIFICATE_MACHINE_TRANSLATION_DISCLAIMER =
	'Machine translation of the official Russian document; the Russian version is authoritative.';

/** Собирает текстовое содержимое бланка. */
export function buildCertificateData(
	input: CertificateInput,
	locale: CertificateLocale = 'ru'
): CertificateData {
	const id = String(input.gtoId ?? '').trim();
	const firstname = String(input.firstname ?? '').trim();
	const verdict = VERDICT_LINES[input.verdict] ?? VERDICT_LINES['УЧАСТНИК'];

	if (locale === 'en') {
		return {
			headline: 'CERTIFICATE',
			number: id.length > 0 ? `No. ${id}` : `No. ${MISSING}`,
			name: firstname.length > 0 ? firstname : MISSING,
			verdictLine: VERDICT_LINES_EN[input.verdict] ?? VERDICT_LINES_EN['УЧАСТНИК'],
			orgLine: '(GTO-M)',
			disclaimer: CERTIFICATE_MACHINE_TRANSLATION_DISCLAIMER
		};
	}

	return {
		headline: 'СЕРТИФИКАТ',
		number: id.length > 0 ? `№ ${id}` : `№ ${MISSING}`,
		name: firstname.length > 0 ? firstname : MISSING,
		verdictLine: verdict,
		orgLine: '(ГТО-М)'
	};
}
