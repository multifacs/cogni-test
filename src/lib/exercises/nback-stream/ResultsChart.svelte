<script lang="ts">
	import TrialChart from '$lib/components/charts/TrialChart.svelte';
	import { averageTime } from '$lib/components/charts/result-metrics';
	import type { NBackTrialRow } from './types';
	import * as m from '$lib/paraglide/messages.js';

	let { trials }: { trials: NBackTrialRow[] } = $props();

	const mean = $derived(
		averageTime(trials.filter((row) => row.isCorrect && row.rtMs >= 300).map((row) => row.rtMs))
	);
	const points = $derived(
		trials.map((row, i) => ({
			x: i + 1,
			y: row.rtMs,
			correct: row.isCorrect,
			description: row.answer === 'yes' ? m.rc_answer_yes() : m.rc_answer_no()
		}))
	);
</script>

<TrialChart
	{points}
	label={m.nbs_reaction_time()}
	reference={mean === null ? undefined : { value: mean, label: m.rc_avg_reaction() }}
/>
