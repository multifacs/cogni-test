<script lang="ts">
	import { onMount } from 'svelte';
	import RotationStage from './RotationStage.svelte';
	import { generateRotationSession } from '../logic/generator';
	import { DIFFICULTY_LEVEL } from '../types';
	import type { RotationAnswerRow, RotationTask } from '../types';

	let {
		gameEnd,
		sendResults,
		taskMs = 30000
	}: {
		gameEnd: () => void;
		sendResults: (results: Record<string, unknown>[]) => void;
		taskMs?: number;
	} = $props();

	let tasks = $state<RotationTask[]>([]);
	let currentIndex = $state(0);
	let answers = $state<RotationAnswerRow[]>([]);
	let isLocked = $state(false);
	let isFinished = $state(false);
	let timeLeftMs = $state(0);
	let questionStartedAt = 0;

	let currentTask = $derived(tasks[currentIndex]);
	let selectedOption = $state<number | null>(null);

	$effect(() => {
		if (!isLocked || isFinished) return;
		const id = window.setTimeout(advance, 500);
		return () => window.clearTimeout(id);
	});

	onMount(() => {
		// Fresh session per mount: the route re-mounts this component on slug change.
		tasks = generateRotationSession();
		currentIndex = 0;
		answers = [];
		isLocked = false;
		isFinished = false;
		timeLeftMs = taskMs;
	});

	// The deadline and display update are both scoped to the active task.
	$effect(() => {
		if (!currentTask || isLocked || isFinished) return;

		const startedAt = performance.now();
		questionStartedAt = startedAt;

		const interval = window.setInterval(() => {
			if (isLocked || isFinished) return;
			timeLeftMs = Math.max(0, taskMs - (performance.now() - startedAt));
		}, 100);
		const deadline = window.setTimeout(() => {
			if (!isLocked && !isFinished) timeoutTask();
		}, taskMs);

		return () => {
			window.clearInterval(interval);
			window.clearTimeout(deadline);
		};
	});

	function recordAnswer(selectedIndex: number | null, responseTimeMs: number) {
		const task = tasks[currentIndex];
		if (!task) return;
		const timedOut = selectedIndex === null;

		answers = [
			...answers,
			{
				taskIndex: task.taskIndex,
				difficultyLevel: DIFFICULTY_LEVEL[task.difficulty],
				gridSize: task.gridSize,
				selectedIndex,
				correctIndex: task.correctIndex,
				isCorrect: selectedIndex !== null && selectedIndex === task.correctIndex,
				responseTimeMs,
				timedOut,
				seed: task.seed
			}
		];
	}

	function timeoutTask() {
		isLocked = true;
		timeLeftMs = 0;
		recordAnswer(null, taskMs);
	}

	function selectOption(index: number) {
		if (!currentTask || isLocked || isFinished) return;

		const elapsed = performance.now() - questionStartedAt;
		if (elapsed >= taskMs) {
			timeoutTask();
			return;
		}
		isLocked = true;
		recordAnswer(index, Math.max(0, Math.round(elapsed)));
		selectedOption = index;
	}

	function advance() {
		if (isFinished) return;
		if (currentIndex >= tasks.length - 1) {
			finish();
			return;
		}

		currentIndex += 1;
		selectedOption = null;
		isLocked = false;
		timeLeftMs = taskMs;
	}

	function finish() {
		isFinished = true;
		sendResults(answers);
		gameEnd();
	}
</script>

{#if currentTask}
	<RotationStage
		{currentTask}
		{currentIndex}
		taskCount={tasks.length}
		{taskMs}
		{timeLeftMs}
		{selectedOption}
		{isLocked}
		onselect={selectOption}
	/>
{/if}
