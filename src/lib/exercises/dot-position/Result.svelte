<script lang="ts">
	import ResultMetrics from '$lib/components/charts/ResultMetrics.svelte';
	import { accuracyMetric, timeMetric } from '$lib/components/charts/result-metrics';
	import type { DotPositionResult } from './types';
	import ResultsChart from './ResultsChart.svelte';

	// exerciseType передаётся generic-страницей результатов, но здесь не нужен;
	// в деструктуризацию не включаем, чтобы не таскать неиспользуемый проп.
	let {
		results,
		meta = null
	}: {
		results: DotPositionResult[];
		meta?: Record<string, string> | null;
	} = $props();

	const total = $derived(results.length);
	const correctCount = $derived(results.filter((r) => r.correct).length);
	const avgReactionMs = $derived(
		total === 0 ? null : results.reduce((a, r) => a + r.reactionMs, 0) / total
	);
</script>

<div class="mx-auto w-full max-w-3xl space-y-4 text-center">
	<ResultMetrics
		metrics={[accuracyMetric(correctCount, total), timeMetric(total ? avgReactionMs : null)]}
	/>
	<ResultsChart {results} />
</div>
