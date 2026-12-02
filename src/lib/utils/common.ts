import * as m from '$lib/paraglide/messages.js';

// i18n (Фаза 2): перевод внутренних EN-ключей (id цветов/скиллов/этапов) через
// типизированные сообщения Paraglide. Контракт прежний: известный ключ →
// локализованное значение, неизвестный → ключ как есть, пусто → ''.
// Локаль разрешается в момент вызова (request-scoped на сервере), поэтому
// в карте лежат функции, а не строки.
const MESSAGES: Record<string, () => string> = {
	red: m.color_red,
	cyan: m.color_cyan,
	green: m.color_green,
	magenta: m.color_magenta,
	blue: m.color_blue,
	yellow: m.color_yellow,

	black: m.color_black,
	white: m.color_white,
	'dark-magenta': m.color_dark_magenta,
	'light-magenta': m.color_light_magenta,
	'dark-blue': m.color_dark_blue,
	'light-blue': m.color_light_blue,
	'dark-green': m.color_dark_green,
	'light-green': m.color_light_green,
	'dark-red': m.color_dark_red,
	'light-red': m.color_light_red,
	'dark-yellow': m.color_dark_yellow,
	'light-yellow': m.color_light_yellow,

	stage: m.stage_label,
	'stage 0': m.stage_attempts,
	'stage 1': () => m.stage_n({ n: 1 }),
	'stage 2': () => m.stage_n({ n: 2 }),
	'stage 3': () => m.stage_n({ n: 3 }),

	executive_function: m.skill_executive_function,
	memory: m.skill_memory,
	attention: m.skill_attention,
	thinking: m.skill_thinking,
	reaction_speed: m.skill_reaction_speed,
	verbal_function: m.skill_verbal_function,
	spacial_perception: m.skill_spacial_perception,
	short_memory: m.skill_short_memory,
	working_memory: m.skill_working_memory,
	long_memory: m.skill_long_memory,
	color_perception: m.skill_color_perception
};

export function translate(word: string): string {
	if (word && word in MESSAGES) return MESSAGES[word]();
	if (word && !(word in MESSAGES)) return word;
	return '';
}

export function clamp(n: number, min: number, max: number) {
	return Math.min(Math.max(n, min), max);
}

export function getMedian(values: number[]) {
	if (values.length === 0) return 0;

	const sorted = [...values].sort((a, b) => a - b);
	const mid = Math.floor(sorted.length / 2);
	return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

export const delay = (delayInms: number) => {
	return new Promise((resolve) => setTimeout(resolve, delayInms));
};

export function shuffle<T>(array: Array<T>) {
	let currentIndex = array.length;

	// While there remain elements to shuffle...
	while (currentIndex != 0) {
		// Pick a remaining element...
		const randomIndex = Math.floor(Math.random() * currentIndex);
		currentIndex--;

		// And swap it with the current element.
		[array[currentIndex], array[randomIndex]] = [array[randomIndex], array[currentIndex]];
	}
}

export function getCSSVar(variable: string): string {
	return window.getComputedStyle(document.body).getPropertyValue(variable);
}

/**
 * Форматирует дату в формате "дд-мм-гггг чч:мм" (локальное время пользователя).
 * @param dateString - Дата в формате "2025-04-15 07:46:18.974 +00:00" или аналогичном.
 * @returns Строка в формате "15-04-2025 12:00" (в локальном часовом поясе).
 */
/** SQLite CURRENT_TIMESTAMP format: UTC wall-clock without timezone marker. */
const SQLITE_TIMESTAMP_RE = /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/;

function parseTimestamp(dateString: string): Date {
	// Zone-less SQLite timestamps are UTC; everything else (ISO with Z or offset) parses natively.
	if (SQLITE_TIMESTAMP_RE.test(dateString)) {
		return new Date(dateString.replace(' ', 'T') + 'Z');
	}
	return new Date(dateString);
}

export function formatUserLocalDate(dateString: string): string {
	const date = parseTimestamp(dateString);

	if (isNaN(date.getTime())) {
		throw new Error('Invalid date format');
	}

	// Получаем локальные день, месяц, год, часы и минуты
	const day = String(date.getDate()).padStart(2, '0');
	const month = String(date.getMonth() + 1).padStart(2, '0'); // Месяцы 0-11
	const year = date.getFullYear();
	const hours = String(date.getHours()).padStart(2, '0');
	const minutes = String(date.getMinutes()).padStart(2, '0');

	return `${day}.${month}.${year} ${hours}:${minutes}`;
}

export function formatDateLog(date: Date): string {
	const day = String(date.getDate()).padStart(2, '0');
	const month = String(date.getMonth() + 1).padStart(2, '0');
	const year = date.getFullYear();

	const hours = String(date.getHours()).padStart(2, '0');
	const minutes = String(date.getMinutes()).padStart(2, '0');
	const seconds = String(date.getSeconds()).padStart(2, '0');

	return `${day}.${month}.${year} ${hours}:${minutes}:${seconds}`;
}
