<script lang="ts">
	import ResultMetrics from '$lib/components/charts/ResultMetrics.svelte';
	import { accuracyMetric, averageTime, timeMetric } from '$lib/components/charts/result-metrics';
	import ResultsChart from './ResultsChart.svelte';
	import type { ExerciseResults } from '$lib/exercises/types';
	import type { NBackTrialRow } from './types';
	import { domainLabel, summary } from './results-adapter';

	let { results }: { results: ExerciseResults } = $props();

	const rows = $derived(results as NBackTrialRow[]);
	const s = $derived(summary(rows));
</script>

<div class="w-full space-y-4">
	{#if rows.length}<p class="text-sm text-slate-600">
			{domainLabel(s.domain)} · N = {s.nBack}
		</p>{/if}
	<ResultMetrics
		metrics={[
			accuracyMetric(s.correctCount, s.totalClicks),
			timeMetric(
				averageTime(
					rows.filter((row) => row.isCorrect && row.rtMs >= 300).map((row) => row.rtMs)
				)
			)
		]}
	/>
	<ResultsChart trials={rows} />
</div>
