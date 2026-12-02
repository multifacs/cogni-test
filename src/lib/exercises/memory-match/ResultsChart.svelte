<script lang="ts">
	import * as m from '$lib/paraglide/messages.js';
	import { formatTime } from '$lib/components/charts/result-metrics';
	type PerStage = {
		stage: number;
		durationMs: number;
		cardsCount: number;
		flipsCount: number;
		mistakes: number;
	};

	let { perStage }: { perStage: PerStage[] } = $props();

	const rows = $derived(
		perStage
			.slice()
			.sort((a, b) => a.stage - b.stage)
			.map((s) => ({
				stage: s.stage,
				durationSec: s.durationMs / 1000,
				pairs: s.cardsCount / 2,
				efficiency: +(s.flipsCount / s.cardsCount).toFixed(2),

				mistakes: s.mistakes
			}))
	);

	// увеличил viewBox и PAD_TOP
	const VBX = 100,
		VBY = 70;
	const PAD_LEFT = 10,
		PAD_RIGHT = 10,
		PAD_TOP = 14,
		PAD_BOTTOM = 16;
	const plotW = VBX - PAD_LEFT - PAD_RIGHT;
	const plotH = VBY - PAD_TOP - PAD_BOTTOM;

	const maxEff = $derived(rows.length ? Math.max(...rows.map((r) => r.efficiency)) : 1);

	function xPos(i: number) {
		return PAD_LEFT + ((i + 0.5) / rows.length) * plotW;
	}
	function yPos(eff: number) {
		return PAD_TOP + plotH - (eff / maxEff) * plotH;
	}
</script>

<div class="mx-auto w-full max-w-xl space-y-3">
	{#if rows.length}
		<svg viewBox={`0 0 ${VBX} ${VBY}`} class="chart">
			{#each [0, 0.25, 0.5, 0.75, 1] as frac (frac)}
				{#if rows.length}
					<line
						x1={PAD_LEFT}
						y1={PAD_TOP + plotH - frac * plotH}
						x2={PAD_LEFT + plotW}
						y2={PAD_TOP + plotH - frac * plotH}
						class="grid"
					/>
					<text
						x={PAD_LEFT - 2}
						y={PAD_TOP + plotH - frac * plotH + 2}
						class="axis-y"
						text-anchor="end"
					>
						{(maxEff * frac).toFixed(2)}
					</text>
				{/if}
			{/each}

			<polyline
				points={rows
					.map((row, index) => `${xPos(index)},${yPos(row.efficiency)}`)
					.join(' ')}
				class="result-line"
			/>
			{#each rows as r, i (r.stage)}
				<circle cx={xPos(i)} cy={yPos(r.efficiency)} r="1.4" class="point" />
				<text x={xPos(i)} y={yPos(r.efficiency) - 3} class="val" text-anchor="middle">
					{r.efficiency}
				</text>
				<text x={xPos(i)} y={PAD_TOP + plotH + 8} class="axis-x" text-anchor="middle">
					{r.stage}
				</text>
			{/each}

			<text x={PAD_LEFT + plotW / 2} y={PAD_TOP - 6} class="title" text-anchor="middle"
				>{m.mmx_flips_per_card()}</text
			>
			<text x={PAD_LEFT + plotW / 2} y={VBY - 2} class="title" text-anchor="middle"
				>{m.stage_label()}</text
			>
		</svg>
		<div class="overflow-x-auto rounded-xl border border-slate-200">
			<table class="w-full border-collapse text-center text-sm tabular-nums">
				<thead class="bg-slate-100 text-slate-700">
					<tr>
						<th scope="col" class="px-2 py-2.5">{m.stage_label()}</th>
						<th scope="col" class="px-2 py-2.5">{m.mmx_col_field()}</th>
						<th scope="col" class="px-2 py-2.5">{m.mmx_col_pairs()}</th>
						<th scope="col" class="px-2 py-2.5">{m.mmx_col_mismatches()}</th>
						<th scope="col" class="px-2 py-2.5">{m.nr_col_time()}</th>
					</tr>
				</thead>
				<tbody>
					{#each rows as row (row.stage)}
						<tr class="border-t border-slate-200 even:bg-slate-50">
							<th scope="row" class="px-2 py-2 font-semibold">{row.stage}</th>
							<td class="px-2 py-2 whitespace-nowrap"
								>{['3 × 4', '4 × 4', '4 × 5'][row.stage - 1] ?? '—'}</td
							>
							<td class="px-2 py-2">{row.pairs}</td>
							<td class="px-2 py-2">{row.mistakes}</td>
							<td class="px-2 py-2 whitespace-nowrap"
								>{formatTime(row.durationSec, m.chart_unit_sec())}</td
							>
						</tr>
					{/each}
				</tbody>
			</table>
		</div>
		<p class="text-center text-xs text-slate-600">{m.mmx_flips_note()}</p>
	{:else}
		<div class="muted">{m.mmx_no_data()}</div>
	{/if}
</div>

<style>
	.chart {
		width: 100%;
		height: clamp(11rem, 44vw, 17rem);
		border: 1px solid rgba(0, 0, 0, 0.12);
		border-radius: 1rem;
		background: var(--panel, rgba(255, 255, 255, 0.02));
	}
	.grid {
		stroke: currentColor;
		opacity: 0.1;
		stroke-width: 0.3;
	}
	.axis-x,
	.axis-y,
	.title,
	.val {
		fill: currentColor;
	}
	.axis-x,
	.axis-y {
		font-size: 3px;
		opacity: 0.7;
	}
	.title {
		font-size: 3.5px;
		opacity: 0.8;
		font-weight: 600;
	}
	.result-line {
		fill: none;
		stroke: #2f80ed;
		stroke-width: 0.7;
	}
	.point {
		fill: #2f80ed;
		opacity: 0.85;
	}
	.val {
		font-size: 3px;
		font-weight: 700;
	}
</style>
