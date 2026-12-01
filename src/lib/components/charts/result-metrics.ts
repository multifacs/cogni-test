import { localeTag } from '$lib/i18n/format';
export function averageTime(times: number[]) {
	return times.length ? times.reduce((sum, time) => sum + time, 0) / times.length : null;
}

export function formatTime(time: number | null, unit = 'мс') {
	return time === null || !Number.isFinite(time)
		? '—'
		: `${time.toLocaleString(localeTag(), { maximumFractionDigits: unit === 'с' ? 1 : 0 })} ${unit}`;
}

export function accuracyMetric(correct: number, count: number, label = 'Точность') {
	return {
		label,
		value: count ? `${Math.round((100 * correct) / count)}%` : '—',
		detail: count ? `${correct} из ${count}` : undefined
	};
}

export function timeMetric(time: number | null, label = 'Среднее время', unit = 'мс') {
	return { label, value: formatTime(time, unit) };
}
