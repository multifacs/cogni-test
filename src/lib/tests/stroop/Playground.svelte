<script lang="ts">
	import StroopBoard from '$lib/cognitive/StroopBoard.svelte';
	import { onDestroy, onMount } from 'svelte';
	import { StroopGame } from './logic/stroop-game';
	import type { Color, Word, Stage } from './types';
	import { translate } from '$lib/utils/common';

	let { gameEnd, sendResults } = $props();

	let currentWord: Word = $state('stage 1');
	let currentColor: Color | 'var(--main-text-color)' = $state('var(--main-text-color)');
	const DURATION = 5;
	let timeLeft = $state(DURATION);
	let stimulusNumber = $state(0);

	let isTestRunning = $state(false);
	let timer: ReturnType<typeof setInterval> | null = null;
	let game: StroopGame = $state(Object());

	onMount(() => {
		resetGame();
	});

	export function resetGame() {
		stimulusNumber = 0;

		game = new StroopGame();
		isTestRunning = true;
		nextTask();
	}

	export function stopGame() {
		isTestRunning = false;
		updateState('stage 1', 'var(--main-text-color)');
		clearTimer();
		gameEnd();
		sendResults(game.getResults());
	}

	function nextTask() {
		if (!isTestRunning || game.isGameOver()) return stopGame();
		game.startNextTask();
		const { word, color, task } = game.getCurrentTask();
		if (task !== 'stage') stimulusNumber++;
		updateState(word, color);
		startTimer();
	}

	function updateState(word: Word, color: Color | 'var(--main-text-color)') {
		currentWord = word;
		currentColor = color;
		timeLeft = DURATION;
	}

	function startTimer() {
		clearTimer();
		timer = setInterval(() => {
			timeLeft -= 1;
			if (timeLeft <= 0) {
				clearTimer();

				game.handleAnswer(null);
				nextTask();
			}
		}, 1000);
	}

	function clearTimer() {
		if (timer) {
			clearInterval(timer);
			timer = null;
		}
	}

	function handleAnswer(color: Color) {
		if (!isTestRunning || currentColor === 'var(--main-text-color)') return;
		clearTimer();
		game.handleAnswer(color);

		nextTask();
	}

	const stageInstructions: Record<Stage, string> = {
		'stage -1': '',
		'stage 1': 'Нажмите квадратик того же цвета, что и слово.',
		'stage 2': 'Нажмите квадратик цвета, который обозначает слово.',
		'stage 3': 'Нажмите квадратик цвета, которым написано слово.'
	};

	function checkWordStage(word: Word): Stage {
		if (word.includes('stage')) return word as Stage;
		return 'stage -1';
	}

	onDestroy(() => {
		clearTimer();
	});
</script>

{#if isTestRunning}
	<StroopBoard
		word={translate(currentWord)}
		color={currentColor}
		instruction={stageInstructions[checkWordStage(currentWord)]}
		stimulusNumber={checkWordStage(currentWord) === 'stage -1' ? stimulusNumber : null}
		duration={DURATION}
		progress={DURATION - timeLeft}
		remainingSeconds={timeLeft}
		onanswer={(choice) => handleAnswer(choice.color)}
	/>
{:else}
	<div class="flex h-[100dvh] w-full items-center justify-center p-6">
		<div class="flex flex-col items-center gap-4">
			<svg
				class="h-16 w-16"
				style="color: var(--button-green);"
				fill="none"
				stroke="currentColor"
				stroke-width="2"
				viewBox="0 0 24 24"
			>
				<path
					stroke-linecap="round"
					stroke-linejoin="round"
					d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"
				/>
			</svg>
			<h1 class="text-center text-2xl font-bold">Тест окончен</h1>
			<p class="text-center text-base" style="opacity: 0.6;">Результаты отправлены</p>
		</div>
	</div>
{/if}
