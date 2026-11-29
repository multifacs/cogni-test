<script lang="ts">
	import ResultMetrics from '$lib/components/charts/ResultMetrics.svelte';
	import { accuracyMetric, timeMetric } from '$lib/components/charts/result-metrics';
	import ResultsChart from './ResultsChart.svelte';
	import type { ExerciseResults } from '$lib/exercises/types';
	import type { OrigamiAttemptRow } from './types';
	import { summary } from './results-adapter';

	let { results }: { results: ExerciseResults } = $props();

	const rows = $derived(results as OrigamiAttemptRow[]);
	const s = $derived(summary(rows));
</script>

<div class="w-full space-y-4">
	<ResultMetrics
		metrics={[
			accuracyMetric(s.correctCount, s.totalQuestions),
			timeMetric(s.totalQuestions ? s.averageResponseTimeMs : null)
		]}
	/>
	<ResultsChart attempts={rows} />
</div>
