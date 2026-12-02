<script lang="ts">
	import WordSearchBoard from '$lib/cognitive/WordSearchBoard.svelte';
	import { flashInteraction, stimulusFeedback } from '$lib/cognitive/interaction-feedback';
	import { onMount, tick as flush } from 'svelte';
	import * as m from '$lib/paraglide/messages.js';
	import Button from '$lib/components/ui/Button.svelte';
	import { enqueueAttempt, flushQueue } from '$lib/client/offline-queue';
	import { ProtocolEngine } from './engine';
	import { definitions, isProtocolType, type ProtocolType } from './config';
	import type { ProtocolPayload } from './types';
	import Result from './Result.svelte';
	import ProgressBar from '$lib/components/ui/ProgressBar.svelte';

	let {
		data,
		gameEnd,
		sendResults
	}: {
		data: { slug: string };
		gameEnd: () => void;
		sendResults?: (results: ProtocolPayload) => void | Promise<void>;
	} = $props();

	const type = $derived(
		(isProtocolType(data.slug) ? data.slug : 'memory_matrix') as ProtocolType
	);
	const definition = $derived(definitions[type]);
	let engine = $state.raw<ProtocolEngine | null>(null);
	let revision = $state(0);
	let now = $state(0);
	let answerText = $state('');

	let saving = $state(false);
	let saveError = $state('');
	let finishedPayload = $state.raw<ProtocolPayload | null>(null);
	let inputMode: 'mouse' | 'touch' | 'keyboard' = 'mouse';
	let submitted = false;
	let sessionId = '';
	let animationFrame = 0;
	let scheduledTrial = -1;
	let mounted = false;
	let displayedTrial = -1;

	const view = $derived.by(() => {
		void revision;
		if (!engine) return null;
		return {
			phase: engine.phase,
			current: engine.current
				? {
						...engine.current,
						stimulus: {
							...engine.current.stimulus,
							locked_cell_ids: [...(engine.current.stimulus.locked_cell_ids ?? [])]
						},
						events: [...engine.current.events],
						rounds: engine.current.rounds?.map((round) => ({ ...round }))
					}
				: null,
			selected: [...engine.selected]
		};
	});
	const stimulus = $derived(view?.current?.stimulus);
	const currentRound = $derived(view?.current?.rounds?.at(-1));
	const gridSize = $derived(stimulus?.grid_size ?? stimulus?.grid_snapshot?.[0]?.length ?? 10);
	const letters = $derived(stimulus?.grid_snapshot?.join('').split(''));
	const cells = $derived(
		stimulus?.values_snapshot ??
			letters ??
			Array.from({ length: gridSize * gridSize }, () => '')
	);
	const foundCells = $derived(
		(view?.current?.events ?? [])
			.filter((event) => event.is_correct)
			.flatMap((event) =>
				Array.isArray(event.selected_path) ? (event.selected_path as number[]) : []
			)
	);
	const remaining = $derived.by(() => {
		if (!engine || !view?.current || view.phase === 'ready' || view.phase === 'finished')
			return null;
		if (
			view.phase === 'show' ||
			view.phase === 'feedback' ||
			view.phase === 'waiting' ||
			view.phase === 'green_pending'
		)
			return null;
		return Number.isFinite(engine.deadline)
			? Math.max(0, Math.ceil((engine.deadline - now) / 1000))
			: null;
	});

	function rememberPointer(event: PointerEvent) {
		inputMode = event.pointerType === 'touch' ? 'touch' : 'mouse';
	}

	function update() {
		if (!engine || !mounted) return;
		now = performance.now();
		if (engine.current && engine.current.trial_index !== displayedTrial) {
			displayedTrial = engine.current.trial_index;
			answerText = '';
		}
		revision += 1;
		if (engine.phase === 'finished' && !submitted) {
			void finish();
			return;
		}
		void scheduleOnset();
	}

	async function scheduleOnset() {
		if (!engine || animationFrame) return;
		const motor = engine.phase === 'green_pending';
		const color =
			type.startsWith('color_') &&
			engine.phase === 'answer' &&
			engine.current?.trial_index !== scheduledTrial;
		if (!motor && !color) return;
		const active = engine;
		const trial = engine.current?.trial_index ?? -1;
		scheduledTrial = trial;
		await flush();
		if (!mounted || active !== engine || active.phase === 'finished') return;
		animationFrame = requestAnimationFrame((timestamp) => {
			animationFrame = 0;
			if (active !== engine || active.phase === 'finished') return;
			if (motor) active.greenOnset(timestamp);
			else active.colorOnset(timestamp);
			update();
		});
	}

	function start() {
		engine = new ProtocolEngine(type, crypto.randomUUID());
		sessionId = crypto.randomUUID();
		submitted = false;
		finishedPayload = null;
		saveError = '';
		answerText = '';

		scheduledTrial = -1;
		displayedTrial = -1;
		engine.start(performance.now());
		update();
	}

	function answer(value: string | boolean | number[]) {
		if (!engine || submitted) return;
		engine.answer(value, performance.now());
		answerText = '';

		update();
	}

	function clickCell(id: number) {
		if (!engine || submitted || engine.phase !== 'answer') return;
		engine.toggle(id, performance.now());
		update();
	}

	function selectWord(path: number[]) {
		if (!path.length) return;
		engine?.selectPath(path, performance.now());
		update();
	}

	async function finish() {
		if (!engine || submitted) return;
		submitted = true;
		finishedPayload = engine.payload(inputMode);
		saving = true;
		try {
			gameEnd();
			if (sendResults) await sendResults(finishedPayload);
			else {
				await enqueueAttempt(type, { sessionId, results: finishedPayload });
				void flushQueue().catch(() => {});
			}
		} catch {
			saveError = m.pr_save_failed();
		} finally {
			saving = false;
		}
	}

	async function retrySave() {
		if (!engine || saving) return;
		submitted = false;
		saveError = '';
		await finish();
	}

	onMount(() => {
		mounted = true;
		const interval = setInterval(() => {
			if (!engine || submitted) return;
			engine.draftText = answerText;
			engine.tick(performance.now());
			update();
		}, 25);
		return () => {
			mounted = false;
			clearInterval(interval);
			cancelAnimationFrame(animationFrame);
		};
	});
</script>

<svelte:window
	onpointerdown={rememberPointer}
	onkeydown={() => {
		inputMode = 'keyboard';
	}}
/>

<section
	class="mx-auto flex w-full max-w-3xl flex-col items-center gap-5 p-3 sm:p-6"
	aria-label={definition.title}
	use:stimulusFeedback={view?.current?.trial_index ?? 0}
>
	{#if !engine}
		<h1 class="text-center text-xl font-semibold sm:text-2xl">{definition.title}</h1>
		<Button color="green" onclick={start}>{m.action_ready()}</Button>
	{:else if view?.phase === 'finished' && finishedPayload}
		<Result exerciseType={type} results={finishedPayload.results} meta={finishedPayload.meta} />
		{#if saving}<p role="status">{m.pr_saving()}</p>{/if}
		{#if saveError}<p role="alert">{saveError}</p>
			<Button color="blue" onclick={retrySave}>{m.pr_save_retry()}</Button>{/if}
	{:else if view?.current}
		<div class="flex w-full justify-between gap-3 text-sm" aria-live="polite">
			<span
				>{type === 'sum_matrix'
					? m.pr_matrix_trial({ n: String(view.current.trial_index) })
					: m.pr_task_n_of_count({
							index: String(view.current.trial_index),
							count: String(definition.count)
						})}</span
			>
		</div>
		<div class="h-6 w-full shrink-0">
			{#if remaining !== null && engine}<ProgressBar
					progress={Math.max(0, engine.deadline - now)}
					remainingSeconds={remaining}
					min={0}
					max={definition.deadline}
				/>{/if}
		</div>
		{#if type === 'verbal_classification'}
			<h2 class="text-center text-lg">{m.pr_verbal_prompt()}</h2>
			<p class="text-center text-2xl font-semibold">
				{stimulus?.displayed_words?.join(' · ')}
			</p>
			<form
				class="flex w-full max-w-lg flex-col gap-3"
				onsubmit={(event) => {
					event.preventDefault();
					answer(answerText);
				}}
			>
				<label for="classification-answer">{m.pr_verbal_answer_label()}</label>
				<input
					id="classification-answer"
					class="rounded-lg border border-gray-400 bg-white p-3 text-gray-900"
					bind:value={answerText}
					autocomplete="off"
					disabled={view.phase !== 'answer'}
				/>
				<Button
					color="green"
					type="submit"
					disabled={!answerText.trim() || view.phase !== 'answer'}
					>{m.action_answer()}</Button
				>
			</form>
		{:else if type === 'lexical_decision'}
			<p class="py-8 text-center text-4xl font-semibold">{stimulus?.displayed_token}</p>
			<div class="grid w-full grid-cols-2 gap-4">
				<Button
					color="green"
					onclick={() => answer(true)}
					disabled={view.phase !== 'answer'}>{m.pr_lexical_yes()}</Button
				>
				<Button
					color="blue"
					onclick={() => answer(false)}
					disabled={view.phase !== 'answer'}>{m.pr_lexical_no()}</Button
				>
			</div>
		{:else if type.startsWith('color_')}
			{#if type === 'color_distance'}
				<p>{m.pr_color_reference_label()}</p>
				<div
					class="color-reference"
					style:background-color={`rgb(${stimulus?.reference_srgb?.join(' ')})`}
					aria-label={m.pr_color_reference_aria()}
				></div>
			{/if}
			<div class="grid w-full grid-cols-2 gap-4 sm:gap-8">
				{#each ['A', 'B'] as option (option)}
					<button
						class="color-option"
						style:background-color={`rgb(${(option === 'A' ? stimulus?.option_a_srgb : stimulus?.option_b_srgb)?.join(' ')})`}
						aria-label={m.pr_color_option_aria({ option })}
						disabled={view.phase !== 'answer'}
						onclick={() => answer(option)}><span>{option}</span></button
					>
				{/each}
			</div>
		{:else if type === 'motor_button'}
			<div
				class={[
					'indicator',
					view.phase === 'green' || view.phase === 'green_pending' ? 'green' : 'red'
				]}
				aria-label={view.phase === 'green' || view.phase === 'green_pending'
					? m.pr_indicator_green_aria()
					: m.pr_indicator_red_aria()}
			></div>
			<p aria-live="polite">
				{view.phase === 'green' || view.phase === 'green_pending'
					? m.pr_motor_go()
					: m.pr_motor_wait()}
			</p>
			<button
				class="reaction-button"
				onpointerdown={(event) => {
					event.preventDefault();
					rememberPointer(event);
					answer('press');
					flashInteraction(event.currentTarget);
				}}
				onkeydown={(event) => {
					if ((event.key === ' ' || event.key === 'Enter') && !event.repeat) {
						event.preventDefault();
						inputMode = 'keyboard';
						answer('press');
						flashInteraction(event.currentTarget);
					}
				}}>{m.pr_motor_press()}</button
			>
		{:else if type === 'anti_munsterberg'}
			<p class="text-center">
				{m.pr_am_find_word_label()} <strong class="text-xl">{stimulus?.target_word}</strong>
			</p>
			<p class="text-center text-sm">
				{m.pr_am_occurrences({ count: String(stimulus?.expected_paths?.length ?? 0) })} · {(stimulus
					?.allowed_directions?.length ?? 0) > 1
					? m.pr_am_dirs_all()
					: m.pr_am_dirs_lr()}
			</p>
			<p class="text-center" class:invisible={view.phase !== 'feedback'} role="status">
				{m.pr_am_feedback()}
			</p>
			{#key view.current.trial_index}
				<WordSearchBoard
					board={{
						rows: stimulus?.grid_snapshot?.length ?? gridSize,
						columns: gridSize,
						cells: letters ?? []
					}}
					foundCells={view.phase === 'feedback'
						? (stimulus?.expected_paths?.flat() ?? [])
						: foundCells}
					allDirections
					disabled={view.phase === 'feedback'}
					canZoom={view.current.trial_index > 1}
					onselect={selectWord}
				/>
			{/key}
		{:else}
			{#if type === 'sum_matrix'}
				<div class="flex gap-6 text-xl">
					<p use:stimulusFeedback={currentRound?.round_index ?? 0}>
						{m.pr_sm_target_label()} <strong>{currentRound?.target_sum}</strong>
					</p>
				</div>
			{:else}
				<p class="text-center" role="status">
					{view.phase === 'show'
						? m.pr_mm_memorize()
						: view.phase === 'feedback'
							? view.current.is_correct
								? m.pr_mm_correct()
								: m.pr_mm_wrong_pattern()
							: `${m.pr_mm_select_cells({ count: String(stimulus?.target_count) })} ${m.trial_level({ level: String(stimulus?.level) })}`}
				</p>
			{/if}
			<div class="w-full overflow-auto p-1">
				<div
					class={[
						'board',
						{
							success:
								type === 'memory_matrix' &&
								view.phase === 'feedback' &&
								view.current.is_correct,
							failure:
								type === 'memory_matrix' &&
								view.phase === 'feedback' &&
								!view.current.is_correct
						}
					]}
					style:--columns={gridSize}
				>
					{#each cells as value, id (`${view.current.trial_index}:${id}`)}
						{@const selected = view.selected.includes(id)}
						{@const target =
							type === 'memory_matrix' &&
							(view.phase === 'show' || view.phase === 'feedback') &&
							stimulus?.target_cells?.includes(id)}
						{@const locked = stimulus?.locked_cell_ids?.includes(id)}
						<button
							class={['cell', { selected, target, locked }]}
							disabled={view.phase !== 'answer' || locked}
							aria-label={type === 'memory_matrix'
								? m.pr_mm_cell_aria({ n: String(id + 1) })
								: m.pr_cell_aria({
										value: String(value),
										row: String(Math.floor(id / gridSize) + 1),
										col: String((id % gridSize) + 1)
									})}
							aria-pressed={selected}
							data-cell={id}
							onclick={() => clickCell(id)}>{value}</button
						>
					{/each}
				</div>
			</div>
		{/if}
		{#if saveError}<p role="alert">{saveError}</p>
			<Button color="blue" onclick={retrySave}>{m.pr_save_retry()}</Button>{/if}
	{/if}
</section>

<style>
	.board.success {
		outline: 4px solid #86efac;
		border-radius: 12px;
	}
	.board.failure {
		outline: 4px solid #fca5a5;
		border-radius: 12px;
	}
	.board {
		margin-inline: auto;
		display: grid;
		grid-template-columns: repeat(var(--columns), minmax(0, 1fr));
		width: min(100%, 38rem);
		gap: clamp(2px, 0.7vw, 5px);
	}
	.cell {
		aspect-ratio: 1;
		min-width: 0;
		border: 1px solid #94a3b8;
		border-radius: 0.25rem;
		background: #f1f5f9;
		color: #172554;
		font-size: clamp(0.65rem, 2.5vw, 1.3rem);
		font-weight: 600;
		cursor: pointer;
		touch-action: manipulation;
	}
	.cell:focus-visible,
	.color-option:focus-visible,
	.reaction-button:focus-visible {
		outline: 3px solid #1d4ed8;
		outline-offset: 3px;
	}
	.cell.selected {
		background: #60a5fa;
		color: #172554;
	}
	.cell.target {
		background: #34d399;
		color: #064e3b;
	}
	.cell.locked {
		background: #cbd5e1;
		color: #475569;
	}
	.color-option {
		position: relative;
		width: 100%;
		height: clamp(9rem, 30vw, 16rem);
		border: 2px solid #64748b;
		border-radius: 1rem;
		cursor: pointer;
		touch-action: manipulation;
	}
	.color-option span {
		position: absolute;
		bottom: 0.75rem;
		left: 50%;
		transform: translateX(-50%);
		padding: 0.2rem 0.75rem;
		border-radius: 0.5rem;
		background: white;
		color: #111827;
	}
	.color-reference {
		width: 8rem;
		height: 6rem;
		border: 2px solid #64748b;
		border-radius: 0.75rem;
	}
	.indicator {
		width: 9rem;
		height: 9rem;
		border: 4px solid #475569;
		border-radius: 50%;
	}
	.indicator.red {
		background: #dc2626;
	}
	.indicator.green {
		background: #16a34a;
	}
	.reaction-button {
		width: min(100%, 22rem);
		min-height: 6rem;
		border-radius: 1rem;
		background: #364b6c;
		color: white;
		font-size: 1.5rem;
		font-weight: 600;
		cursor: pointer;
		touch-action: none;
	}
</style>
