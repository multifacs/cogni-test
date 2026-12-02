<script lang="ts">
	import { stimulusFeedback } from '$lib/cognitive/interaction-feedback';
	import ProgressBar from '$lib/components/ui/ProgressBar.svelte';
	import type { RotationTask } from '../types';
	import ProjectionView from './ProjectionView.svelte';
	import VoxelRender from './VoxelRender.svelte';
	import * as m from '$lib/paraglide/messages.js';

	let {
		currentTask,
		currentIndex,
		taskCount,
		taskMs,
		timeLeftMs,
		selectedOption,
		isLocked,
		onselect
	}: {
		currentTask: RotationTask;
		currentIndex: number;
		taskCount: number;
		taskMs: number;
		timeLeftMs: number;
		selectedOption: number | null;
		isLocked: boolean;
		onselect: (index: number) => void;
	} = $props();

	function difficultyLabel(difficulty: RotationTask['difficulty']): string {
		if (difficulty === 'easy') return m.rot_difficulty_easy();
		if (difficulty === 'medium') return m.rot_difficulty_medium();
		return m.rot_difficulty_hard();
	}
</script>

<section class="mx-auto flex w-full max-w-xl flex-col items-center gap-2 text-slate-800">
	<header
		class="w-full rounded-xl border border-slate-300/25 bg-linear-to-br from-blue-50 to-orange-50 px-3 py-2"
	>
		<div class="flex flex-wrap items-center justify-between gap-2">
			<p
				data-testid="rotation-counter"
				class="m-0 text-xs font-extrabold tracking-wider text-slate-500 uppercase"
			>
				{m.rot_task_progress({ current: currentIndex + 1, total: taskCount })}
			</p>
			<span
				class="rounded-full bg-white/70 px-3 py-1 text-xs font-medium text-slate-700 ring-1 ring-slate-300/25"
			>
				{m.nr_difficulty({ difficulty: difficultyLabel(currentTask.difficulty) })}
			</span>
		</div>
		<h2 class="text-center text-base leading-snug text-gray-900" aria-live="polite">
			{isLocked && selectedOption === null ? m.res_timeout() : m.rot_pick_by_projections()}
		</h2>
	</header>
	<div class="h-6 w-full">
		<ProgressBar
			min={0}
			max={taskMs}
			progress={timeLeftMs}
			remainingSeconds={timeLeftMs / 1000}
		/>
	</div>

	<!-- Stack the panels on narrow screens, as in Raven. -->
	<div
		use:stimulusFeedback={currentIndex}
		class="grid w-full grid-cols-1 gap-2 rounded-xl sm:grid-cols-2"
	>
		<div
			class="flex items-center justify-center rounded-xl border border-slate-300/25 bg-linear-to-br from-blue-50 to-purple-50 p-2 shadow-sm"
			aria-label={m.rot_reference_projections_aria()}
		>
			<div
				class="flex w-full max-w-52 items-center justify-center gap-3 rounded-2xl border border-slate-300/40 bg-white/45 p-3"
			>
				<figure class="m-0 flex w-full max-w-20 min-w-0 flex-col items-center gap-1">
					<figcaption class="text-xs text-slate-600">{m.rot_front()}</figcaption>
					<div class="grid aspect-square w-full place-items-center">
						<ProjectionView structure={currentTask.structure} view="front" />
					</div>
				</figure>
				<figure class="m-0 flex w-full max-w-20 min-w-0 flex-col items-center gap-1">
					<figcaption class="text-xs text-slate-600">{m.rot_right()}</figcaption>
					<div class="grid aspect-square w-full place-items-center">
						<ProjectionView structure={currentTask.structure} view="right" />
					</div>
				</figure>
			</div>
		</div>

		<div
			class="grid grid-cols-2 gap-1.5 rounded-xl border border-slate-300/25 bg-linear-to-br from-orange-50 to-slate-50 p-2 shadow-sm sm:gap-2"
			aria-label={m.rot_answer_options_aria()}
		>
			{#each currentTask.options as option, i (i)}
				<button
					type="button"
					data-testid={`rotation-option-${i}`}
					aria-label={m.rot_option_aria({ n: i + 1 })}
					disabled={isLocked}
					data-custom-feedback
					class:rotation-selected={selectedOption === i}
					class="relative flex h-20 min-w-0 cursor-pointer items-center justify-center rounded-xl border-2 border-transparent bg-white/85 p-2 shadow-sm transition-colors duration-100 focus-visible:ring-2 focus-visible:ring-blue-400 focus-visible:outline-none enabled:hover:border-slate-400 disabled:cursor-default"
					onclick={() => onselect(i)}
				>
					<span
						class="absolute top-1 left-1 z-1 grid size-5 place-items-center rounded-full bg-slate-700/90 text-xs font-extrabold text-white"
						aria-hidden="true">{i + 1}</span
					>
					<div class="grid size-full max-w-24 place-items-center [&>svg]:size-full">
						<VoxelRender
							cells={option}
							gridSize={currentTask.gridSize}
							rotation={currentTask.rotation}
						/>
					</div>
				</button>
			{/each}
		</div>
	</div>
</section>

<style>
	.rotation-selected {
		box-shadow: 0 0 0 2px #38bdf8;
		background-color: #eff6ff;
		animation: rotation-answer 500ms ease-out;
	}

	@keyframes rotation-answer {
		from {
			box-shadow:
				0 0 0 3px #0284c7,
				0 0 12px 4px #38bdf880;
		}
		to {
			box-shadow: 0 0 0 2px #38bdf8;
		}
	}

	@media (prefers-reduced-motion: reduce) {
		.rotation-selected {
			animation: none;
		}
	}
</style>
