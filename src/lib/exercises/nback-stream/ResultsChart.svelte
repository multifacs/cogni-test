<script lang="ts">
	import TrialChart from '$lib/components/charts/TrialChart.svelte';
	import { averageTime } from '$lib/components/charts/result-metrics';
	import type { NBackTrialRow } from './types';

	let { trials }: { trials: NBackTrialRow[] } = $props();

	const mean = $derived(
		averageTime(trials.filter((row) => row.isCorrect && row.rtMs >= 300).map((row) => row.rtMs))
	);
	const points = $derived(
		trials.map((row, i) => ({
			x: i + 1,
			y: row.rtMs,
			correct: row.isCorrect,
			description: row.answer === 'yes' ? 'Ответ: да' : 'Ответ: нет'
		}))
	);
</script>

<TrialChart
	{points}
	label="Время реакции"
	reference={mean === null ? undefined : { value: mean, label: 'Среднее время реакции' }}
/>
