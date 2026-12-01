import * as m from '$lib/paraglide/messages.js';

/** Instructions addressed to the participant; protocol specifications stay in catalog.json. */
// i18n (Фаза 2): инструкции — типизированные сообщения Paraglide. Record-контракт
// сохранён (instructions[slug]), но значения ленивые: модуль кешируется на сервере
// между запросами, а локаль request-scoped — инлайн строк захватил бы локаль
// первого запроса навсегда.
const INSTRUCTION_MESSAGES: Record<string, () => string> = {
	stroop: m.instruction_stroop,
	math: m.instruction_math,
	swallow: m.instruction_swallow,
	numericStroop: m.instruction_numeric_stroop,
	memory: m.instruction_memory,
	munsterberg: m.instruction_munsterberg,
	anti_munsterberg: m.instruction_anti_munsterberg,
	attention: m.instruction_attention,
	'nback-stream': m.instruction_nback_stream,
	flanker: m.instruction_flanker,
	simon: m.instruction_simon,
	numbers: m.instruction_numbers,
	letters: m.instruction_letters,
	'corsi-block': m.instruction_corsi_block,
	'raven-matrices': m.instruction_raven_matrices,
	rotation: m.instruction_rotation,
	origami: m.instruction_origami,
	verbal_classification: m.instruction_verbal_classification,
	lexical_decision: m.instruction_lexical_decision,
	sum_matrix: m.instruction_sum_matrix,
	memory_matrix: m.instruction_memory_matrix,
	color_lightness: m.instruction_color_lightness,
	color_saturation: m.instruction_color_saturation,
	color_distance: m.instruction_color_distance,
	motor_button: m.instruction_motor_button,
	campimetry: m.instruction_campimetry,
	'memory-match': m.instruction_memory_match,
	pictures: m.instruction_pictures,
	rhythm: m.instruction_rhythm,
	'dot-position': m.instruction_dot_position,
	'word-morphing': m.instruction_word_morphing,
	'syllable-formation': m.instruction_syllable_formation
};

export const instructions: Record<string, string> = Object.defineProperties(
	{},
	Object.fromEntries(
		Object.entries(INSTRUCTION_MESSAGES).map(([key, fn]) => [
			key,
			{
				get: () => fn(),
				enumerable: true
			}
		])
	)
);
