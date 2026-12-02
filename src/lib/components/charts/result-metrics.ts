import { localeTag } from '$lib/i18n/format';
import * as m from '$lib/paraglide/messages.js';

export function averageTime(times: number[]) {
	return times.length ? times.reduce((sum, time) => sum + time, 0) / times.length : null;
}

// i18n: unit — ЛОКАЛИЗОВАННАЯ строка (m.chart_unit_ms()/m.chart_unit_sec());
// decided by seconds — обе формы ('с'/'s') считаются секундами.
const secondsUnits = new Set(['с', 's']);

export function formatTime(time: number | null, unit = '') {
	return time === null || !Number.isFinite(time)
		? '—'
		: `${time.toLocaleString(localeTag(), { maximumFractionDigits: secondsUnits.has(unit) ? 1 : 0 })} ${unit}`;
}

export function accuracyMetric(correct: number, count: number, label: string = m.metric_accuracy()) {
	return {
		label,
		value: count ? `${Math.round((100 * correct) / count)}%` : '—',
		detail: count ? m.x_of_y({ x: String(correct), y: String(count) }) : undefined
	};
}

export function timeMetric(
	time: number | null,
	label: string = m.metric_avg_time(),
	unit: string = m.chart_unit_ms()
) {
	return { label, value: formatTime(time, unit) };
}
