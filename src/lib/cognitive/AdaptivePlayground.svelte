<script lang="ts">
	import { onMount } from 'svelte';
	import { AdaptiveEngine, isAdaptiveType } from './adaptive';
	import type { StreamPayload } from './stream';
	import ProgressBar from '$lib/components/ui/ProgressBar.svelte';
	import { stimulusFeedback } from '$lib/cognitive/interaction-feedback';
	import catalog from './catalog.json';
	import * as m from '$lib/paraglide/messages.js';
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
					trial: engine.trials.length + (engine.phase === 'feedback' ? 0 : 1),
					clicks: engine.response.filter((id) => id !== ''),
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
		if (
			type !== 'corsi-block' &&
			engine?.phase === 'answer' &&
			answers.length !== engine.length
		) {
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
	function enterDigit(digit: string) {
		answers[position] = (answers[position] + digit).slice(0, 3);
		sync();
	}
	function removeDigit() {
		answers[position] = answers[position].slice(0, -1);
		sync();
	}
	function handleKey(event: KeyboardEvent) {
		if (
			type !== 'numbers' ||
			view?.phase !== 'answer' ||
			event.ctrlKey ||
			event.metaKey ||
			event.altKey
		)
			return;
		if (/^[0-9]$/.test(event.key)) enterDigit(event.key);
		else if (event.key === 'Backspace') {
			event.preventDefault();
			removeDigit();
		}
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

<svelte:window onkeydown={handleKey} />

<section class="mx-auto flex w-full max-w-3xl flex-col items-center gap-4 p-4">
	{#if !view}
		<h1 class="text-xl font-semibold">{catalog.tasks.find((t) => t.id === type)?.title}</h1>
		<button class="rounded-xl bg-green-700 px-6 py-3 text-white" onclick={start}>{m.action_ready()}</button>
	{:else if type === 'corsi-block' && view.phase === 'countdown'}
		<div class="flex flex-col items-center gap-4 py-12 text-center">
			<p class="font-semibold">{m.adaptive_prepare()}</p>
			<p class="text-6xl tabular-nums" aria-live="polite">
				{Math.max(1, Math.ceil((view.phaseUntil - now) / 1000))}
			</p>
		</div>
	{:else if type === 'corsi-block' && view.phase !== 'finished'}
		{@const answering = view.phase === 'answer'}
		{@const feedback = view.phase === 'feedback'}
		{@const failed = feedback && !view.last?.correct}
		{@const wrongId = failed && !view.last?.timeout ? view.clicks.at(-1) : undefined}
		{@const accepted = wrongId === undefined ? view.clicks : view.clicks.slice(0, -1)}
		<div class="flex w-full max-w-md flex-col items-center gap-3">
			<p class="text-sm font-semibold text-slate-600">{m.task_n_of_10({ n: String(view.trial) })}</p>
			<div class="h-6 w-full shrink-0">
				{#if answering}
					<ProgressBar
						min={0}
						max={15000}
						progress={Math.max(0, view.deadline - now)}
						remainingSeconds={(view.deadline - now) / 1000}
					/>
				{/if}
			</div>
			<p
				class="min-h-6 text-center font-semibold {failed
					? 'text-rose-800'
					: 'text-slate-900'}"
				role="status"
			>
				{view.phase === 'show'
					? m.corsi_memo()
					: answering
						? m.corsi_reproduce()
						: view.last?.timeout
							? m.res_timeout()
							: failed
								? m.wrong_block()
								: m.rc_correct()}
			</p>
			<div
				class="corsi-board relative aspect-square w-full rounded-2xl border border-slate-200 bg-slate-100"
				class:corsi-error={failed}
				class:corsi-success={feedback && !failed}
				role="group"
				aria-label={m.corsi_field_aria()}
				data-custom-feedback
			>
				{#each view.board as block, i (`${view.trial}:${i}`)}
					{@const hits = accepted.filter((id) => id === String(i)).length}
					<button
						type="button"
						aria-label={hits
						? m.corsi_block_hits_aria({ n: String(i + 1), hits: String(hits) })
						: m.corsi_block_aria({ n: String(i + 1) })}
						class="absolute grid size-[12%] -translate-x-1/2 -translate-y-1/2 place-items-center rounded-lg border border-slate-500 text-sm font-bold text-slate-950 focus-visible:outline-2 focus-visible:outline-blue-600"
						style:left={`${block.x * 100}%`}
						style:top={`${block.y * 100}%`}
						style:background-color={wrongId === String(i)
							? '#f87171'
							: lit === i
								? '#fde047'
								: hits
									? `hsl(205 82% ${Math.min(78, 50 + hits * 6)}%)`
									: '#475569'}
						use:stimulusFeedback={hits}
						disabled={!answering}
						onclick={() => {
							engine?.click(i, performance.now());
							update();
						}}
					>
					</button>
				{/each}
			</div>
			<p class="min-h-5 text-sm text-slate-600" class:invisible={!answering}>
				{m.corsi_pressed({ x: String(accepted.length), y: String(view.length) })}
			</p>
		</div>
	{:else if view.phase !== 'finished'}
		<p class="text-sm font-semibold text-slate-600">{m.task_n_of_10({ n: String(view.trial) })}</p>
		<div class="h-6 w-full shrink-0">
			{#if view.phase === 'answer'}<ProgressBar
					min={0}
					max={30000}
					progress={Math.max(0, view.deadline - now)}
					remainingSeconds={(view.deadline - now) / 1000}
				/>{:else if view.phase === 'show'}<ProgressBar
					min={0}
					max={type === 'numbers' ? 10000 : 5000}
					progress={Math.max(0, view.phaseUntil - now)}
					remainingSeconds={(view.phaseUntil - now) / 1000}
				/>{/if}
		</div>
		{#if view.phase === 'show' || view.phase === 'countdown'}
			<p class="min-h-6 text-center font-semibold" class:invisible={view.phase !== 'show'}>
				{type === 'numbers' ? m.seq_memo_numbers() : m.seq_memo_letters()}
			</p>
			<div class="grid min-h-48 w-full place-items-center">
				{#if view.phase === 'show'}
					<ul
						class="m-0 flex list-none flex-wrap justify-center gap-1.5 p-0 sm:gap-2"
						aria-label={type === 'numbers' ? m.seq_row_numbers() : m.seq_row_letters()}
					>
						{#each view.sequence as letter, index (index)}
							<li
								class:w-12={type === 'numbers'}
								class:w-8={type === 'letters'}
								class="grid h-8 place-items-center rounded-lg border border-slate-300 bg-white text-lg font-semibold shadow-sm sm:size-12 sm:text-2xl"
							>
								{letter}
							</li>
						{/each}
					</ul>
				{:else}
					<p class="text-7xl tabular-nums" aria-live="polite">
						{Math.max(1, Math.ceil((view.phaseUntil - now) / 1000))}
					</p>
				{/if}
			</div>
		{:else if view.phase === 'answer'}
			<p>{m.seq_reproduce_hint()}</p>
			<div class="flex flex-wrap justify-center gap-2">
				{#each answers as value, i (`${view.trial}:${i}`)}
					<div class="flex flex-col items-center text-xs">
						<span aria-hidden="true">{i + 1}</span>
						<button
							type="button"
							aria-label={m.cell_pos_aria({ n: String(i + 1), value: value || m.empty_word() })}
							aria-pressed={position === i}
							class={[
								'h-14 w-12 rounded-lg border text-xl tabular-nums',
								position === i ? 'border-blue-600 bg-blue-100' : 'border-slate-400'
							]}
							onclick={() => (position = i)}>{value || '·'}</button
						>
					</div>
				{/each}
			</div>
			{#if type === 'numbers'}
				<div
					class="grid grid-cols-3 gap-2"
					role="group"
					aria-label={m.keypad_aria()}
				>
					{#each '123456789' as digit (digit)}
						<button
							type="button"
							class="h-12 rounded-lg bg-slate-700 text-xl text-white"
							onclick={() => enterDigit(digit)}>{digit}</button
						>
					{/each}
					<button
						type="button"
						class="h-12 rounded-lg border px-2"
						onclick={() => {
							answers[position] = '';
							sync();
						}}>{m.action_clear()}</button
					>
					<button
						type="button"
						class="h-12 rounded-lg bg-slate-700 text-xl text-white"
						onclick={() => enterDigit('0')}>0</button
					>
					<button
						type="button"
						class="h-12 rounded-lg border px-2"
						aria-label={m.delete_last_aria()}
						onclick={removeDigit}>⌫</button
					>
				</div>
			{:else}
				<div class="flex flex-wrap justify-center gap-2">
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
						}}>{m.action_clear()}</button
					>
				</div>{/if}
			<button class="rounded-xl bg-green-700 px-6 py-3 text-white" onclick={submit}
				>{m.action_answer()}</button
			>
		{:else}<div class="min-h-48" aria-hidden="true"></div>{/if}
	{:else}<p>{m.flow_finished()}</p>{/if}
</section>

<style>
	.corsi-board.corsi-success {
		background-color: #bbf7d0;
	}

	.corsi-board.corsi-error {
		background-color: #fecaca;
		animation: corsi-error 500ms ease-out;
	}

	@keyframes corsi-error {
		from {
			box-shadow: 0 0 0 4px #ef4444;
			background-color: #fca5a5;
		}
		to {
			box-shadow: 0 0 0 0 #fecaca;
			background-color: #fecaca;
		}
	}

	@media (prefers-reduced-motion: reduce) {
		.corsi-board.corsi-error {
			animation: none;
		}
	}
</style>
