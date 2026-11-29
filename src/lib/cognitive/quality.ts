/** Thresholds apply to submitted responses only; missing RT is distinct from zero. */
export function median(values: number[]): number {
	const sorted = [...values].sort((a, b) => a - b);
	const i = Math.floor(sorted.length / 2);
	return sorted.length ? (sorted.length % 2 ? sorted[i] : (sorted[i - 1] + sorted[i]) / 2) : 0;
}
export function timingInvalidReason(
	times: number[],
	minimumMs = 300,
	fraction = 0.85,
	dispersion?: number,
	inclusive = false
): string | null {
	if (!times.length) return 'Нет записанных ответов.';
	if (times.some((time) => !Number.isFinite(time) || time < 0))
		return 'Некорректное время реакции.';
	const accepted = times.filter((time) => time >= minimumMs).length;
	const share = accepted / times.length;
	if (inclusive ? share < fraction : share <= fraction)
		return `Ответов с временем реакции от ${minimumMs} мс должно быть ${inclusive ? 'не меньше' : 'больше'} ${fraction * 100}% (${accepted} из ${times.length}).`;
	if (dispersion !== undefined) {
		const center = median(times);
		if (
			center <= 0 ||
			median(times.map((time) => Math.abs(time - center))) / center >= dispersion
		)
			return 'Время реакции слишком сильно различалось от ответа к ответу.';
	}
	return null;
}

export function timingQuality(
	times: number[],
	minimumMs = 300,
	fraction = 0.85,
	dispersion?: number,
	inclusive = false
) {
	return timingInvalidReason(times, minimumMs, fraction, dispersion, inclusive) === null;
}
export const clampScore = (value: number): number => Math.round(Math.min(100, Math.max(0, value)));
