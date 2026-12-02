<script lang="ts">
	import { simonYellow } from './colors';
	import * as m from '$lib/paraglide/messages.js';
	import TrialChart from '$lib/components/charts/TrialChart.svelte';
	import type { SimonResult } from './types';

	let { results, part, mean }: { results: SimonResult[]; part: number; mean: number | null } =
		$props();

	const colors = { red: '#dc2626', blue: '#2563eb', green: '#16a34a', yellow: simonYellow };
	const names = {
		red: () => m.color_red(),
		blue: () => m.color_blue(),
		green: () => m.si_color_green(),
		yellow: () => m.si_color_yellow()
	};
	const positions = {
		left: () => m.si_pos_left(),
		right: () => m.si_pos_right(),
		center: () => m.si_pos_center(),
		up: () => m.si_pos_up(),
		down: () => m.si_pos_down()
	};
	const conditions = {
		neutral: () => m.si_cond_neutral(),
		congruent: () => m.si_cond_congruent(),
		incongruent: () => m.si_cond_incongruent()
	};
</script>

<TrialChart
	label={m.si_chart_reaction_part({ part })}
	points={results.map((row) => ({
		x: row.trialIndex,
		y: row.responseTimeMs,
		correct: row.isCorrect,
		swatches: [colors[row.color]],
		description: m.si_point_desc({
			color: names[row.color](),
			position: positions[row.position](),
			condition: conditions[row.congruency]()
		})
	}))}
	reference={mean === null ? undefined : { value: mean, label: m.rc_avg_reaction() }}
/>
