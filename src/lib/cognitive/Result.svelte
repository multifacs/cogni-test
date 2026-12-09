<script lang="ts">
	import { measuresSpeed, splitMetrics, splitVersion } from './speed';
	import { median } from './quality';
	import * as m from '$lib/paraglide/messages.js';
	import TrialChart from '$lib/components/charts/TrialChart.svelte';
	import ResultSummaryTable, { type ResultMetric } from '$lib/components/charts/ResultSummaryTable.svelte';
	import {
		accuracyMetric,
		averageTime,
		formatTime,
		timeMetric
	} from '$lib/components/charts/result-metrics';
	import SimonResult from '$lib/exercises/simon/Result.svelte';
	import { simonResultRows } from '$lib/exercises/simon/results-adapter';
	import NativeResult from './NativeResult.svelte';
	import { isNativeType } from './native';
	import { corsiResponseDetails, isAdaptiveType } from './adaptive';
	import { isSearchType, type SearchBoard } from './search';
	import type { StreamTrial } from './stream';

	let { results, meta }: { results: StreamTrial[]; meta?: Record<string, unknown> } = $props();
	const task = $derived(String(meta?.task));
	const isSwallow = $derived(task === 'swallow');
	const hasSpeedScore = $derived(measuresSpeed(task));
	const split = $derived(
		meta?.score_version === splitVersion && (hasSpeedScore || task === 'math')
			? splitMetrics(task, results, String(meta?.completed) === 'true')
			: null
	);
	const recognition = $derived.by(() => {
		if (!['memory', 'math', 'nback-stream'].includes(task)) return [];
		const sets = new Map<string, number[]>();
		for (const t of results) {
			if (!t.correct || t.rt === null || t.timeout || t.stimulus.context) continue;
			const key =
				task === 'math'
					? String(t.stimulus.operation ?? t.stimulus.rule)
					: t.stimulus.truth
						? m.res_match()
						: m.res_no_match();
			if (!sets.has(key)) sets.set(key, []);
			sets.get(key)!.push(t.rt);
		}
		return Array.from(sets, ([label, times]) => ({
			label,
			median: median(times),
			count: times.length
		}));
	});
	const answerGroups = $derived(hasSpeedScore ? (split?.groups ?? []) : recognition);
	const adaptive = $derived(isAdaptiveType(task));
	const groups = $derived(
		[...new Set(results.map((trial) => trial.part))].map((part) => ({
			part,
			trials: results.filter((trial) => trial.part === part)
		}))
	);
	const fields = $derived.by(() => {
		if (!isSearchType(task)) return [];
		return results.map((trial) => {
			const targets = (trial.stimulus.board as SearchBoard).targets;
			const hits = new Set(
				(JSON.parse(trial.response ?? '[]') as { target: number }[]).map(
					(hit) => hit.target
				)
			);
			return {
				trial: trial.trial,
				targets: targets.map((target, index) => ({ ...target, found: hits.has(index) })),
				found: targets.filter((_, index) => hits.has(index)).length,
				total: targets.length,
				elapsed: trial.rt === null ? null : trial.rt / 1000
			};
		});
	});
	const fieldPressCounts = $derived(results.map((trial) => trial.stimulus.extraPresses));
	const extraPresses = $derived(
		fieldPressCounts.length && fieldPressCounts.every((count) => typeof count === 'number')
			? fieldPressCounts.reduce((sum, count) => sum + count, 0)
			: '—'
	);
	const answeredOnly = $derived(
		['stroop', 'simon', 'math', 'swallow', 'numericStroop', 'flanker', 'nback-stream'].includes(
			task
		)
	);
	const orderLabels = $derived(
		['raven-matrices', 'origami', 'rotation', 'corsi-block'].includes(task)
	);
	const groupBy = $derived(
		task === 'flanker'
			? 'condition'
			: ['swallow', 'numericStroop'].includes(task)
				? 'rule'
				: null
	);
	const breakdown = $derived.by(() => {
		if (!groupBy) return [];
		const key = groupBy;
		const labels = new Set(
			results.map((trial) => trial.stimulus[key]).filter((label): label is string => Boolean(label))
		);
		return Array.from(labels, (label) => ({
			label,
			trials: results.filter((trial) => trial.stimulus[key] === label)
		}));
	});
	const corsiAccuracy = $derived.by(() => {
		if (task !== 'corsi-block') return null;
		let correct = 0;
		let total = 0;
		for (const trial of results) {
			const sequence = trial.stimulus.sequence;
			total += Array.isArray(sequence) ? sequence.length : Number(trial.stimulus.length) || 0;
			if (trial.corsi) {
				correct += trial.corsi.correctPrefix.length;
			} else if (Array.isArray(sequence)) {
				try {
					const response: unknown = JSON.parse(trial.response ?? '[]');
					if (
						Array.isArray(response) &&
						response.every((item) => typeof item === 'string')
					)
						correct += corsiResponseDetails(response, sequence, 0).correctPrefix.length;
				} catch {
					// Older attempts may not have a recoverable response.
				}
			}
		}
		return accuracyMetric(correct, total, m.res_corsi_accuracy());
	});
	const maxLength = $derived(
		Math.max(
			0,
			...results
				.filter((trial) => trial.correct)
				.map((trial) => Number(trial.stimulus.length))
		)
	);
	const materials: Record<string, string> = {
		figures: m.mat_figures(),
		numbers: m.mat_numbers(),
		emoji: m.mat_emoji()
	};
	const inks: Record<string, string> = {
		red: 'red',
		cyan: '#22d3ee',
		blue: 'blue',
		magenta: '#ec4899',
		green: 'green',
		yellow: '#facc15'
	};
	const answerTime = (trials: StreamTrial[]) =>
		averageTime(
			trials.flatMap((trial) =>
				trial.correct && trial.rt !== null && (adaptive || trial.rt >= 300)
					? [trial.rt]
					: []
			)
		);
	const metrics = (all: StreamTrial[]) => {
		const trials = answeredOnly
			? all.filter((trial) => !trial.timeout && trial.response !== null)
			: all;
		return [
			accuracyMetric(
				trials.filter((trial) => trial.correct).length,
				task === 'origami' ? 10 : trials.length
			),
			timeMetric(answerTime(trials))
		];
	};
	const scoreMetrics = $derived.by(() => {
		if (!split) return [];
		const rows: ResultMetric[] = [
			{
				label: task === 'math' ? m.split_thinking() : m.split_executive(),
				value: split.score === null ? (split.invalidReason ?? '—') : Math.round(split.score) + '/100'
			}
		];
		if (hasSpeedScore) {
			rows.push({
				label: m.split_speed(),
				value: split.speed === null ? (split.speedReason ?? '—') : Math.round(split.speed) + '/100'
			});
		}
		return rows;
	});
	const summaryMetrics = $derived.by((): ResultMetric[] => {
		if (isSearchType(task)) {
			return [
				{
					label: task === 'munsterberg' ? m.res_search_words_total() : m.res_search_numbers_total(),
					value: m.x_of_y({
						x: String(fields.reduce((n, field) => n + field.found, 0)),
						y: String(fields.reduce((n, field) => n + field.total, 0))
					})
				},
				...(task === 'attention' ? [{ label: m.res_extra_presses(), value: extraPresses }] : [])
			];
		}
		if (task === 'letters' || task === 'numbers') {
			return [{ label: m.res_max_length(), value: maxLength || '—' }];
		}
		if (corsiAccuracy) {
			return [
				{
					label: m.res_correct_tasks(),
					value: m.res_correct_tasks_value({
						count: String(results.filter((trial) => trial.correct).length)
					})
				},
				corsiAccuracy,
				{ label: m.res_max_length(), value: maxLength || '—' },
				timeMetric(
					results.reduce((n, trial) => n + (trial.rt ?? trial.deadline), 0),
					m.res_total_reproduction()
				)
			];
		}
		return metrics(results);
	});
	const metricGroups = $derived([
		...(breakdown.length > 1
			? breakdown.map(({ label, trials }) => ({ key: `rule:${label}`, label, metrics: metrics(trials) }))
			: []),
		...(groups.length > 1
			? groups.map(({ part, trials }) => ({
					key: `part:${part}`,
					label: m.res_part({ part: String(part) }),
					metrics: metrics(trials)
				}))
			: [])
	]);
</script>

{#if isNativeType(task)}
	<NativeResult {results} {meta} />
{:else if task === 'simon'}
	<div class="w-full p-3 sm:p-5">
		<SimonResult results={simonResultRows(results)} compactSummary={{ scoreMetrics, answerGroups }} />
	</div>
{:else}
	<div class="w-full space-y-5 p-3 sm:p-5">
		<ResultSummaryTable
			metrics={[...scoreMetrics, ...summaryMetrics]}
			groups={metricGroups}
			reactionGroups={answerGroups}
			minReactionMs={hasSpeedScore ? 300 : undefined}
		/>
		{#if isSearchType(task)}
			<div class="space-y-2">
				{#each fields as field (field.trial)}
					<details class="rounded-xl border border-slate-200 px-3 py-2">
						<summary class="cursor-pointer text-sm font-medium"
							>{m.res_field_summary({
								trial: String(field.trial),
								found: String(field.found),
								total: String(field.total),
								time: formatTime(field.elapsed, m.chart_unit_sec())
							})}</summary
						>
						<ul class="mt-2 flex flex-wrap gap-2">
							{#each field.targets as target, index (index)}
								<li
									class={target.found
										? 'rounded-lg bg-emerald-50 px-2 py-1 text-emerald-800'
										: 'rounded-lg bg-rose-50 px-2 py-1 text-rose-800'}
								>
									<span class="sr-only"
										>{target.found ? m.res_found() : m.res_not_found()}
									</span>{target.value}
								</li>
							{/each}
						</ul>
					</details>
				{/each}
			</div>
		{:else if task === 'letters' || task === 'numbers'}
			<div class="overflow-x-auto">
				<table class="w-full text-left text-sm">
					<thead
						><tr><th>{m.res_col_length()}</th><th>{m.res_col_row()}</th><th>{m.res_col_answer()}</th><th>{m.res_col_result()}</th></tr
					></thead
					>
					<tbody>
						{#each results as trial (trial.trial)}
							{@const answer = JSON.parse(trial.response ?? '[]') as string[]}
							<tr class="border-t border-slate-200">
								<td class="py-2">{String(trial.stimulus.length)}</td><td
									>{trial.stimulus.text}</td
								>
								<td
									>{Array.from(
										{ length: Number(trial.stimulus.length) },
										(_, i) => answer[i] || '□'
									).join(' · ')}</td
								>
								<td
									>{trial.timeout
										? m.res_timeout()
										: trial.correct
											? m.rc_correct()
											: m.status_error()}</td
								>
							</tr>
						{/each}
					</tbody>
				</table>
			</div>
		{:else}
			{#if task === 'nback-stream'}
				<p class="text-sm text-slate-600">
					{m.res_nback_line({ material: materials[String(meta?.material)] ?? '', n: String(meta?.n ?? '—') })}
				</p>
			{/if}
			{#if task === 'numericStroop'}
				<p class="text-sm text-slate-600">
					{m.res_numericstroop_hint()}
				</p>
			{/if}
			{#each groups as { part, trials } (part)}
				{@const mean = answerTime(trials)}
				<section class="space-y-3 rounded-2xl border border-slate-200 bg-white p-3 sm:p-4">
					{#if groups.length > 1}
						<h3 class="text-base font-semibold text-slate-900">{m.res_part({ part: String(part) })}</h3>
					{/if}
					<TrialChart
						label={groups.length > 1
							? m.res_answer_time_part({ part: String(part) })
							: task === 'corsi-block'
								? m.res_reproduction_by_tasks()
								: m.res_answer_time_by_trials()}
						yLabel={adaptive ? m.res_reproduction_ms_axis() : undefined}
						points={(answeredOnly
							? trials.filter((trial) => !trial.timeout && trial.response !== null)
							: trials
						).map((trial) => ({
							x: trial.trial,
							y: trial.rt ?? trial.deadline,
							correct: trial.correct,
							stimulus:
								task === 'origami' && trial.stimulus.level
									? m.trial_level({ level: String(trial.stimulus.level) })
									: orderLabels
										? undefined
										: isSwallow
											? trial.stimulus.text.replace(/^🐦\s*/u, '')
											: trial.stimulus.text,
							swatches:
								task === 'stroop' && inks[String(trial.stimulus.color)]
									? [inks[String(trial.stimulus.color)]]
									: undefined,
							description: [
								adaptive
									? m.res_row_length({ length: String(trial.stimulus.length) })
									: task === 'origami'
										? undefined
										: trial.stimulus.rule,
								trial.stimulus.level && task !== 'origami'
									? m.trial_level({ level: String(trial.stimulus.level) })
									: undefined,
								trial.timeout ? m.res_timeout() : trial.stimulus.condition
							]
								.filter(Boolean)
								.join(' · ')
						}))}
						reference={mean === null
							? undefined
							: { value: mean, label: m.res_avg_time() }}
					/>
				</section>
			{/each}
		{/if}
	</div>
{/if}
