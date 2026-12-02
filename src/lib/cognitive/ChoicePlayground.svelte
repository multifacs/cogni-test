<script lang="ts">
	import { onMount } from 'svelte';
	import * as m from '$lib/paraglide/messages.js';
	import { ChoiceEngine, isChoiceType } from './choice';
	import type { StreamPayload } from './stream';
	import RotationStage from '$lib/exercises/rotation/components/RotationStage.svelte';
	import ProgressBar from '$lib/components/ui/ProgressBar.svelte';
	import RavenMatrixBoard from '$lib/exercises/raven-matrices/components/RavenMatrixBoard.svelte';
	import RavenAnswerOptions from '$lib/exercises/raven-matrices/components/RavenAnswerOptions.svelte';
	import { taskClassLabel } from '$lib/exercises/raven-matrices/results-adapter';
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
					lastResponse: engine.trials.at(-1),
					deadline: engine.deadline
				}
			: null;
	});
	const origamiSteps = $derived(view?.task?.origami?.steps);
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
	{#if !view}
		<h1 class="text-xl font-semibold">{catalog.tasks.find((t) => t.id === type)?.title}</h1>
		<button
			class="rounded-xl bg-green-700 px-6 py-3 text-white"
			onclick={() => {
				engine = new ChoiceEngine(type);
				engine.start(performance.now());
				update();
			}}>{m.action_ready()}</button
		>
	{:else if view.task?.raven && view.phase !== 'finished'}
		<header
			class="flex w-full flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-300/25 bg-linear-to-br from-blue-50 to-orange-50 p-3"
		>
			<div>
				<p class="text-sm font-semibold">{m.task_n_of_10({ n: String(view.index + 1) })}</p>
				<p>{m.choice_pick_cell()}</p>
			</div>
			<div class="flex flex-wrap gap-1.5 text-sm">
				<span class="rounded-full bg-white/80 px-3 py-1">{m.level_n({ level: String(view.task.level) })}</span>
				<span class="rounded-full bg-white/80 px-3 py-1"
					>{taskClassLabel(view.task.raven.taskClass)}</span
				>
			</div>
		</header>
		<div class="grid w-full gap-1">
			<ProgressBar
				min={0}
				max={30000}
				remainingSeconds={view.phase === 'pause'
					? Math.max(0, 30000 - (view.lastResponse?.rt ?? 30000)) / 1000
					: (view.deadline - now) / 1000}
				progress={view.phase === 'pause'
					? 30000 - (view.lastResponse?.rt ?? 30000)
					: Math.max(0, view.deadline - now)}
			/>
			<p
				class="text-center text-sm"
				class:invisible={view.phase !== 'pause' || !view.lastResponse?.timeout}
				role="status"
			>
				{m.res_timeout()}
			</p>
		</div>
		<div class="grid w-full gap-3 md:grid-cols-2">
			<div
				class="flex items-center justify-center rounded-xl border border-slate-300/25 bg-linear-to-br from-blue-50 to-purple-50 p-2 shadow-md"
			>
				<RavenMatrixBoard task={view.task.raven} />
			</div>
			<div
				class="flex items-center justify-center rounded-xl border border-slate-300/25 bg-linear-to-br from-orange-50 to-slate-50 p-3 shadow-md"
			>
				<RavenAnswerOptions
					task={view.task.raven}
					selectedIndex={view.phase === 'pause' && view.lastResponse?.response != null
						? Number(view.lastResponse.response)
						: null}
					isLocked={view.phase !== 'answer'}
					onselect={answer}
				/>
			</div>
		</div>
	{:else if view.task?.origami && origamiSteps && view.phase !== 'finished'}
		{@const ready = view.phase === 'answer'}
		{@const paused = view.phase === 'pause'}
		{@const remaining = ready
			? Math.max(0, view.deadline - now)
			: paused && !view.lastResponse?.timeout
				? Math.max(0, 30000 - (view.lastResponse?.rt ?? 30000))
				: 0}
		<div class="flex w-full max-w-3xl flex-col items-center gap-3">
			<div class="flex w-full items-center justify-between gap-2 text-sm text-slate-600">
				<span>{m.task_n_of_10({ n: String(view.index + 1) })}</span>
				<span>{m.level_n({ level: String(view.task.level) })}</span>
			</div>
			<div class="h-6 w-full shrink-0">
				{#if ready || paused}<ProgressBar
						min={0}
						max={30000}
						progress={remaining}
						remainingSeconds={remaining / 1000}
					/>{/if}
			</div>
			<div class="grid w-full items-start gap-3 sm:grid-cols-2">
				{#key view.index}
					<OrigamiStage
						steps={origamiSteps}
						allowSkip={false}
						allowReplay={ready}
						onfinished={() => {
							engine?.open(performance.now());
							update();
						}}
						onreplay={() => {
							engine?.replay(performance.now());
							update();
						}}
					/>
				{/key}
				<div class="space-y-2">
					<p
						class="flex min-h-10 items-center justify-center text-center text-sm font-medium text-slate-700"
						role="status"
					>
						{paused && view.lastResponse?.timeout
							? m.res_timeout()
							: ready || paused
								? m.choice_pick_sheet()
								: m.choice_watch_fold()}
					</p>
					<div class:invisible={!ready && !paused} aria-hidden={!ready && !paused}>
						<OrigamiOptions
							options={view.task.origami.options}
							correctIndex={view.task.correctIndex}
							selectedIndex={paused && view.lastResponse?.response != null
								? Number(view.lastResponse.response)
								: null}
							isLocked={!ready}
							showCorrectness={false}
							onselect={answer}
						/>
					</div>
				</div>
			</div>
		</div>
	{:else if view.task?.rotation && view.phase !== 'finished'}
		{@const paused = view.phase === 'pause'}
		<RotationStage
			currentTask={view.task.rotation}
			currentIndex={view.index}
			taskCount={10}
			taskMs={30000}
			timeLeftMs={paused
				? Math.max(0, 30000 - (view.lastResponse?.rt ?? 30000))
				: Math.max(0, view.deadline - now)}
			selectedOption={paused && view.lastResponse?.response != null
				? Number(view.lastResponse.response)
				: null}
			isLocked={view.phase !== 'answer'}
			onselect={answer}
		/>
	{:else}<p>{m.flow_finished()}</p>{/if}
</section>
