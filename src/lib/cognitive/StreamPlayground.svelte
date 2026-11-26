<script lang="ts">
	import { instructions } from './instructions';
	import { onMount } from 'svelte';
	import catalog from './catalog.json';
	import { StreamEngine, isStreamType, type StreamPayload } from './stream';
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
	const type = $derived(
		data.slug === 'emoji' ? 'nback-stream' : isStreamType(data.slug) ? data.slug : 'math'
	);
	const definition = $derived(catalog.tasks.find((t) => t.id === type));
	let engine = $state.raw<StreamEngine | null>(null);
	let revision = $state(0);
	let now = $state(0);
	let n = $state(1);
	let material = $state('figures');
	let submitted = false;
	const view = $derived.by(() => {
		void revision;
		return engine
			? {
					phase: engine.phase,
					part: engine.part,
					stimulus: engine.stimulus,
					deadline: engine.deadline,
					phaseUntil: engine.phaseUntil,
					duration: engine.durations[engine.part - 1]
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
	function start() {
		engine ??= new StreamEngine(type, crypto.randomUUID(), n, material);
		engine.start(performance.now());
		update();
	}
	function answer(response: string) {
		engine?.answer(response, performance.now());
		update();
	}
	onMount(() => {
		const timer = setInterval(() => {
			engine?.tick(performance.now());
			update();
		}, 20);
		return () => clearInterval(timer);
	});
</script>

<section
	class="mx-auto flex w-full max-w-3xl flex-col items-center gap-5 p-4"
	aria-label={definition?.title}
>
	<h1 class="text-center text-2xl font-semibold">{definition?.title}</h1>
	{#if !view || view.phase === 'intro'}
		<p class="text-center whitespace-pre-line">{instructions[type]}</p>
		{#if type === 'stroop'}<p>
				Часть {view?.part ?? 1}: {(view?.part ?? 1) === 2
					? 'Выбирайте значение слова.'
					: 'Выбирайте цвет надписи.'}
			</p>{/if}
		{#if type === 'simon'}<p>
				Часть {view?.part ?? 1}: по цвету — красный ←, синий →{view?.part === 3
					? ', зелёный ↑, жёлтый ↓'
					: ''}.
			</p>{/if}
		{#if type === 'nback-stream' && !engine}<label
				>N <select bind:value={n}
					>{#each [1, 2, 3] as value (value)}<option {value}>{value}</option
						>{/each}</select
				></label
			><label
				>Материал <select bind:value={material}
					><option value="figures">Фигуры</option><option value="numbers">Числа</option
					><option value="emoji">Эмодзи</option></select
				></label
			>{/if}
		<button class="rounded-xl bg-green-700 px-6 py-3 text-white" onclick={start}
			>Начать{view ? ' часть' : ''}</button
		>
	{:else if view.phase === 'memorize'}
		<ProgressBar min={0} max={20000} progress={Math.max(0, view.phaseUntil - now)} />
		<p>Запомните шесть слов</p>
		<p class="text-center text-2xl">{engine?.memoryWords.join(' · ')}</p>
	{:else if view.phase === 'countdown'}<p class="p-16 text-7xl" aria-live="polite">
			{Math.max(1, Math.ceil((view.phaseUntil - now) / 1000))}
		</p>
	{:else if view.phase === 'answer' && view.stimulus}
		<ProgressBar
			min={0}
			max={type === 'memory' ? 5000 : view.duration}
			progress={Math.max(0, view.deadline - now)}
		/>
		<p>{view.stimulus.rule}</p>
		<div
			class="relative flex min-h-52 w-full items-center justify-center rounded-xl"
			style:background-color={type === 'numericStroop' ? view.stimulus.color : undefined}
		>
			{#if type === 'numericStroop'}<div class="flex items-center gap-12">
					{#each view.stimulus.options as option, i (option)}<button
							class="min-h-24 min-w-20"
							style:font-size={`${view.stimulus.sizes?.[i]}px`}
							onclick={() => answer(option)}>{option}</button
						>{/each}
				</div>
			{:else}<p
					class="stimulus text-center text-6xl"
					style:color={view.stimulus.color}
					style:transform={view.stimulus.position === 'left'
						? 'translateX(-100px)'
						: view.stimulus.position === 'right'
							? 'translateX(100px)'
							: view.stimulus.position === 'up'
								? 'translateY(-60px)'
								: view.stimulus.position === 'down'
									? 'translateY(60px)'
									: undefined}
				>
					{view.stimulus.text}
				</p>{/if}
		</div>
		<div class="grid w-full grid-cols-2 gap-3">
			{#each view.stimulus.options as option (option)}<button
					class="min-h-16 rounded-xl bg-slate-700 p-4 text-lg text-white"
					onclick={() => answer(option)}>{option}</button
				>{/each}
		</div>
	{:else if view.phase === 'finished'}<p>Прохождение завершено.</p>{/if}
</section>
