<script lang="ts">
	import SwallowBoard from '$lib/tests/swallow/SwallowBoard.svelte';
	import SimonBoard from '$lib/exercises/simon/SimonBoard.svelte';
	import { BLOCK_DURATIONS_MS } from '$lib/exercises/simon/logic/engine';
	import StroopBoard from './StroopBoard.svelte';
	import { stroopColors } from './stroop-colors';
	import { translate } from '$lib/utils/common';
	import * as m from '$lib/paraglide/messages.js';
	import { stimulusFeedback } from '$lib/cognitive/interaction-feedback';
	import { onMount } from 'svelte';
	import catalog from './catalog.json';
	import { StreamEngine, isStreamType, type StreamPayload } from './stream';
	import ProgressBar from '$lib/components/ui/ProgressBar.svelte';
	import { enLexiconVersion } from '$lib/lexicon-en';
	import { lexiconVersion } from '$lib/lexicon';
	let {
		data,
		gameEnd,
		sendResults
	}: {
		data: { slug: string; memoryLocale?: 'ru' | 'en' };
		gameEnd: () => void;
		sendResults: (payload: StreamPayload) => void | Promise<void>;
	} = $props();
	const type = $derived(
		data.slug === 'emoji' ? 'nback-stream' : isStreamType(data.slug) ? data.slug : 'math'
	);
	const memoryMessages = $derived({ locale: data.memoryLocale });
	const title = $derived(
		type === 'memory'
			? m.test_title_memory({}, memoryMessages)
			: catalog.tasks.find((task) => task.id === type)?.title
	);
	let engine = $state.raw<StreamEngine | null>(null);
	let revision = $state(0);
	let now = $state(0);
	let n = $state(1);
	let material = $state('figures');
	let submitted = false;
	let lastInput = 'unknown';
	const inputModes = new Set<string>();
	const birdDirections = ['left', 'right', 'up', 'down'] as const;
	const birdArrows = { up: '↑', down: '↓', left: '←', right: '→' };
	const view = $derived.by(() => {
		void revision;
		return engine
			? {
					phase: engine.phase,
					part: engine.part,
					stimulus: engine.stimulus,
					lastResponse: engine.trials.at(-1),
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
			const payload = engine.payload();
			payload.meta.input_mode =
				inputModes.size > 1 ? 'mixed' : ([...inputModes][0] ?? 'unknown');
			void sendResults(payload);
		}
	}
	function start() {
		const memoryLexiconVersion =
			data.memoryLocale === 'en'
				? enLexiconVersion
				: data.memoryLocale === 'ru'
					? lexiconVersion
					: undefined;
		engine ??= new StreamEngine(
			type,
			Array.from(crypto.getRandomValues(new Uint32Array(4))).join('-'),
			n,
			material,
			{ memoryLexiconVersion }
		);
		engine.start(performance.now());
		update();
	}
	function stroopWord(word: string) {
		const choice = stroopColors.find(({ name }) => name === word);
		return choice ? translate(choice.color) : word;
	}

	function responseLabel(option: string) {
		if (type === 'math') return option === 'Да' ? m.qtype_yes() : m.qtype_no();
		if (type === 'memory') {
			return option === 'Было'
				? m.stream_memory_seen({}, memoryMessages)
				: m.stream_memory_unseen({}, memoryMessages);
		}
		return option;
	}

	function answer(response: string) {
		inputModes.add(lastInput);
		engine?.answer(response, performance.now());
		update();
	}
	onMount(() => {
		const pointer = (event: PointerEvent) => {
			lastInput = event.pointerType;
		};
		const key = () => {
			lastInput = 'keyboard';
		};
		window.addEventListener('pointerdown', pointer, true);
		window.addEventListener('keydown', key, true);
		const timer = setInterval(() => {
			engine?.tick(performance.now());
			update();
		}, 20);
		return () => {
			clearInterval(timer);
			window.removeEventListener('pointerdown', pointer, true);
			window.removeEventListener('keydown', key, true);
		};
	});
</script>

{#if type === 'simon' && view?.phase !== 'finished'}
	<SimonBoard
		part={view?.part ?? 1}
		duration={view?.duration ?? BLOCK_DURATIONS_MS[1]}
		remaining={Math.max(0, (view?.deadline ?? 0) - now)}
		stimulus={view?.stimulus ?? null}
		onstart={start}
		onanswer={answer}
	/>
{:else if type === 'stroop' && view?.phase === 'answer' && view.stimulus}
	<StroopBoard
		word={stroopWord(view.stimulus.text)}
		color={view.stimulus.color ?? 'var(--main-text-color)'}
		instruction={view.part === 2 ? m.stroop_rule_word() : m.stroop_rule_color()}
		stimulusNumber={Number(view.stimulus.historyIndex ?? 0) + 1}
		duration={view.duration}
		progress={view.duration - Math.max(0, view.deadline - now)}
		remainingSeconds={(view.deadline - now) / 1000}
		onanswer={(choice) => answer(choice.name)}
	/>
{:else if type === 'swallow' && view?.phase === 'answer' && view.stimulus}
	<SwallowBoard
		background={view.stimulus.reverse ? 'red' : 'blue'}
		direction={birdDirections[Number(view.stimulus.center)]}
		stimulusNumber={Number(view.stimulus.historyIndex ?? 0) + 1}
		duration={view.duration}
		progress={Math.max(0, view.deadline - now)}
		remainingSeconds={(view.deadline - now) / 1000}
		onanswer={(direction) => answer(birdArrows[direction])}
	/>
{:else}
	<section
		class="mx-auto flex w-full max-w-3xl flex-col items-center gap-5 p-4"
		aria-label={title}
	>
		{#if !view || view.phase === 'intro'}
			<h1 class="text-center text-2xl font-semibold">{title}</h1>
			{#if type === 'stroop'}<p>
					{m.stroop_part_line({
						part: String(view?.part ?? 1),
						rule: (view?.part ?? 1) === 2 ? m.stroop_rule_word() : m.stroop_rule_color()
					})}
				</p>{/if}
			{#if type === 'nback-stream' && !engine}<label
					>N <select bind:value={n}
						>{#each [1, 2, 3] as value (value)}<option {value}>{value}</option
							>{/each}</select
					></label
				><label
					>{m.stroop_material()} <select bind:value={material}
						><option value="figures">{m.mat_figures()}</option><option value="numbers"
							>{m.mat_numbers()}</option
						><option value="emoji">{m.mat_emoji()}</option></select
					></label
				>{/if}
			<button class="rounded-xl bg-green-700 px-6 py-3 text-white" onclick={start}
				>{type === 'stroop' ? m.stroop_start_part() : m.action_ready({}, memoryMessages)}</button
			>
		{:else if view.phase === 'memorize'}
			<ProgressBar
				min={0}
				max={20000}
				progress={Math.max(0, view.phaseUntil - now)}
				remainingSeconds={(view.phaseUntil - now) / 1000}
			/>
			<p class="text-lg font-semibold">{m.memo_six_words({}, memoryMessages)}</p>
			<ul class="grid w-full max-w-lg grid-cols-2 gap-3 sm:grid-cols-3">
				{#each engine?.memoryWords ?? [] as word (word)}
					<li
						class="min-w-0 rounded-xl border border-slate-300 bg-white px-2 py-4 text-center text-lg font-semibold text-slate-900 shadow-sm sm:text-xl"
					>
						{word}
					</li>
				{/each}
			</ul>
		{:else if view.phase === 'countdown'}
			<div class="flex flex-col items-center gap-4 py-10 text-center">
				<p class="text-xl font-semibold">{m.prepare_answers({}, memoryMessages)}</p>
				<p class="text-7xl tabular-nums" aria-live="polite">
					{Math.max(1, Math.ceil((view.phaseUntil - now) / 1000))}
				</p>
			</div>
		{:else if view.phase === 'answer' && view.stimulus}
			<ProgressBar
				min={0}
				max={type === 'memory' ? 5000 : view.duration}
				progress={Math.max(0, view.deadline - now)}
				remainingSeconds={(view.deadline - now) / 1000}
			/>
			{@const stimulusNumber = Number(view.stimulus.historyIndex ?? 0) + 1}
			<div class="flex w-full items-center justify-between gap-3 text-sm tabular-nums">
				<p>{m.stimulus_n({ n: stimulusNumber })}</p>
				{#if view.lastResponse?.part === view.part && view.lastResponse?.timeout}
					<p>{m.res_timeout()}</p>
				{/if}
			</div>
			<p>
				{type === 'math'
					? m.stream_math_prompt()
					: type === 'memory'
						? m.stream_memory_prompt({}, memoryMessages)
						: view.stimulus.rule}
			</p>
			<div
				class="relative flex min-h-52 w-full items-center justify-center rounded-xl"
				use:stimulusFeedback={stimulusNumber}
				style:background-color={type === 'numericStroop' ? view.stimulus.color : undefined}
			>
				{#if type === 'numericStroop'}<div class="flex items-center gap-12">
						{#each view.stimulus.options as option, i (option)}<button
								class="min-h-24 min-w-20"
								style:font-size={`${view.stimulus.sizes?.[i]}px`}
								onclick={() => answer(option)}>{responseLabel(option)}</button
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
						onclick={() => answer(option)}>{responseLabel(option)}</button
					>{/each}
			</div>
		{:else if view.phase === 'finished'}<p>{m.flow_finished()}</p>{/if}
	</section>
{/if}
