<script lang="ts">
	import ResultMetrics from '$lib/components/charts/ResultMetrics.svelte';
	import { accuracyMetric, timeMetric } from '$lib/components/charts/result-metrics';
	import ResultsChart from './ResultsChart.svelte';
	import type { RotationAttemptRow } from './results-adapter';
	import { summary } from './results-adapter';

	// exerciseType передаётся generic-страницей результатов, но здесь не нужен;
	// в деструктуризацию не включаем, чтобы не таскать неиспользуемый проп.
	let { results }: { results: RotationAttemptRow[] } = $props();

	const s = $derived(summary(results));
</script>

<div class="mx-auto w-full max-w-3xl space-y-4">
	<ResultMetrics
		metrics={[
			accuracyMetric(s.correctCount, s.totalQuestions),
			timeMetric(s.averageResponseTimeMs)
		]}
	/>
	<ResultsChart attempts={results} />
</div>
