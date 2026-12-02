<script lang="ts">
	import TrialChart from '$lib/components/charts/TrialChart.svelte';
	import type { RotationAttemptRow } from './results-adapter';
	import * as m from '$lib/paraglide/messages.js';

	let { attempts }: { attempts: RotationAttemptRow[] } = $props();

	const points = $derived(
		attempts.map((row) => ({
			x: row.taskIndex,
			y: row.responseTimeMs,
			correct: row.isCorrect && !row.timedOut,
			description: `${m.trial_level({ level: row.difficultyLevel })}${row.timedOut ? ` · ${m.res_timeout()}` : ''}`
		}))
	);
</script>

<TrialChart {points} label={m.rot_answer_time()} yLabel={m.rot_answer_time_ms()} />
