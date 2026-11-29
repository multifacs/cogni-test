<script lang="ts">
	import TrialChart from '$lib/components/charts/TrialChart.svelte';
	import type { RotationAttemptRow } from './results-adapter';

	let { attempts }: { attempts: RotationAttemptRow[] } = $props();

	const points = $derived(
		attempts.map((row) => ({
			x: row.taskIndex,
			y: row.responseTimeMs,
			correct: row.isCorrect && !row.timedOut,
			description: `Уровень ${row.difficultyLevel}${row.timedOut ? ' · Время вышло' : ''}`
		}))
	);
</script>

<TrialChart {points} label="Время ответа" yLabel="Время ответа (мс)" />
