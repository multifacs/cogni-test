<script lang="ts">
	import ResultMetrics from '$lib/components/charts/ResultMetrics.svelte';
	import { accuracyMetric, timeMetric } from '$lib/components/charts/result-metrics';
	import type { CorsiBlockResult } from './types';
	import ResultsChart from './ResultsChart.svelte';

	// exerciseType передаётся generic-страницей результатов, но здесь не нужен;
	// в деструктуризацию не включаем, чтобы не таскать неиспользуемый проп.
	let {
		results,
		meta = null
	}: {
		results: CorsiBlockResult[];
		meta?: Record<string, string> | null;
	} = $props();

	const total = $derived(results.length);
	const correctRows = $derived(results.filter((r) => r.isCorrect));
	// Спан — максимальная ВЕРНО воспроизведённая длина; null — ни одного верного.
	const avgAnswerMs = $derived(
		total === 0 ? null : results.reduce((a, r) => a + r.answerMs, 0) / total
	);
</script>

<div class="w-full space-y-4">
	<ResultMetrics metrics={[accuracyMetric(correctRows.length, total), timeMetric(avgAnswerMs)]} />
	<ResultsChart {results} />
</div>
