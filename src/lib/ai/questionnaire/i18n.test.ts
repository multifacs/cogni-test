import { describe, expect, it } from 'vitest';
import {
	AI_SURVEY_EN_LABELS,
	AI_MACHINE_TRANSLATION_DISCLAIMER,
	aiSurveyIntro,
	aiSurveyLabel
} from './i18n';
import { AI_SURVEY_QUESTIONS, MATRIX_SCALE } from './questions';

/**
 * EN-чertеж анкеты начали вести в display-словаре (i18n.ts): если строка из
 * questions.ts не имеет EN-варианта, EN-локаль молча покажет русский текст.
 * Тест fail-fast ловит рассинхронизацию каталогов.
 */

/** Все отображаемые RU-строки анкеты. */
function collectRuStrings(): Set<string> {
	const out = new Set<string>();
	for (const q of AI_SURVEY_QUESTIONS) {
		out.add(q.block);
		out.add(q.text);
		if (q.type === 'single' || q.type === 'multi') {
			for (const opt of q.options) out.add(opt);
			if (q.other) out.add(q.other.label);
			if (q.type === 'multi' && q.none) out.add(q.none.label);
		}
		if (q.type === 'matrix') {
			for (const row of q.rows) out.add(row);
		}
	}
	// Шкала матрицы: цифры 1–5 language-neutral, перевод нужен только «Затрудняюсь ответить»
	for (const scale of MATRIX_SCALE) {
		if (scale.length > 1) out.add(scale);
	}
	// Подписи рендера, которых нет в questions.ts (MatrixScale.shortLabel, AiQuestionCard placeholders)
	out.add('Затрудняюсь');
	out.add('Ваш ответ');
	out.add('Число');
	return out;
}

describe('AI survey display dictionary (i18n.ts)', () => {
	it('каждая отображаемая строка анкеты имеет EN-вариант', () => {
		const missing: string[] = [];
		for (const ru of collectRuStrings()) {
			if (!(ru in AI_SURVEY_EN_LABELS)) missing.push(ru);
		}
		expect(missing).toEqual([]);
	});

	it('EN-варианты не перекрывают друг друга (ключи уникальны)', () => {
		const values = Object.values(AI_SURVEY_EN_LABELS);
		expect(new Set(values).size).toBe(values.length);
	});

	it('ru-локаль и незнакомая строка — оригинал без изменений', () => {
		expect(aiSurveyLabel('Затрудняюсь ответить')).toBe('Затрудняюсь ответить');
		expect(aiSurveyLabel('несуществующая строка')).toBe('несуществующая строка');
	});

	it('ru-интро возвращается без дисклеймера (базовая локаль vitest)', () => {
		const intro = aiSurveyIntro();
		expect(intro.startsWith('Добрый день!')).toBe(true);
		expect(intro).not.toMatch(/machine translation/i);
	});

	it('дисклеймер машинного перевода присутствует в каталоге', () => {
		expect(AI_MACHINE_TRANSLATION_DISCLAIMER).toMatch(/machine translation/i);
	});
});
