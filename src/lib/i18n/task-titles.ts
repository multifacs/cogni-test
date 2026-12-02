import * as m from '$lib/paraglide/messages.js';
import { getLocale } from '$lib/paraglide/runtime';

/**
 * i18n (Фаза 2.3): канонические названия страниц тестов/упражнений.
 *
 * Раньше названия лежали литералами в `src/lib/tests/index.ts`,
 * `src/lib/exercises/index.ts` и `catalog.json`; теперь единственный
 * источник — сообщения Paraglide (messages/{ru,en}.json).
 *
 * ВАЖНО: карты хранят ФУНКЦИИ, а не строки. Модуль кешируется на сервере
 * между запросами, а локаль Paraglide request-scoped (AsyncLocalStorage) —
 * инлайн значений («const TITLES = { stroop: m.test_title_stroop() }»)
 * заморозил бы локаль первого запроса навсегда. Вызов делается в момент
 * рендера/материализации.
 *
 * Паттерн spread ({...t}) НЕ переносит геттеры как функции — поэтому знания
 * достаются только через экспортированные ниже функции в точке использования.
 */

const NBSP = '\u00A0';

const TEST_TITLES: Record<string, () => string> = {
	ravenMatrices: m.exercise_title_raven_matrices,
	stroop: m.test_title_stroop,
	math: m.test_title_math,
	munsterberg: m.test_title_munsterberg,
	campimetry: m.test_title_campimetry,
	memory: m.test_title_memory,
	swallow: m.test_title_swallow,
	numericStroop: m.test_title_numeric_stroop
};

const TEST_LABELS: Record<string, () => string> = {
	stroop: m.test_label_stroop,
	munsterberg: m.test_label_munsterberg,
	campimetry: m.test_label_campimetry,
	swallow: m.test_label_swallow
};

// Протокольные типы (protocol/config.ts) + «обычные» упражнения.
// В catalog.json id протокольных — snake_case, слаги URL — тоже.
const EXERCISE_TITLES: Record<string, () => string> = {
	verbal_classification: m.exercise_title_verbal_classification,
	anti_munsterberg: m.exercise_title_anti_munsterberg,
	lexical_decision: m.exercise_title_lexical_decision,
	sum_matrix: m.exercise_title_sum_matrix,
	memory_matrix: m.exercise_title_memory_matrix,
	color_lightness: m.exercise_title_color_lightness,
	color_saturation: m.exercise_title_color_saturation,
	color_distance: m.exercise_title_color_distance,
	motor_button: m.exercise_title_motor_button,
	'word-morphing': m.exercise_title_word_morphing,
	campimetry: m.exercise_title_campimetry,
	'memory-match': m.exercise_title_memory_match,
	'nback-stream': m.exercise_title_nback_stream,
	'raven-matrices': m.exercise_title_raven_matrices,
	emoji: m.exercise_title_emoji,
	attention: m.exercise_title_attention,
	pictures: m.exercise_title_pictures,
	numbers: m.exercise_title_numbers,
	flanker: m.exercise_title_flanker,
	letters: m.exercise_title_letters,
	rhythm: m.exercise_title_rhythm,
	'dot-position': m.exercise_title_dot_position,
	rotation: m.exercise_title_rotation,
	'corsi-block': m.exercise_title_corsi_block,
	origami: m.exercise_title_origami,
	simon: m.exercise_title_simon,
	'syllable-formation': m.exercise_title_syllable_formation
};

const EXERCISE_LABELS: Record<string, () => string> = {
	campimetry: m.exercise_label_campimetry,
	// Эти два упражнения — стимулы пока только RU (dictionary.json /
	// lexical-approved.json, банк не локализован). В EN-локали карточка
	// помечается как неполная; в RU — без лейбла (как раньше).
	verbal_classification: () => (getLocale() === 'en' ? m.exercise_label_incomplete_en() : NBSP),
	lexical_decision: () => (getLocale() === 'en' ? m.exercise_label_incomplete_en() : NBSP)
};

/** Локализованный заголовок теста по его типу (tests[index].name, catalog task id). */
export function testTitle(name: string): string {
	return TEST_TITLES[name]?.() ?? '';
}

/** Локализованный подзаголовок теста; '\u00A0' сохраняет старое поведение «нет лейбла». */
export function testLabel(name: string): string {
	return TEST_LABELS[name]?.() ?? NBSP;
}

/** Локализованный заголовок упражнения/протокольного типа по слагу (catalog task id). */
export function exerciseTitle(name: string): string {
	return EXERCISE_TITLES[name]?.() ?? '';
}

/** Локализованный подзаголовок упражнения; '\u00A0' — нет лейбла. */
export function exerciseLabel(name: string): string {
	return EXERCISE_LABELS[name]?.() ?? NBSP;
}

export function canonicalTestTitle(name: string): string {
	return testLabel(name).trim() || testTitle(name);
}

/** Заголовок trainer-версии теста: "{Название} 2.0". */
export function trainerTitle(testName: string): string {
	return m.trainer_title_2_0({ title: testTitle(testName) });
}

/**
 * Универсальный заголовок любой задачи catalog.json по {id, section}.
 * Серверные контроллеры материализуют названия через эту функцию внутри
 * request-контекста, поэтому локаль корректна.
 */
export function taskTitle(task: { id: string; section: string; title: string }): string {
	if (task.section === 'tests') {
		const base = testTitle(task.id);
		return base || task.title; // фолбэк на русский из catalog — безопасно для unknown id
	}
	const ex = exerciseTitle(task.id);
	return ex || task.title;
}

/** taskTitle + суффикс «2.0» для trainer-версий тестов (исторический контракт контроллеров). */
export function trainerTaskTitle(task: { id: string; section: string; title: string }): string {
	if (task.section === 'tests') return trainerTitle(task.id);
	return taskTitle(task);
}
