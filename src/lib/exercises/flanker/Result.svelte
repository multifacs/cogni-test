<script lang="ts">
	import ResultMetrics from '$lib/components/charts/ResultMetrics.svelte';
	import { accuracyMetric, timeMetric } from '$lib/components/charts/result-metrics';
	import ResultsChart from './ResultsChart.svelte';
	import type { ExerciseResults } from '$lib/exercises/types';
	import type { FlankerTrialRow } from './types';
	import { summary } from './results-adapter';

	let { results }: { results: ExerciseResults } = $props();

	const rows = $derived(results as FlankerTrialRow[]);
	const s = $derived(summary(rows));
</script>

<div class="w-full space-y-4">
	<ResultMetrics
		metrics={[
			accuracyMetric(s.correctCount, s.totalTrials),
			timeMetric(s.totalTrials ? s.averageResponseTimeMs : null)
		]}
	/>
	<ResultsChart trials={rows} />
</div>
