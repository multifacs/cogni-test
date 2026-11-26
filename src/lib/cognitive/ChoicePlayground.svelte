<script lang="ts">
	import { instructions } from './instructions';
	import { onMount } from 'svelte';
	import { ChoiceEngine, isChoiceType } from './choice';
	import type { StreamPayload } from './stream';
	import ProgressBar from '$lib/components/ui/ProgressBar.svelte';
	import RavenMatrixBoard from '$lib/exercises/raven-matrices/components/RavenMatrixBoard.svelte';
	import RavenCell from '$lib/exercises/raven-matrices/components/RavenCell.svelte';
	import ProjectionView from '$lib/exercises/rotation/components/ProjectionView.svelte';
	import VoxelRender from '$lib/exercises/rotation/components/VoxelRender.svelte';
	import OrigamiStage from '$lib/exercises/origami/components/OrigamiStage.svelte';
	import OrigamiOptions from '$lib/exercises/origami/components/OrigamiOptions.svelte';
	import catalog from './catalog.json';
	let {
		data,
		gameEnd,
		sendResults
	}: {
		data: { slug: string };
		gameEnd: () => void;
		sendResults: (payload: StreamPayload) => void | Promise<void>;
	} = $props();
	const type = $derived(isChoiceType(data.slug) ? data.slug : 'rotation');
	let engine = $state.raw<ChoiceEngine | null>(null);
	let revision = $state(0);
	let now = $state(0);
	let submitted = false;
	const view = $derived.by(() => {
		void revision;
		return engine
			? {
					task: engine.tasks[engine.index],
					index: engine.index,
					phase: engine.phase,
					deadline: engine.deadline
				}
			: null;
	});
	function update() {
		now = performance.now();
		revision++;
		if (engine?.phase === 'finished' && !submitted) {
			submitted = true;
			gameEnd();
			void sendResults(engine.payload());
		}
	}
	function answer(index: number) {
		engine?.answer(index, performance.now());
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

<section class="mx-auto flex w-full max-w-4xl flex-col items-center gap-4 p-3">
	<h1 class="text-xl font-semibold">{catalog.tasks.find((t) => t.id === type)?.title}</h1>
	{#if !view}<p>{instructions[type]}</p>
		<button
			class="rounded-xl bg-green-700 px-6 py-3 text-white"
			onclick={() => {
				engine = new ChoiceEngine(type);
				engine.start(performance.now());
				update();
			}}>Начать</button
		>
	{:else if view.task && view.phase !== 'finished'}
		<p>Задание {view.index + 1} из 10</p>
		{#if view.phase === 'answer'}<ProgressBar
				min={0}
				max={30000}
				progress={Math.max(0, view.deadline - now)}
			/>{/if}
		{#if view.phase === 'pause'}<div
				class="min-h-80"
				aria-label="Переход к следующему заданию"
			></div>
		{:else if view.task.raven}
			<div class="grid w-full gap-4 md:grid-cols-2">
				<RavenMatrixBoard task={view.task.raven} />
				<div class="grid grid-cols-3 gap-2">
					{#each view.task.raven.answerOptions as option, i (option.id)}<button
							class="rounded-xl border bg-white p-2"
							aria-label={`Вариант ${i + 1}`}
							onclick={() => answer(i)}
							><RavenCell
								cell={option.cell}
								cellId={`choice-${view.index}-${i}`}
								missing={false}
								compact={true}
							/></button
						>{/each}
				</div>
			</div>
		{:else if view.task.rotation}
			<div class="flex w-full max-w-md gap-4">
				<ProjectionView
					structure={view.task.rotation.structure}
					view="front"
				/><ProjectionView structure={view.task.rotation.structure} view="right" />
			</div>
			<div class="grid w-full grid-cols-2 gap-3">
				{#each view.task.rotation.options as option, i (`${view.index}:${i}`)}<button
						class="rounded-xl border bg-white p-2"
						aria-label={`Вариант ${i + 1}`}
						onclick={() => answer(i)}
						><VoxelRender
							cells={option}
							gridSize={view.task.rotation.gridSize}
							rotation={view.task.rotation.rotation}
						/></button
					>{/each}
			</div>
		{:else if view.task.origami}
			{#key view.index}<OrigamiStage
					steps={view.task.origami.steps}
					onfinished={() => {
						engine?.open(performance.now());
						update();
					}}
					onreplay={() => {
						engine?.replay(performance.now());
						update();
					}}
				/>{/key}
			{#if view.phase === 'answer'}<OrigamiOptions
					options={view.task.origami.options}
					correctIndex={view.task.correctIndex}
					selectedIndex={null}
					isLocked={false}
					onselect={answer}
				/>{/if}
		{/if}
	{:else}<p>Прохождение завершено.</p>{/if}
</section>
