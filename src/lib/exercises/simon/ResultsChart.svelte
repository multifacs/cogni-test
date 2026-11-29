<script lang="ts">
	import { simonYellow } from './colors';
	import TrialChart from '$lib/components/charts/TrialChart.svelte';
	import type { SimonResult } from './types';

	let { results, part, mean }: { results: SimonResult[]; part: number; mean: number | null } =
		$props();

	const colors = { red: '#dc2626', blue: '#2563eb', green: '#16a34a', yellow: simonYellow };
	const names = { red: 'Красный', blue: 'Синий', green: 'Зелёный', yellow: 'Жёлтый' };
	const positions = {
		left: 'слева',
		right: 'справа',
		center: 'в центре',
		up: 'сверху',
		down: 'снизу'
	};
	const conditions = {
		neutral: 'Нейтральное',
		congruent: 'Совместимое',
		incongruent: 'Несовместимое'
	};
</script>

<TrialChart
	label={`Время реакции, часть ${part}`}
	points={results.map((row) => ({
		x: row.trialIndex,
		y: row.responseTimeMs,
		correct: row.isCorrect,
		swatches: [colors[row.color]],
		description: `${names[row.color]} кружок ${positions[row.position]} · ${conditions[row.congruency]}`
	}))}
	reference={mean === null ? undefined : { value: mean, label: 'Среднее время реакции' }}
/>
