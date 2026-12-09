<script lang="ts">
	import { localeTag } from '$lib/i18n/format';
	type LegacyView = import('svelte').Component<Record<string, unknown>>;
	import ResultSummaryTable from '$lib/components/charts/ResultSummaryTable.svelte';
	import {
		accuracyMetric,
		averageTime,
		formatTime,
		timeMetric
	} from '$lib/components/charts/result-metrics';
	import TrialChart from '$lib/components/charts/TrialChart.svelte';
	import type { StreamTrial } from './stream';
	import { rhythmAlignment } from './native';
	import SyllableFormationResult from '$lib/exercises/syllable-formation/Result.svelte';
	import type { SyllableFormationAttemptRow } from '$lib/exercises/syllable-formation/types';
	import MemoryMatchChart from '$lib/exercises/memory-match/ResultsChart.svelte';
	import * as m from '$lib/paraglide/messages.js';
	let { results, meta }: { results: StreamTrial[]; meta?: Record<string, unknown> } = $props();
	const type = $derived(String(meta?.task ?? ''));
	const rows = $derived(results.map((t) => t.stimulus.nativeRow as Record<string, unknown>));
	const conceal = $derived(rows.filter((r) => r.stage === 2));
	const dotRows = $derived(rows.filter((r) => r.distance !== null));
	const repetitions = $derived.by(() => {
		try {
			return JSON.parse(String(meta?.rhythm_repetitions ?? '[]')) as {
				notes: number[];
				taps: number[];
			}[];
		} catch {
			return [];
		}
	});
	const guided = $derived.by(() => {
		try {
			return JSON.parse(String(meta?.rhythm_guided ?? '[]')) as typeof repetitions;
		} catch {
			return [];
		}
	});
	const legacy = $derived(
		type === 'pictures'
			? import('$lib/exercises/pictures/Result.svelte')
			: type === 'rhythm'
				? import('$lib/exercises/rhythm/Result.svelte')
				: null
	);
	const format = (x: unknown) =>
		x === null || x === undefined
			? '—'
			: typeof x === 'number'
				? Math.round(x).toLocaleString(localeTag())
				: String(x);
</script>

<div class="w-full space-y-4 p-3">
	{#if type === 'pictures' || type === 'rhythm'}
		{#if type === 'rhythm'}
			{@const alignments = repetitions.map((r) => ({
				...rhythmAlignment(r.notes, r.taps),
				total: r.notes.length
			}))}
			{@const total = alignments.reduce((n, r) => n + r.total, 0)}
			{@const matched = total - alignments.reduce((n, r) => n + r.missing, 0)}
			<ResultSummaryTable
				metrics={[
					accuracyMetric(
						matched,
						total + alignments.reduce((n, r) => n + r.extra, 0),
						m.nr_rhythm_accuracy()
					),
					timeMetric(
						matched
							? alignments.reduce(
									(n, r) => n + (r.meanDeviation ?? 0) * (r.total - r.missing),
									0
								) / matched
							: null,
						m.nr_rhythm_deviation()
					)
				]}
			/>
		{/if}
		{#await legacy then module}{#if module}{@const Legacy =
					module.default as unknown as LegacyView}<Legacy
					results={rows}
					compact={type === 'pictures'}
					{meta}
				/>{/if}{/await}
		{#if type === 'rhythm' && (guided.length || repetitions.length)}
			{#if meta?.difficulty}<p class="text-sm text-slate-600">
					{m.nr_difficulty({ difficulty: String(meta.difficulty) })}
				</p>{/if}
			<div class="grid gap-2 sm:grid-cols-2">
				{#each [{ label: m.nr_with_hints(), rounds: guided }, { label: m.nr_without_hints(), rounds: repetitions }] as group (group.label)}
					{@const alignments = group.rounds.map((round) => ({
						...rhythmAlignment(round.notes, round.taps),
						count: round.notes.length
					}))}
					{@const matched = alignments.reduce((n, row) => n + row.count - row.missing, 0)}
					{#if alignments.length}
						<p class="rounded-lg border border-slate-200 p-2 text-sm">
							<strong>{group.label}</strong><br />
							{m.nr_rhythm_line({
								deviation: matched
									? format(
											alignments.reduce(
												(n, row) =>
													n +
													(row.meanDeviation ?? 0) *
														(row.count - row.missing),
												0
											) / matched
										) + ' ' + m.chart_unit_ms()
									: '—',
								missing: String(alignments.reduce((n, row) => n + row.missing, 0)),
								extra: String(alignments.reduce((n, row) => n + row.extra, 0))
							})}
						</p>
					{/if}
				{/each}
			</div>
		{/if}
	{:else if type.startsWith('campimetry')}
		<ResultSummaryTable
			metrics={[
				{
					label: m.nr_exact_matches(),
					value: m.x_of_y({
						x: String(
							conceal.filter(
								(row) =>
									Number(row.delta) === 0 && Number(row.pressesAfterMerge ?? 0) === 0
							).length
						),
						y: String(conceal.length)
					})
				},
				timeMetric(
					averageTime(
						conceal.flatMap((row) => (typeof row.time === 'number' ? [row.time] : []))
					),
					m.nr_avg_time_per_color()
				)
			]}
		/>
		<TrialChart
			label={m.nr_delta_stage2()}
			yLabel={m.nr_deviation()}
			unit=""
			padZero
			integerYTicks
			showLegend={false}
			reference={{ value: 0, label: m.nr_zero_deviation() }}
			points={conceal.map((row, index) => {
				// LAB deltas are signed by channel. Orient them by the direction of concealment.
				const remaining = Number(row.delta) * (row.op === '+' ? -1 : 1);
				const extraPresses = Number(row.pressesAfterMerge ?? 0);
				const delta = remaining === 0 && extraPresses > 0 ? -extraPresses : remaining;
				const status =
					delta === 0 ? m.res_match() : delta > 0 ? m.nr_underpress() : m.nr_overpress();
				return {
					x: index + 1,
					y: delta === 0 ? 0 : delta,
					color: delta === 0 ? '#22c55e' : delta > 0 ? '#f97316' : '#2563eb',
					swatch: `--camp-${row.color}`,
					description: `${row.color} · ${status} · ${row.time} ${m.chart_unit_ms()}`
				};
			})}
		/>
	{:else if type === 'memory-match'}
		{@const stages = rows.map((row, index) => ({
			stage: Number(row.stage ?? index + 1),
			cardsCount: Number(row.cardsCount),
			flipsCount: Number(row.flipsCount),
			mistakes: Number(row.mistakes),
			durationMs: Number(row.durationMs)
		}))}
		{@const pairs = stages.reduce((n, stage) => n + stage.cardsCount / 2, 0)}
		<ResultSummaryTable
			metrics={[
				accuracyMetric(
					pairs,
					pairs + stages.reduce((n, stage) => n + stage.mistakes, 0),
					m.nr_pairs_accuracy()
				),
				timeMetric(
					averageTime(stages.map((stage) => stage.durationMs / 1000)),
					m.nr_avg_stage_time(),
					m.chart_unit_sec()
				)
			]}
		/>
		<MemoryMatchChart perStage={stages} />
	{:else if type === 'dot-position'}
		{@const missed = rows.flatMap((row, index) => (row.distance === null ? [index + 1] : []))}
		<div class="mx-auto w-full max-w-3xl space-y-4 text-center">
			<ResultSummaryTable
				metrics={[
					{
						label: m.nr_avg_deviation(),
						value: dotRows.length
							? (
									dotRows.reduce((n, row) => n + Number(row.distance), 0) /
									dotRows.length
								).toFixed(3)
							: '—',
						detail: m.nr_field_side_share()
					},
					timeMetric(
						averageTime(
							dotRows.flatMap((row) => {
								const time = row.actualTimeMs ?? row.reactionMs;
								return typeof time === 'number' ? [time] : [];
							})
						),
						m.nr_avg_click_time()
					)
				]}
			/>
			<TrialChart
				label={m.nr_spatial_deviation()}
				spanGaps={false}
				yLabel={m.nr_deviation_axis()}
				unit=""
				points={rows.map((row, index) => ({
					x: index + 1,
					y: row.distance === null ? null : Number(row.distance)
				}))}
			/>
			{#if missed.length}<p class="text-center text-sm text-slate-600">
					{m.nr_no_answer({ list: missed.join(', ') })}
				</p>{/if}
		</div>
	{:else if type === 'syllable-formation'}
		<SyllableFormationResult results={rows as SyllableFormationAttemptRow[]} compact />
	{:else}
		{@const correct = rows.filter((r) => r.isCorrect === true).length}
		<p>
			{m.nr_correct_positions({ correct: String(correct), total: String(rows.length) })}
		</p>
		<div class="overflow-x-auto">
			<table class="w-full text-left text-sm">
				<thead
					><tr><th>{m.res_col_source()}</th><th>{m.res_col_answer()}</th><th>{m.res_col_result()}</th><th>{m.nr_col_time()}</th></tr
					></thead
				><tbody
					>{#each rows as row, i (i)}<tr
							><td>{String(row.phrase ?? row.expectedCombo ?? '')}</td><td
								>{String(row.recalledPhrase ?? row.recalledCombo ?? '')}</td
							><td class={row.isCorrect ? 'text-emerald-800' : 'text-rose-800'}
								>{row.isCorrect ? m.rc_correct() : m.status_error()}</td
							><td
								>{m.nr_delay({ delay: format((Number(row.recallOpenedAt) - Number(row.createdAtMs)) / 1000) })}</td
							></tr
						>{/each}</tbody
				>
			</table>
		</div>
	{/if}
</div>
