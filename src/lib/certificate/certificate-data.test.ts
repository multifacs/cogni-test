import { describe, expect, test } from 'vitest';
import { VERDICT_LINES, buildCertificateData, type CertificateInput } from './certificate-data';
import { buildCertificateSvg } from './generate';

function makeInput(overrides: Partial<CertificateInput> = {}): CertificateInput {
	return {
		gtoId: '0006',
		firstname: 'Дмитрий',
		verdict: 'СЕРЕБРО',
		...overrides
	};
}

describe('buildCertificateData', () => {
	test('собирает четыре строки эталонного бланка', () => {
		expect(buildCertificateData(makeInput())).toEqual({
			headline: 'СЕРТИФИКАТ',
			number: '№ 0006',
			name: 'Дмитрий',
			verdictLine:
				'Награждается СЕРЕБРЯНЫМ знаком отличия тестирования «Ментально готов к труду и обороне»',
			orgLine: '(ГТО-М)'
		});
	});

	test('только имя: фамилия не попадает на бланк', () => {
		const data = buildCertificateData(makeInput({ firstname: ' Дмитрий ' }));
		expect(data.name).toBe('Дмитрий');
		expect(data.name).not.toContain('Иванов');
	});

	test('пустое имя → прочерк', () => {
		expect(buildCertificateData(makeInput({ firstname: '  ' })).name).toBe('—');
		expect(buildCertificateData(makeInput({ firstname: null })).name).toBe('—');
	});

	test('отсутствующий ID → «№ —»', () => {
		expect(buildCertificateData(makeInput({ gtoId: null })).number).toBe('№ —');
		expect(buildCertificateData(makeInput({ gtoId: '  ' })).number).toBe('№ —');
	});

	test.each([
		['ЗОЛОТО', 'ЗОЛОТЫМ'],
		['СЕРЕБРО', 'СЕРЕБРЯНЫМ'],
		['БРОНЗА', 'БРОНЗОВЫМ'],
		['УЧАСТНИК', 'статус УЧАСТНИКА']
	] as const)('вердикт %s → %s', (verdict, expected) => {
		const line = buildCertificateData(makeInput({ verdict })).verdictLine;
		expect(line).toBe(VERDICT_LINES[verdict]);
		expect(line).toContain(expected);
	});

	test('participant не получает формулировку награждения', () => {
		const line = buildCertificateData(makeInput({ verdict: 'УЧАСТНИК' })).verdictLine;
		expect(line).toContain('Присваивается статус УЧАСТНИКА');
		expect(line).not.toContain('Награждается');
	});

	test('чистая функция: одинаковый вход → одинаковый выход', () => {
		expect(buildCertificateData(makeInput())).toEqual(buildCertificateData(makeInput()));
	});
});

describe('buildCertificateData: EN-черновик (машинный перевод)', () => {
	test('EN-бланк переводит тексты и добавляет дисклеймер', () => {
		const data = buildCertificateData(makeInput(), 'en');
		expect(data.headline).toBe('CERTIFICATE');
		expect(data.number).toBe('No. 0006');
		expect(data.name).toBe('Дмитрий');
		expect(data.verdictLine).toContain('SILVER');
		expect(data.verdictLine).not.toContain('СЕРЕБРЯНЫМ');
		expect(data.orgLine).toBe('(GTO-M)');
		expect(data.disclaimer).toMatch(/machine translation/i);
	});

	test('RU — официальный бланк, без дисклеймера', () => {
		const data = buildCertificateData(makeInput());
		expect(data.headline).toBe('СЕРТИФИКАТ');
		expect(data.disclaimer).toBeUndefined();
	});

	test('все вердикты имеют EN-формулировку', () => {
		for (const verdict of ['ЗОЛОТО', 'СЕРЕБРО', 'БРОНЗА', 'УЧАСТНИК'] as const) {
			const line = buildCertificateData(makeInput({ verdict }), 'en').verdictLine;
			expect(line.length).toBeGreaterThan(0);
			expect(line).not.toMatch(/[А-Яа-яЁё]/);
		}
	});

	test('SVG EN-бланка содержит дисклеймер мелким кеглем', () => {
		const svg = buildCertificateSvg(buildCertificateData(makeInput(), 'en'));
		expect(svg).toContain('Machine translation');
		expect(svg).toContain('font-size="11"');
	});

	test('SVG RU-бланка не содержит дисклеймера', () => {
		const svg = buildCertificateSvg(buildCertificateData(makeInput()));
		expect(svg).not.toContain('Machine translation');
	});
});

describe('buildCertificateSvg', () => {
	test('A4 landscape в px: соотношение сторон 297/210', () => {
		const svg = buildCertificateSvg(buildCertificateData(makeInput()));
		const match = svg.match(/^<svg[^>]*width="([\d.]+)"[^>]*height="([\d.]+)"/);
		expect(match).not.toBeNull();
		const [width, height] = [Number(match![1]), Number(match![2])];
		expect(width).toBeCloseTo(297 * (96 / 25.4), 1);
		expect(height).toBeCloseTo(210 * (96 / 25.4), 1);
		expect(width / height).toBeCloseTo(297 / 210, 5);
	});

	test('содержит эталонный текст и классические элементы бланка', () => {
		const svg = buildCertificateSvg(buildCertificateData(makeInput()));
		expect(svg).toContain('СЕРТИФИКАТ');
		expect(svg).toContain('№ 0006');
		expect(svg).toContain('Дмитрий');
		expect(svg).toContain('СЕРЕБРЯНЫМ');
		expect(svg).toContain('(ГТО-М)');
		expect(svg).toContain('<rect'); // рамка
	});

	test('не содержит таблицы метрик, даты, подписи и печати', () => {
		const svg = buildCertificateSvg(buildCertificateData(makeInput()));
		expect(svg).not.toContain('РЕЗУЛЬТАТЫ ТЕСТОВ');
		expect(svg).not.toContain('Последовательность слов');
		expect(svg).not.toContain('подпись');
		expect(svg).not.toContain('печать');
		expect(svg).not.toContain('2026');
	});

	test('экранирует XML-спецсимволы из данных', () => {
		const svg = buildCertificateSvg(
			buildCertificateData(makeInput({ firstname: 'Дмитрий & <script>' }))
		);
		expect(svg).toContain('Дмитрий &amp; &lt;script&gt;');
		expect(svg).not.toContain('<script>');
	});

	test('Participant-вердикт не содержит «Награждается»', () => {
		const svg = buildCertificateSvg(buildCertificateData(makeInput({ verdict: 'УЧАСТНИК' })));
		expect(svg).toContain('Присваивается статус УЧАСТНИКА');
		expect(svg).not.toContain('Награждается');
	});
});
