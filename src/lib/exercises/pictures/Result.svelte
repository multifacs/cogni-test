<script lang="ts">
	import ResultMetrics from '$lib/components/charts/ResultMetrics.svelte';
	import ResultSummaryTable from '$lib/components/charts/ResultSummaryTable.svelte';
	import { accuracyMetric, timeMetric } from '$lib/components/charts/result-metrics';
	import ResultsChart from './ResultsChart.svelte';
	import type { ExerciseResults } from '$lib/exercises/types';
	import type { PicturesTrialRow } from './types';
	import { summary } from './results-adapter';

	let { results, compact = false }: { results: ExerciseResults; compact?: boolean } = $props();

	const rows = $derived(results as PicturesTrialRow[]);
	const s = $derived(summary(rows));
	const Metrics = $derived(compact ? ResultSummaryTable : ResultMetrics);
</script>

<div class="w-full space-y-4">
	<Metrics
		metrics={[
			accuracyMetric(s.correctCount, s.maxScore),
			timeMetric(s.maxScore ? s.averageResponseTimeMs : null)
		]}
	/>
	<ResultsChart questions={rows} />
</div>
