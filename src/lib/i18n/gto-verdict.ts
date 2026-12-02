import * as m from '$lib/paraglide/messages.js';
import type { GtoVerdict } from '$lib/gto/norms';

/**
 * i18n (Фаза 2.4): человекочитаемые вердикты ГТО-М.
 *
 * ВАЖНО: enum-литералы «ЗОЛОТО» | «СЕРЕБРО» | «БРОНЗА» | «УЧАСТНИК» —
 * значения в БД (CHECK-констрейнт schema) и wire-контракт; они НЕ переводятся.
 * Локализуется только отображение — этой функцией.
 *
 * Сертификат (jsPDF) намеренно НЕ локализуется: официальный документ
 * программы ГТО-М печатается на русском (certificate-data.ts).
 */
export function verdictLabel(verdict: GtoVerdict | string | null | undefined): string {
	switch (verdict) {
		case 'ЗОЛОТО':
			return m.verdict_gold();
		case 'СЕРЕБРО':
			return m.verdict_silver();
		case 'БРОНЗА':
			return m.verdict_bronze();
		case 'УЧАСТНИК':
			return m.verdict_participant();
		default:
			return verdict ?? '—';
	}
}
