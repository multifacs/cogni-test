/** Thresholds apply to submitted responses only; missing RT is distinct from zero. */
import * as m from '$lib/paraglide/messages.js';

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
	if (!times.length) return m.quality_no_answers();
	if (times.some((time) => !Number.isFinite(time) || time < 0)) return m.quality_bad_rt();
	const accepted = times.filter((time) => time >= minimumMs).length;
	const share = accepted / times.length;
	if (inclusive ? share < fraction : share <= fraction)
		return m.quality_min_share({
			min: String(minimumMs),
			mode: inclusive ? m.quality_min_share_at_least() : m.quality_min_share_more(),
			percent: String(fraction * 100),
			accepted: String(accepted),
			total: String(times.length)
		});
	if (dispersion !== undefined) {
		const center = median(times);
		if (
			center <= 0 ||
			median(times.map((time) => Math.abs(time - center))) / center >= dispersion
		)
			return m.quality_rt_variance();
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
