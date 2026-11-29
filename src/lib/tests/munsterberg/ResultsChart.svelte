<script lang="ts">
	import TrialChart from '$lib/components/charts/TrialChart.svelte';
	import ResultMetrics from '$lib/components/charts/ResultMetrics.svelte';
	import { accuracyMetric, timeMetric } from '$lib/components/charts/result-metrics';
	import type { MunsterbergResult } from './types';

	let { results }: { results: MunsterbergResult[] } = $props();

	const time = $derived(
		results.filter((x) => !x.guessed).length === 0
			? Math.round(results.reduce((a, b) => a + b.time, 0) / 1000)
			: 60
	);
</script>

<div class="w-full space-y-4">
	<ResultMetrics
		metrics={[
			accuracyMetric(
				results.filter((row) => row.guessed).length,
				results.length,
				'Найдено слов'
			),
			timeMetric(results.length ? time : null, 'Время поиска', 'с')
		]}
	/>
	<TrialChart
		label="Время поиска по словам"
		points={results.map((row, index) => ({
			x: index + 1,
			y: row.guessed ? row.time : null,
			correct: row.guessed,
			stimulus: row.word
		}))}
	/>
</div>
