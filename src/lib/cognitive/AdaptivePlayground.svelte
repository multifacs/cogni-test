<script lang="ts">
	import { instructions } from './instructions';
	import { onMount } from 'svelte';
	import { AdaptiveEngine, isAdaptiveType } from './adaptive';
	import type { StreamPayload } from './stream';
	import ProgressBar from '$lib/components/ui/ProgressBar.svelte';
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
	const type = $derived(isAdaptiveType(data.slug) ? data.slug : 'numbers');
	let engine = $state.raw<AdaptiveEngine | null>(null);
	let revision = $state(0);
	let now = $state(0);
	let position = $state(0);
	let answers = $state<string[]>([]);
	let submitted = false;
	const view = $derived.by(() => {
		void revision;
		return engine
			? {
					phase: engine.phase,
					sequence: engine.sequence,
					board: engine.board,
					options: engine.options,
					length: engine.length,
					deadline: engine.deadline,
					phaseUntil: engine.phaseUntil,
					showStart: engine.showStart,
					trial: engine.trials.length + 1,
					last: engine.trials.at(-1)
				}
			: null;
	});
	const lit = $derived(
		view?.phase === 'show' &&
			type === 'corsi-block' &&
			Math.floor(now - view.showStart) % 850 < 600
			? Number(view.sequence[Math.floor((now - view.showStart) / 850)])
			: -1
	);
	function update() {
		now = performance.now();
		if (engine?.phase === 'answer' && answers.length !== engine.length) {
			answers = Array(engine.length).fill('');
			position = 0;
		}
		revision++;
		if (engine?.phase === 'finished' && !submitted) {
			submitted = true;
			gameEnd();
			void sendResults(engine.payload());
		}
	}
	function start() {
		engine = new AdaptiveEngine(type);
		engine.start(performance.now());
		update();
	}
	function sync() {
		if (engine && type !== 'corsi-block') engine.response = [...answers];
	}
	function submit() {
		sync();
		engine?.submit(performance.now());
		answers = [];
		update();
	}
	onMount(() => {
		const timer = setInterval(() => {
			sync();
			const previous = engine?.phase;
			engine?.tick(performance.now());
			if (previous === 'answer' && engine?.phase !== 'answer') answers = [];
			update();
		}, 20);
		return () => clearInterval(timer);
	});
</script>

<section class="mx-auto flex w-full max-w-3xl flex-col items-center gap-4 p-4">
	<h1 class="text-xl font-semibold">{catalog.tasks.find((t) => t.id === type)?.title}</h1>
	{#if !view}<p>{instructions[type]}</p>
		<button class="rounded-xl bg-green-700 px-6 py-3 text-white" onclick={start}>Начать</button>
	{:else if view.phase === 'countdown'}<p class="p-16 text-7xl">
			{Math.max(1, Math.ceil((view.phaseUntil - now) / 1000))}
		</p>
	{:else if view.phase === 'show' || view.phase === 'answer' || view.phase === 'feedback'}
		<p>Проба {Math.min(10, view.trial)} из 10</p>
		{#if view.phase === 'answer'}<ProgressBar
				min={0}
				max={type === 'corsi-block' ? 15000 : 30000}
				progress={Math.max(0, view.deadline - now)}
			/>{:else if view.phase === 'show' && type !== 'corsi-block'}<ProgressBar
				min={0}
				max={type === 'numbers' ? 10000 : 5000}
				progress={Math.max(0, view.phaseUntil - now)}
			/>{/if}
		{#if type === 'corsi-block'}
			<div
				class={[
					'relative aspect-square w-full max-w-lg rounded-xl bg-slate-200',
					{
						'bg-green-200': view.phase === 'feedback' && view.last?.correct,
						'bg-red-200': view.phase === 'feedback' && !view.last?.correct
					}
				]}
			>
				{#each view.board as block, i (`${view.trial}:${i}`)}<button
						aria-label={`Блок ${i + 1}`}
						class={[
							'absolute h-[12%] w-[12%] rounded-md border-2 border-slate-500',
							lit === i ? 'bg-yellow-300' : 'bg-slate-600'
						]}
						style:left={`${block.x * 100 - 6}%`}
						style:top={`${block.y * 100 - 6}%`}
						disabled={view.phase !== 'answer'}
						onclick={() => {
							engine?.click(i, performance.now());
							update();
						}}
					></button>{/each}
			</div>
		{:else if view.phase === 'show'}<p class="py-16 text-center text-4xl tracking-widest">
				{view.sequence.join(' ')}
			</p>
		{:else if view.phase === 'answer'}
			<p>Воспроизведите ряд. Забытые позиции можно оставить пустыми.</p>
			<div class="flex flex-wrap justify-center gap-2">
				{#each answers.keys() as i (`${view.trial}:${i}`)}<label
						class="flex flex-col items-center text-xs"
						>{i + 1}{#if type === 'numbers'}<input
								class="h-14 w-12 rounded-lg border border-slate-400 text-center text-xl"
								aria-label={`Позиция ${i + 1}`}
								inputmode="numeric"
								maxlength="1"
								bind:value={answers[i]}
								oninput={() => sync()}
							/>{:else}<button
								class={[
									'h-14 w-12 rounded-lg border text-xl',
									position === i
										? 'border-blue-600 bg-blue-100'
										: 'border-slate-400'
								]}
								onclick={() => {
									position = i;
								}}>{answers[i] || '·'}</button
							>{/if}</label
					>{/each}
			</div>
			{#if type === 'letters'}<div class="flex flex-wrap justify-center gap-2">
					{#each view.options as letter (letter)}<button
							class="h-12 w-12 rounded-lg bg-slate-700 text-white"
							onclick={() => {
								answers[position] = letter;
								position = Math.min(position + 1, answers.length - 1);
								sync();
							}}>{letter}</button
						>{/each}<button
						class="rounded-lg border p-2"
						onclick={() => {
							answers[position] = '';
							sync();
						}}>Очистить</button
					>
				</div>{/if}
			<button class="rounded-xl bg-green-700 px-6 py-3 text-white" onclick={submit}
				>Ответить</button
			>
		{:else}<p>{view.last?.correct ? 'Верно' : 'Ошибка'}</p>{/if}
	{:else if view.phase === 'finished'}<p>Прохождение завершено.</p>{/if}
</section>
