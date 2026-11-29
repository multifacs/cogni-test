<script lang="ts">
	import ResultMetrics from '$lib/components/charts/ResultMetrics.svelte';
	import { accuracyMetric, timeMetric } from '$lib/components/charts/result-metrics';
	import ResultsChart from './ResultsChart.svelte';
	import type { ExerciseResults } from '$lib/exercises/types';
	import type { AttentionTrialRow } from './types';
	import { summary } from './results-adapter';

	let { results }: { results: ExerciseResults } = $props();

	const rows = $derived(results as AttentionTrialRow[]);
	const s = $derived(summary(rows));
</script>

<div class="w-full space-y-4">
	<ResultMetrics
		metrics={[
			accuracyMetric(s.foundCount, s.totalTargets),
			timeMetric(s.totalTargets ? s.averageResponseTimeMs : null)
		]}
	/>
	<ResultsChart clicks={rows} />
</div>
