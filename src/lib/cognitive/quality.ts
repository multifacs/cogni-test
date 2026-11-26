/** Thresholds apply to submitted responses only; missing RT is distinct from zero. */
export function median(values: number[]): number {
	const sorted = [...values].sort((a, b) => a - b);
	const i = Math.floor(sorted.length / 2);
	return sorted.length ? (sorted.length % 2 ? sorted[i] : (sorted[i - 1] + sorted[i]) / 2) : 0;
}
export function timingQuality(
	times: number[],
	minimumMs = 300,
	fraction = 0.85,
	dispersion?: number,
	inclusive = false
): boolean {
	if (!times.length || times.some((t) => !Number.isFinite(t) || t < 0)) return false;
	const share = times.filter((t) => t >= minimumMs).length / times.length;
	const center = median(times);
	return (
		(inclusive ? share >= fraction : share > fraction) &&
		(dispersion === undefined ||
			(center > 0 && median(times.map((t) => Math.abs(t - center))) / center < dispersion))
	);
}
export const clampScore = (value: number): number => Math.round(Math.min(100, Math.max(0, value)));
