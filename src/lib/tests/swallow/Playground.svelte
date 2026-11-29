<script lang="ts">
	import SwallowBoard from './SwallowBoard.svelte';
	import { onDestroy, onMount } from 'svelte';

	// import { tick } from 'svelte';
	import { BirdGame } from './logic/bird-game';
	import type { BirdTask, Direction } from './types';

	const GAME_DURATION = 60;
	let { gameEnd, sendResults } = $props();

	let game: BirdGame;
	let currentTask = $state<Pick<BirdTask, 'background' | 'direction'>>({
		background: 'red',
		direction: 'up'
	});
	let lives = $state(3);
	let stimulusNumber = $state(1);
	let timeLeft = $state(60);
	let timer: ReturnType<typeof setInterval> | undefined;

	let isGameOver = $derived(lives <= 0);

	onMount(() => {
		resetGame();
	});

	export function resetGame() {
		game = new BirdGame();
		lives = 3;
		stimulusNumber = 1;
		timeLeft = GAME_DURATION;
		currentTask = game.getCurrentTask();
		game.startNextTask();

		timer = setInterval(() => {
			timeLeft--;
			if (timeLeft <= 0) {
				stopGame();
			}
		}, 1000);
	}

	function handleAnswer(answer: Direction) {
		if (isGameOver) return;
		game.handleAnswer(answer);
		stimulusNumber++;
		lives = game.getLives();

		if (game.isGameOver()) {
			stopGame();
			return;
		}

		currentTask = game.getCurrentTask();
		game.startNextTask();
	}

	export function stopGame() {
		clearInterval(timer);
		game.setLives(0);
		gameEnd();
		sendResults(game.getResults());
	}

	onDestroy(() => {
		clearInterval(timer);
	});
</script>

<SwallowBoard
	background={currentTask.background}
	direction={currentTask.direction}
	{stimulusNumber}
	remainingSeconds={timeLeft}
	duration={GAME_DURATION}
	progress={timeLeft}
	{lives}
	disabled={isGameOver}
	onanswer={handleAnswer}
/>
