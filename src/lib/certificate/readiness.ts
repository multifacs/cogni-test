/**
 * Готовность сертификата ГТО-М.
 *
 * Сертификат доступен только когда администратор выставил итоговый вердикт
 * и заполнил все «кабинетные» метрики, которые нельзя получить из тестов:
 * баланс, лабиринты, кнопочный тест и логику.
 *
 * Модуль чистый и SSR-безопасный.
 */

export type CertificateReadinessInput = {
	verdict?: string | null;
	balanceTest?: string | null;
	mazeQ1?: number | null;
	mazeQ2?: number | null;
	mazeQ3?: number | null;
	mazeVRNumber?: number | null;
	buttonTestNumber?: number | null;
	logic?: number | null;
};

export type CertificateReadiness = {
	ready: boolean;
	/** Человекочитаемые названия незаполненных полей, в порядке проверки. */
	missing: string[];
};

const REQUIRED_FIELDS: {
	key: keyof CertificateReadinessInput;
	label: string;
}[] = [
	{ key: 'verdict', label: 'Итоговый вердикт' },
	{ key: 'balanceTest', label: 'Тест на баланс' },
	{ key: 'mazeQ1', label: 'Лабиринт Q1' },
	{ key: 'mazeQ2', label: 'Лабиринт Q2' },
	{ key: 'mazeQ3', label: 'Лабиринт Q3' },
	{ key: 'mazeVRNumber', label: 'Лабиринт VR №' },
	{ key: 'buttonTestNumber', label: 'Кнопочный тест №' },
	{ key: 'logic', label: 'Логика' }
];

function isFilled(value: unknown): boolean {
	if (value === null || value === undefined) return false;
	if (typeof value === 'string') return value.trim().length > 0;
	if (typeof value === 'number') return Number.isFinite(value);
	return false;
}

/** Проверяет, можно ли уже выдавать сертификат участнику. */
export function certificateReadiness(input: CertificateReadinessInput): CertificateReadiness {
	const missing = REQUIRED_FIELDS.filter((field) => !isFilled(input[field.key])).map(
		(field) => field.label
	);
	return { ready: missing.length === 0, missing };
}
