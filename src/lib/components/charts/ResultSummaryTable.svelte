<script lang="ts" module>
	export type ResultMetric = { label: string; value: string | number; detail?: string };
	export type ReactionGroup = { label: string; median: number | null; count: number };
</script>

<script lang="ts">
	import { m } from '$lib/paraglide/messages.js';

	let {
		metrics,
		groups = [],
		reactionGroups = [],
		minReactionMs
	}: {
		metrics: ResultMetric[];
		groups?: { key: string; label: string; metrics: ResultMetric[] }[];
		reactionGroups?: ReactionGroup[];
		minReactionMs?: number;
	} = $props();

	const hasReactionGroups = $derived(reactionGroups.length > 0);
</script>

{#snippet metricRows(rows: ResultMetric[])}
	{#each rows as metric (metric.label)}
		<tr class="align-top even:bg-slate-50">
			<th scope="row">{metric.label}</th>
			<td colspan={hasReactionGroups ? 2 : 1} class="text-right tabular-nums">
				{metric.value}
				{#if metric.detail}
					<span class="text-slate-500">({metric.detail})</span>
				{/if}
			</td>
		</tr>
	{/each}
{/snippet}

<div class="overflow-x-auto rounded-xl border border-slate-200 bg-white">
	<table class="summary-table w-full text-left text-xs sm:text-sm">
		<caption class="sr-only">{m.res_attempt_summary()}</caption>
		<thead class="bg-slate-100 text-slate-700">
			<tr>
				<th scope="col">{m.res_col_metric()}</th>
				<th scope="col" class="text-right">{m.res_col_result()}</th>
				{#if hasReactionGroups}
					<th scope="col" class="text-right" class:whitespace-nowrap={minReactionMs !== undefined}>
						{m.res_col_correct_answers()}
						{#if minReactionMs !== undefined}
							<span class="font-normal max-sm:block">≥ {minReactionMs} {m.chart_unit_ms()}</span>
						{/if}
					</th>
				{/if}
			</tr>
		</thead>
		<tbody class="divide-y divide-slate-200">
			{@render metricRows(metrics)}
			{#each reactionGroups as group (group.label)}
				<tr class="align-top even:bg-slate-50">
					<th scope="row">{group.label}</th>
					<td class="text-right whitespace-nowrap tabular-nums">
						{group.median === null ? '—' : `${group.median} ${m.chart_unit_ms()}`}
						{#if group.median !== null}
							<span class="block text-slate-500 sm:hidden">{m.res_col_median()}</span>
							<span class="hidden text-slate-500 sm:inline">({m.res_col_median()})</span>
						{/if}
					</td>
					<td class="text-right tabular-nums">{group.count}</td>
				</tr>
			{/each}
		</tbody>
		{#each groups as group (group.key)}
			<tbody class="divide-y divide-slate-200 border-t border-slate-200">
				<tr class="bg-slate-100 text-slate-700">
					<th scope="rowgroup" colspan={hasReactionGroups ? 3 : 2}>{group.label}</th>
				</tr>
				{@render metricRows(group.metrics)}
			</tbody>
		{/each}
	</table>
</div>

<style>
	.summary-table :is(th, td) {
		padding: 0.375rem 0.625rem;
	}

	.summary-table tbody th {
		font-weight: 500;
		overflow-wrap: anywhere;
	}
</style>
