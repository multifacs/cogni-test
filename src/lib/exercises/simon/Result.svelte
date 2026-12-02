<script lang="ts">
	import * as m from '$lib/paraglide/messages.js';
	import ResultMetrics from '$lib/components/charts/ResultMetrics.svelte';
	import { accuracyMetric, averageTime, timeMetric } from '$lib/components/charts/result-metrics';
	import type { SimonResult } from './types';
	import ResultsChart from './ResultsChart.svelte';

	let { results }: { results: SimonResult[]; meta?: Record<string, string> | null } = $props();
	const answers = $derived(results.filter((row) => !row.timedOut));
	const mean = (rows: SimonResult[]) =>
		averageTime(
			rows
				.filter((row) => row.isCorrect && row.responseTimeMs >= 300)
				.map((row) => row.responseTimeMs)
		);
	const metrics = (rows: SimonResult[], meanTime: number | null) => [
		accuracyMetric(rows.filter((row) => row.isCorrect).length, rows.length),
		timeMetric(meanTime)
	];
</script>

<div class="w-full space-y-4">
	<h3 class="font-semibold text-slate-900">{m.res_attempt_summary()}</h3>
	<ResultMetrics metrics={metrics(answers, mean(answers))} />
	{#each [1, 2, 3] as part (part)}
		{@const rows = answers.filter((row) => row.block === part)}
		{@const meanTime = mean(rows)}
		<section class="space-y-2 rounded-xl border border-slate-200 p-3">
			<h3 class="text-sm font-semibold text-slate-900">{m.res_part({ part })}</h3>
			<ResultMetrics metrics={metrics(rows, meanTime)} />
			<ResultsChart results={rows} {part} mean={meanTime} />
		</section>
	{/each}
</div>
