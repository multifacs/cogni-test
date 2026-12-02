<script lang="ts">
	import * as m from '$lib/paraglide/messages.js';
	import { median } from '$lib/cognitive/quality';
	import ResultMetrics from '$lib/components/charts/ResultMetrics.svelte';
	import {
		accuracyMetric,
		averageTime,
		timeMetric,
		formatTime
	} from '$lib/components/charts/result-metrics';
	import TrialChart from '$lib/components/charts/TrialChart.svelte';
	import type { ProtocolTrial } from './types';
	import { hasOvershoot } from './scoring';
	let {
		results,
		exerciseType,
		meta
	}: { results: ProtocolTrial[]; exerciseType: string; meta?: Record<string, unknown> } =
		$props();
	const correct = $derived(results.filter((t) => t.is_correct));
	const times = $derived(
		correct.flatMap((t) =>
			t.response_time_ms !== null &&
			(exerciseType === 'verbal_classification' || t.response_time_ms >= 300)
				? [t.response_time_ms]
				: []
		)
	);
	const mean = $derived(
		times.length ? Math.round(times.reduce((a, b) => a + b, 0) / times.length) : null
	);
	const solved = $derived(
		results.flatMap((t) => t.rounds ?? []).filter((r) => r.status === 'solved')
	);
	const found = (t: ProtocolTrial) =>
		t.events.filter((e) => e.is_correct && !e.is_duplicate).length;
	const format = formatTime;
</script>

<div class="w-full space-y-4 p-3">
	{#if exerciseType === 'lexical_decision'}
		{#each [true, false] as real (real)}
			{@const rt = correct
				.filter((t) => t.stimulus.is_real_word === real && t.response_time_ms !== null)
				.map((t) => t.response_time_ms!)}
			<p>
				{real ? m.pt_col_words() : m.pr_pseudowords()} · {m.pr_lexical_median_label()}
				{rt.length ? median(rt) + ' ' + m.chart_unit_ms() + ' (' + rt.length + ')' : '—'}
			</p>
		{/each}
	{/if}
	{#if meta?.end_reason === 'aborted' || meta?.end_reason === 'technical_error'}<p>
			{m.pr_aborted_note()}
		</p>{/if}
	{#if exerciseType === 'motor_button'}
		<p class="text-center text-xl">
			{results[0]?.is_false_start
				? m.pr_false_start()
				: results[0]?.is_timeout
					? m.res_timeout()
					: format(results[0]?.response_time_ms ?? null)}
		</p>
	{:else if exerciseType === 'anti_munsterberg'}
		<ResultMetrics
			metrics={[
				{
					label: m.pr_am_found_total(),
					value: m.x_of_y({
						x: String(results.reduce((n, trial) => n + found(trial), 0)),
						y: String(
							results.reduce(
								(n, trial) => n + (trial.stimulus.expected_paths?.length ?? 0),
								0
							)
						)
					})
				}
			]}
		/>
		<div class="overflow-x-auto">
			<table class="w-full text-left text-sm">
				<thead
					><tr
						><th>{m.pr_col_field()}</th><th>{m.pr_col_word()}</th><th
							>{m.res_col_result()}</th
						><th>{m.nr_col_time()}</th></tr
					></thead
				>
				<tbody>
					{#each results as trial (trial.trial_index)}
						{@const total = trial.stimulus.expected_paths?.length ?? 0}
						{@const hits = found(trial)}
						<tr class="border-t border-slate-200">
							<td class="py-2">{trial.trial_index}</td>
							<td>{trial.stimulus.target_word}</td>
							<td class={hits === total ? 'text-emerald-800' : 'text-rose-800'}>
								{trial.trial_index === 3
									? m.x_of_y({ x: String(hits), y: String(total) })
									: hits === total
										? m.res_found()
										: m.res_not_found()}
							</td>
							<td
								>{formatTime(
									trial.response_elapsed_ms / 1000,
									m.chart_unit_sec()
								)}</td
							>
						</tr>
					{/each}
				</tbody>
			</table>
		</div>
	{:else if exerciseType === 'sum_matrix'}
		<ResultMetrics
			metrics={[
				{ label: m.pr_sm_solved_total(), value: solved.length },
				accuracyMetric(
					solved.filter((round) => !hasOvershoot(round)).length,
					solved.length
				),
				timeMetric(
					averageTime(
						solved.flatMap((round) =>
							round.response_time_ms === null ? [] : [round.response_time_ms]
						)
					)
				)
			]}
		/>
		<TrialChart
			label={m.pr_sm_chart_label()}
			yLabel={m.pr_sm_chart_yaxis()}
			statusLabels={{ correct: m.pr_sm_no_overshoot(), error: m.pr_sm_overshoot() }}
			errorColor="#f97316"
			points={solved.map((round, index) => ({
				x: index + 1,
				y: round.response_time_ms,
				correct: !hasOvershoot(round),
				stimulus: String(round.target_sum),
				color: hasOvershoot(round) ? '#f97316' : undefined
			}))}
		/>
	{:else}
		<ResultMetrics
			metrics={exerciseType === 'memory_matrix'
				? [
						{
							label: m.pr_mm_max_level(),
							value:
								Math.max(0, ...correct.map((trial) => trial.difficulty_level)) ||
								'—'
						},
						{
							label: m.pr_mm_correct_trials(),
							value: m.res_correct_tasks_value({ count: String(correct.length) })
						},
						timeMetric(
							results.reduce(
								(n, trial) =>
									n + (trial.is_timeout ? 30000 : trial.response_elapsed_ms),
								0
							),
							m.res_total_reproduction()
						)
					]
				: [accuracyMetric(correct.length, results.length), timeMetric(mean)]}
		/>
		{#if exerciseType !== 'verbal_classification'}
			<TrialChart
				label={m.pr_answer_time_ms()}
				yLabel={exerciseType === 'memory_matrix' ? m.res_reproduction_ms_axis() : undefined}
				points={results.map((trial) => ({
					x: trial.trial_index,
					y:
						exerciseType === 'memory_matrix' && !trial.is_timeout
							? trial.response_elapsed_ms
							: (trial.response_time_ms ?? trial.response_deadline_ms),
					stimulus: trial.stimulus.displayed_token,
					swatches: [
						trial.stimulus.reference_srgb,
						trial.stimulus.option_a_srgb,
						trial.stimulus.option_b_srgb
					].flatMap((color) => (color ? [`rgb(${color.join(' ')})`] : [])),
					correct: trial.is_correct,
					description:
						exerciseType === 'memory_matrix'
							? m.trial_level({ level: String(trial.difficulty_level) })
							: undefined
				}))}
				reference={mean === null || exerciseType === 'memory_matrix'
					? undefined
					: { value: mean, label: m.rc_avg_reaction() }}
			/>
		{:else}
			<div class="overflow-x-auto">
				<table class="w-full text-left text-sm">
					<thead
						><tr
							><th>{m.pr_col_num()}</th><th>{m.pr_col_triad()}</th><th
								>{m.res_col_answer()}</th
							><th>{m.pr_col_reference()}</th><th>{m.pr_col_synonym()}</th><th
								>{m.res_col_result()}</th
							><th>{m.nr_col_time()}</th></tr
						></thead
					><tbody>
						{#each results as trial (trial.trial_index)}<tr class="border-t"
								><td>{trial.trial_index}</td><td
									>{trial.stimulus.displayed_words?.join(' · ')}</td
								><td>{String(trial.response ?? '')}</td><td
									>{String(
										trial.stimulus.reference_answer ??
											trial.stimulus.accepted_answers_snapshot?.[0] ??
											''
									)}</td
								><td
									>{trial.is_correct
										? String(trial.stimulus.normalized_answer ?? trial.response)
										: '—'}</td
								><td>{trial.is_correct ? m.rc_correct() : m.status_error()}</td><td
									class={trial.response_time_ms !== null &&
									trial.response_time_ms < 2000
										? 'text-red-700'
										: ''}
									>{format(
										trial.response_time_ms ?? trial.response_deadline_ms
									)}</td
								></tr
							>{/each}
					</tbody>
				</table>
			</div>
		{/if}
	{/if}
</div>
