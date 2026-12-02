<script lang="ts">
	import WordSearchBoard from './WordSearchBoard.svelte';
	import { onMount } from 'svelte';
	import * as m from '$lib/paraglide/messages.js';
	import { SearchEngine, isSearchType } from './search';
	import type { StreamPayload } from './stream';
	import catalog from './catalog.json';
	import ProgressBar from '$lib/components/ui/ProgressBar.svelte';
	let {
		data,
		gameEnd,
		sendResults
	}: {
		data: { slug: string };
		gameEnd: () => void;
		sendResults: (payload: StreamPayload) => void | Promise<void>;
	} = $props();
	const type = $derived(isSearchType(data.slug) ? data.slug : 'attention');
	let engine = $state.raw<SearchEngine | null>(null);
	let revision = $state(0);
	let now = $state(0);
	let submitted = false;
	const view = $derived.by(() => {
		void revision;
		return engine
			? {
					phase: engine.phase,
					board: engine.board,
					index: engine.index,
					found: [...engine.found],
					deadline: engine.deadline
				}
			: null;
	});
	const foundCells = $derived(
		view?.found.flatMap((f) => view.board?.targets[f.target].path ?? []) ?? []
	);
	function update() {
		now = performance.now();
		revision++;
		if (engine?.phase === 'finished' && !submitted) {
			submitted = true;
			gameEnd();
			void sendResults(engine.payload());
		}
	}
	function select(path: number[]) {
		if (!engine || engine.phase !== 'answer') return;
		engine.select(path, performance.now());
		update();
	}
	onMount(() => {
		const timer = setInterval(() => {
			engine?.tick(performance.now());
			update();
		}, 25);
		return () => clearInterval(timer);
	});
</script>

<section class="mx-auto flex w-full max-w-3xl flex-col items-center gap-4 p-3">
	{#if !view}
		<h1 class="text-xl font-semibold">{catalog.tasks.find((t) => t.id === type)?.title}</h1>
		<button
			class="rounded-xl bg-green-700 px-6 py-3 text-white"
			onclick={() => {
				engine = new SearchEngine(type);
				engine.start(performance.now());
				update();
			}}>{m.action_ready()}</button
		>
	{:else if view.phase === 'answer' && view.board}
		<p>
			{m.search_field_progress({
				index: String(view.index + 1),
				total: '3',
				found: String(view.found.length),
				targets: String(view.board.targets.length)
			})}
		</p>
		<ProgressBar
			min={0}
			max={60000}
			progress={Math.max(0, view.deadline - now)}
			remainingSeconds={(view.deadline - now) / 1000}
		/>
		{#if type === 'attention'}<p>
				{m.search_find_label({
					targets: view.board.targets.map((t) => t.value).join(' · ')
				})}
			</p>{:else}<p>{m.search_select_hint()}</p>{/if}
		{#if type === 'munsterberg'}
			{#key view.index}
				<WordSearchBoard
					board={view.board}
					{foundCells}
					canZoom={view.index > 0}
					onselect={select}
				/>
			{/key}
		{:else}
			<div class="grid w-full grid-cols-5 gap-1">
				{#each view.board.cells as value, id (`${view.index}:${id}`)}
					<button
						class={[
							'min-h-9 rounded border text-center font-semibold sm:min-h-12',
							foundCells.includes(id)
								? 'border-green-500 bg-green-100'
								: 'border-slate-300 bg-white'
						]}
						aria-label={m.grid_cell_aria({ value, id: String(id + 1) })}
						onclick={() => select([id])}>{value}</button
					>
				{/each}
			</div>
		{/if}
	{:else}<p>{m.flow_finished()}</p>{/if}
</section>
