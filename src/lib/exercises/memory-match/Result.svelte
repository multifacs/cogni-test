<script lang="ts">
	import ResultMetrics from '$lib/components/charts/ResultMetrics.svelte';
	import {
		accuracyMetric,
		averageTime,
		formatTime,
		timeMetric
	} from '$lib/components/charts/result-metrics';
	import type { MemoryMatchSummaryRow } from './types';
	import * as m from '$lib/paraglide/messages.js';
	import type { ExerciseResults } from '$lib/exercises/types';
	import ResultsChart from './ResultsChart.svelte';

	let {
		results
	}: {
		results: ExerciseResults;
	} = $props();

	const chartData = $derived(
		results.map((r_raw) => {
			const r = r_raw as MemoryMatchSummaryRow;
			return {
				stage: r.stage,
				durationMs: r.durationMs,
				cardsCount: r.cardsCount,
				flipsCount: r.flipsCount,
				mistakes: r.mistakes
			};
		})
	);

	const pairs = $derived(chartData.reduce((n, row) => n + row.cardsCount / 2, 0));
	const mistakes = $derived(chartData.reduce((n, row) => n + row.mistakes, 0));
</script>

<div class="w-full space-y-4">
	<ResultMetrics
		metrics={[
			accuracyMetric(pairs, pairs + mistakes, m.mm_metric_pair_accuracy()),
			timeMetric(
				averageTime(chartData.map((row) => row.durationMs / 1000)),
				m.mm_metric_avg_stage_time(),
				m.chart_unit_sec()
			)
		]}
	/>
	<ResultsChart perStage={chartData} />
</div>
