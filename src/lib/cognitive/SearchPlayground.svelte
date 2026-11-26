<script lang="ts">
	import { instructions } from './instructions';
	import { onMount } from 'svelte';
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
	let first = $state<number | null>(null);
	let zoom = $state(1);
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
	function select(id: number) {
		if (type === 'attention') {
			engine?.select([id], performance.now());
			update();
			return;
		}
		if (first === null) {
			first = id;
			return;
		}
		const columns = view?.board?.columns ?? 1;
		const sameRow = Math.floor(first / columns) === Math.floor(id / columns);
		if (sameRow && id >= first)
			engine?.select(
				Array.from({ length: id - first + 1 }, (_, i) => first! + i),
				performance.now()
			);
		first = null;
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
	<h1 class="text-xl font-semibold">{catalog.tasks.find((t) => t.id === type)?.title}</h1>
	{#if !view}<p>{instructions[type]}</p>
		<button
			class="rounded-xl bg-green-700 px-6 py-3 text-white"
			onclick={() => {
				engine = new SearchEngine(type);
				engine.start(performance.now());
				update();
			}}>Начать</button
		>
	{:else if view.phase === 'answer' && view.board}
		<p>
			Поле {view.index + 1} из 3 · Найдено {view.found.length} из {view.board.targets.length}
		</p>
		<ProgressBar min={0} max={60000} progress={Math.max(0, view.deadline - now)} />
		{#if type === 'attention'}<p>
				Найдите: {view.board.targets.map((t) => t.value).join(' · ')}
			</p>{:else}<p>Выделяйте слова слева направо от первой буквы до последней.</p>{/if}
		{#if view.index > 0 && type === 'munsterberg'}<label
				>Масштаб <input
					type="range"
					min="1"
					max="2.5"
					step="0.1"
					bind:value={zoom}
				/></label
			>{/if}
		<div class="w-full overflow-auto">
			<div
				class="grid gap-1"
				style:touch-action={type === 'munsterberg' ? 'none' : undefined}
				style:grid-template-columns={`repeat(${view.board.columns},minmax(0,1fr))`}
				style:width={`${zoom * 100}%`}
			>
				{#each view.board.cells as value, id (`${view.index}:${id}`)}<button
						class={[
							'min-h-9 rounded border text-center font-semibold sm:min-h-12',
							foundCells.includes(id)
								? 'border-green-500 bg-green-100'
								: 'border-slate-300 bg-white'
						]}
						aria-label={`${value}, клетка ${id + 1}`}
						onpointerdown={(event) => {
							if (type === 'munsterberg') {
								event.preventDefault();
								first = id;
								event.currentTarget.releasePointerCapture(event.pointerId);
							}
						}}
						onpointerup={(event) => {
							if (type === 'munsterberg' && first !== null && first !== id) {
								event.preventDefault();
								select(id);
							}
						}}
						onclick={(event) => {
							if (type === 'munsterberg' && event.detail > 0) return;
							select(id);
						}}>{value}</button
					>{/each}
			</div>
		</div>
	{:else}<p>Прохождение завершено.</p>{/if}
</section>
