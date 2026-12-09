<script lang="ts">
	import * as m from '$lib/paraglide/messages.js';
	import ResultMetrics from '$lib/components/charts/ResultMetrics.svelte';
	import ResultSummaryTable from '$lib/components/charts/ResultSummaryTable.svelte';
	import { formatTime } from '$lib/components/charts/result-metrics';
	import { PAIRS_PER_SESSION } from './logic/generation';
	import type { SyllableFormationAttemptRow } from './types';

	let { results, compact = false }: { results: SyllableFormationAttemptRow[]; compact?: boolean } =
		$props();
	const Metrics = $derived(compact ? ResultSummaryTable : ResultMetrics);
	const correct = $derived(results.filter((row) => row.isCorrect).length);
	const seconds = (ms: number) => formatTime(ms / 1000, m.chart_unit_sec());
</script>

<div class="w-full space-y-4">
	<Metrics
		metrics={[
			{ label: m.sf_fully_restored(), value: m.x_of_y({ x: correct, y: PAIRS_PER_SESSION }) }
		]}
	/>

	{#if results.length}
		<div class="overflow-x-auto rounded-xl border border-slate-200">
			<table class="w-full text-left text-sm">
				<thead class="bg-slate-100 text-slate-700">
					<tr>
						<th scope="col" class="px-3 py-2">{m.sf_col_pair()}</th>
						<th scope="col" class="px-3 py-2">{m.sf_col_association()}</th>
						<th scope="col" class="px-3 py-2">{m.sf_col_answer()}</th>
						<th scope="col" class="px-3 py-2">{m.res_col_result()}</th>
					</tr>
				</thead>
				<tbody>
					{#each results as row (row.pairIndex)}
						<tr
							data-testid="result-row"
							class="border-t border-slate-200 align-top even:bg-slate-50"
						>
							<th scope="row" class="px-3 py-2 font-medium wrap-anywhere"
								>{row.phrase}</th
							>
							<td class="px-3 py-2 wrap-anywhere">
								{row.association?.trim() ? row.association : '—'}
								<span class="block text-xs text-slate-600"
									>{seconds(row.associationMs)}{row.associationTimedOut
										? ` · ${m.res_timeout()}`
										: ''}</span
								>
							</td>
							<td class="px-3 py-2 wrap-anywhere">
								<span data-testid="result-answer"
									>{row.recalledPhrase?.trim() ? row.recalledPhrase : '—'}</span
								>
								<span class="block text-xs text-slate-600"
									>{seconds(row.reactionTimeMs)}{row.timedOut
										? ` · ${m.res_timeout()}`
										: ''}</span
								>
							</td>
							<td
								class="px-3 py-2 font-medium {row.isCorrect
									? 'text-emerald-800'
									: 'text-rose-800'}"
							>
								{row.isCorrect
									? m.rc_correct()
									: row.recalledPhrase?.trim()
										? m.sf_no_match()
										: m.sf_no_answer()}
							</td>
						</tr>
					{/each}
				</tbody>
			</table>
		</div>
	{/if}
</div>
