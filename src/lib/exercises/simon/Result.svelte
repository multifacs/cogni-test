<script lang="ts">
	import * as m from '$lib/paraglide/messages.js';
	import ResultMetrics from '$lib/components/charts/ResultMetrics.svelte';
	import ResultSummaryTable, {
		type ReactionGroup,
		type ResultMetric
	} from '$lib/components/charts/ResultSummaryTable.svelte';
	import { accuracyMetric, averageTime, timeMetric } from '$lib/components/charts/result-metrics';
	import type { SimonResult } from './types';
	import ResultsChart from './ResultsChart.svelte';

	let {
		results,
		compactSummary
	}: {
		results: SimonResult[];
		meta?: Record<string, string> | null;
		compactSummary?: { scoreMetrics: ResultMetric[]; answerGroups: ReactionGroup[] };
	} = $props();
	const answers = $derived(results.filter((row) => !row.timedOut));
	const mean = (rows: SimonResult[]) =>
		averageTime(
			rows
				.filter((row) => row.isCorrect && row.responseTimeMs >= 300)
				.map((row) => row.responseTimeMs)
		);
	const metrics = (rows: SimonResult[], meanTime: number | null) => [
		accuracyMetric(rows.filter((row) => row.isCorrect).length, rows.length),
		timeMetric(meanTime)
	];
	const parts = $derived(
		[1, 2, 3].map((part) => {
			const rows = answers.filter((row) => row.block === part);
			return { part, rows, meanTime: mean(rows) };
		})
	);
</script>

<div class="w-full space-y-4">
	{#if compactSummary}
		<ResultSummaryTable
			metrics={[...compactSummary.scoreMetrics, ...metrics(answers, mean(answers))]}
			groups={parts.map(({ part, rows, meanTime }) => ({
				key: String(part),
				label: m.res_part({ part }),
				metrics: metrics(rows, meanTime)
			}))}
			reactionGroups={compactSummary.answerGroups}
			minReactionMs={300}
		/>
	{:else}
		<h3 class="font-semibold text-slate-900">{m.res_attempt_summary()}</h3>
		<ResultMetrics metrics={metrics(answers, mean(answers))} />
	{/if}
	{#each parts as { part, rows, meanTime } (part)}
		<section class="space-y-2 rounded-xl border border-slate-200 p-3">
			<h3 class="text-sm font-semibold text-slate-900">{m.res_part({ part })}</h3>
			{#if !compactSummary}
				<ResultMetrics metrics={metrics(rows, meanTime)} />
			{/if}
			<ResultsChart results={rows} {part} mean={meanTime} />
		</section>
	{/each}
</div>
