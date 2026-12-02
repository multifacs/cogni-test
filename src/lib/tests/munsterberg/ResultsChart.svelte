<script lang="ts">
	import TrialChart from '$lib/components/charts/TrialChart.svelte';
	import ResultMetrics from '$lib/components/charts/ResultMetrics.svelte';
	import { accuracyMetric, timeMetric } from '$lib/components/charts/result-metrics';
	import type { MunsterbergResult } from './types';
	import * as m from '$lib/paraglide/messages.js';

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
				m.mb_metric_found()
			),
			timeMetric(results.length ? time : null, m.mb_metric_search_time(), m.chart_unit_sec())
		]}
	/>
	<TrialChart
		label={m.mb_chart_search_time()}
		points={results.map((row, index) => ({
			x: index + 1,
			y: row.guessed ? row.time : null,
			correct: row.guessed,
			stimulus: row.word
		}))}
	/>
</div>
