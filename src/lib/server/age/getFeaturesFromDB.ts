import { isVersionedResult } from '$lib/cognitive/versions';
import type { StreamTrial } from '$lib/cognitive/stream';
import { getLastResult } from '$lib/server/db/controllers/result';
import type { SessionResult } from '$lib/shared/metrics';

export async function getFeaturesFromDB(userId: string) {
	const [munsterberg, stroop, swallow] = await Promise.all([
		getLastResult('munsterberg', userId),
		getLastResult('stroop', userId),
		getLastResult('swallow', userId)
	]);
	const testMetrics: Record<string, number | null> = {};

	const munsterTimes = reactionTimes(munsterberg, (trial) => {
		const findings = JSON.parse(trial.response ?? '[]') as { target: number; time: number }[];
		// 2.0 stores timestamps since the board appeared; the model uses intervals.
		return findings.map(({ time }, i) => time - (findings[i - 1]?.time ?? 0));
	});
	if (munsterTimes.length) testMetrics.munster_mean_attempt_time = avg(munsterTimes);

	const stroopTimes = reactionTimes(stroop);
	if (stroopTimes.length) testMetrics.stroop_var_attempt_time = variance(stroopTimes);

	const swallowTimes = reactionTimes(
		swallow,
		(trial) => (trial.stimulus.reverse && trial.rt !== null ? [trial.rt] : []),
		(attempt) => attempt.background === 'red'
	);
	if (swallowTimes.length) testMetrics.swallow_time_red = avg(swallowTimes);

	return testMetrics;
}

function reactionTimes(
	run: SessionResult | null,
	trialTimes: (trial: StreamTrial) => number[] = (trial) => (trial.rt === null ? [] : [trial.rt]),
	includeLegacy: (attempt: SessionResult['attempts'][number]) => boolean = () => true
): number[] {
	if (!run) return [];
	const ms = isVersionedResult(run)
		? (run.attempts as unknown as StreamTrial[]).flatMap(trialTimes)
		: run.attempts.filter(includeLegacy).map((attempt) => attempt.time ?? 0);
	return ms.map((time) => time / 1000);
}

function avg(values: number[]) {
	return values.reduce((sum, value) => sum + value, 0) / values.length;
}

function variance(values: number[]) {
	const mean = avg(values);
	return avg(values.map((value) => (value - mean) ** 2));
}
