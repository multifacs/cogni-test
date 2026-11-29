<script lang="ts">
	import { stimulusFeedback } from '$lib/cognitive/interaction-feedback';
	import ProgressBar from '$lib/components/ui/ProgressBar.svelte';
	import Modal from '$lib/components/ui/Modal.svelte';
	import { onMount } from 'svelte';
	import { CampimetryGame } from './logic/campimetry-game';
	import { LabColor } from './logic/lab-color.svelte';
	import { error } from '@sveltejs/kit';
	import { shuffle } from '$lib/utils';

	import Button from '$lib/components/ui/Button.svelte';
	import type { CampimetryResult } from './types';

	let {
		data,
		gameEnd,
		sendResults,
		fullPalette = false,
		revised = false
	}: {
		data: { silhouettes: Record<string, string> };
		gameEnd: () => void;
		sendResults?: (results: CampimetryResult[]) => void;
		fullPalette?: boolean;
		revised?: boolean;
	} = $props();

	let isGameRunning = $state(false);

	let game: CampimetryGame = $state(Object());
	let silhouettes: string[] = $state([]);

	let currentSilhouette = $state('swallow');
	let currentBackgroundColor: LabColor = $state(Object());
	let currentSilhouetteColor: LabColor = $state(Object());
	let currentChannel = $state<'a' | 'b'>('a');
	let currentOp = $state<'+' | '-'>('+');

	let currentStage = $state(1);
	let delta = $state(0);
	let taskColors: string[] = $state([]);
	let currentColorIndex = $state(0);
	let trialDeadline = $state(0);
	let now = $state(0);
	let retryMessage = $state('');
	let rejectedChoices = $state(0);
	let revealedColor: LabColor | null = null;
	let pressesAfterMerge = 0;
	onMount(() => {
		if (!revised) return;
		const timer = setInterval(() => {
			now = performance.now();
			if (isGameRunning && !retryMessage && trialDeadline && now >= trialDeadline)
				retryMessage =
					'Вы не успели ответить. Укажите, при каких настройках вы действительно различаете силуэт или перестаёте его видеть';
		}, 25);
		return () => clearInterval(timer);
	});
	function retry() {
		game.retryTask();
		nextTask();
	}

	onMount(async () => {
		console.log(Object.keys(data.silhouettes));
		resetGame();
	});

	export function resetGame() {
		currentStage = 1;
		delta = 0;
		revealedColor = null;
		game = new CampimetryGame(Object.keys(data.silhouettes), { fullPalette });
		taskColors = game.getTaskColors();
		currentColorIndex = 0;
		isGameRunning = true;
		nextTask();
	}

	function updateState(
		s: string[],
		stage: number,
		silhouette: string,
		color: LabColor,
		channel: 'a' | 'b',
		op: '+' | '-'
	) {
		silhouettes = s; // getSilhouetteChoices(2, currentAnswer)
		currentStage = stage;
		currentSilhouette = silhouette;
		if (stage != 2) {
			currentBackgroundColor = new LabColor(color);
			currentSilhouetteColor = new LabColor(color);
		}
		currentChannel = channel;
		currentOp = op;
	}

	export function stopGame() {
		isGameRunning = false;
		gameEnd();
		sendResults?.(game.getResults());
	}

	function getSilhouetteChoices(num: number, correct: string): string[] {
		if (Object.keys(data.silhouettes).indexOf(correct) == -1) {
			error(500, 'Silhouette not in array');
		}
		let choices = Object.keys(data.silhouettes).filter((x) => x != correct);
		if (revised) shuffle(choices);
		choices = choices.slice(0, num);
		choices.push(correct);
		shuffle(choices);
		return choices;
	}

	function nextTask() {
		rejectedChoices = 0;
		if (!isGameRunning || game.isGameOver()) return stopGame();
		game.startNextTask();
		currentColorIndex = game.getCurrentColorIndex();
		const currentTask = game.getCurrentTask();
		if (!currentTask) return stopGame();
		console.log(currentTask);
		updateState(
			getSilhouetteChoices(2, currentTask.silhouette),
			currentTask.stage,
			currentTask.silhouette,
			currentTask.color,
			currentTask.channel,
			currentTask.op
		);
		if (revised) {
			pressesAfterMerge = 0;
			if (currentStage === 2) {
				currentSilhouetteColor = new LabColor(revealedColor ?? currentBackgroundColor);
				const offset = Math.round(Math.random() * 5 + 4);
				currentSilhouetteColor.shiftChannel(
					currentChannel,
					currentOp === '+' ? -offset : offset
				);
			}
			delta = Math.abs(currentSilhouetteColor.getDelta(currentBackgroundColor));
			now = performance.now();
			trialDeadline = now + 30000;
			retryMessage = '';
		}
	}

	function handleAnswer() {
		if (!isGameRunning || retryMessage) return;
		if (revised && performance.now() >= trialDeadline) {
			retryMessage =
				'Вы не успели ответить. Укажите, при каких настройках вы действительно различаете силуэт или перестаёте его видеть';
			return;
		}
		console.log('ui stage:', currentStage);

		game.handleAnswer(
			revised ? currentSilhouetteColor.getDelta(currentBackgroundColor) : delta,
			revised,
			pressesAfterMerge
		);
		if (currentStage == 1) {
			if (revised) revealedColor = new LabColor(currentSilhouetteColor);
			else addRandomToDelta();
		}
		if (currentStage == 2) {
			delta = 0;
		}
		nextTask();
	}

	function addRandomToDelta() {
		const increment = Math.round(Math.random() * 5 + 4);
		delta += increment;
		console.log('added ', increment);
		if (currentChannel == 'a')
			for (let i = 0; i < increment; i++) {
				if (currentOp == '+') {
					currentSilhouetteColor.incA();
				} else {
					currentSilhouetteColor.decA(revised);
				}
			}
		if (currentChannel == 'b')
			for (let i = 0; i < increment; i++) {
				if (currentOp == '+') {
					currentSilhouetteColor.incB();
				} else {
					currentSilhouetteColor.decB();
				}
			}
	}

	function changeColor() {
		if (revised) {
			if (retryMessage || performance.now() >= trialDeadline) return;
			if (currentStage === 1) {
				currentSilhouetteColor.shiftChannel(currentChannel, currentOp === '+' ? 1 : -1);
			} else if (
				!currentSilhouetteColor.stepTowards(currentBackgroundColor, currentChannel)
			) {
				pressesAfterMerge++;
			}
			delta = Math.abs(currentSilhouetteColor.getDelta(currentBackgroundColor));
			return;
		}
		if (delta > 0) {
			if (currentChannel == 'a')
				if (currentOp == '+') {
					currentSilhouetteColor.incA();
				} else {
					currentSilhouetteColor.decA(revised);
				}
			if (currentChannel == 'b')
				if (currentOp == '+') {
					currentSilhouetteColor.incB();
				} else {
					currentSilhouetteColor.decB();
				}
		}
		if (currentStage == 1) delta++;
		if (currentStage == 2) delta--;
		console.log(delta);
	}
</script>

{#if isGameRunning}
	{#if retryMessage}
		<Modal showModal={true} dismissible={false}>
			{#snippet header()}<h2 class="text-center">Повтор пробы</h2>{/snippet}
			<p class="text-center">{retryMessage}</p>
			<div class="mt-4 flex justify-center">
				<Button color="blue" onclick={retry}>Повторить пробу</Button>
			</div>
		</Modal>
	{/if}
	<div class="mb-2 flex w-full shrink-0 flex-col items-center gap-4">
		{#if revised}
			<ProgressBar
				min={0}
				max={30000}
				progress={retryMessage ? 0 : Math.max(0, trialDeadline - now)}
				remainingSeconds={retryMessage ? 0 : (trialDeadline - now) / 1000}
			/>
		{/if}
		<div
			class="mx-auto flex w-4/5 max-w-96 flex-wrap items-center justify-center gap-1"
			use:stimulusFeedback={currentColorIndex * 2 + currentStage}
		>
			{#each taskColors as color, i (i)}
				<span
					aria-hidden="true"
					class="progress-dot {i == currentColorIndex ? 'progress-dot-current' : ''}"
					style={`--dot-color: var(--camp-${color})`}
				></span>
			{/each}
		</div>
	</div>

	<div class="background" style={`background-color: ${currentBackgroundColor.toString()}`}>
		<div
			class="max-xs:w-16 max-xs:h-16 h-32 w-32 mask-contain"
			style={`
        background-color: ${currentSilhouetteColor.toString()};
        mask-image: url(${data.silhouettes[currentSilhouette]});
        -webkit-mask-image: url(${data.silhouettes[currentSilhouette]});
        `}
		></div>
	</div>
	{#if currentStage == 1}
		<div class="flex justify-center">
			<Button color="green" onclick={changeColor}>Проявить фигуру</Button>
		</div>
	{:else}
		<div class="flex justify-center gap-2">
			<Button color="green" onclick={changeColor}>Скрыть фигуру</Button>
			<Button color="blue" onclick={handleAnswer}>Больше не видно</Button>
		</div>
	{/if}
	<div
		class="row m-6 grid w-4/5 max-w-96 grid-cols-3 justify-items-center gap-6 {currentStage != 1
			? 'invisible'
			: ''}"
	>
		{#each silhouettes as s (s)}
			<button
				aria-label={`${s} button`}
				class="choice-btn max-xs:w-16 max-xs:h-16 aspect-square h-25 w-25 cursor-pointer touch-none rounded-xl bg-white mask-contain ring-2
					ring-transparent transition-[ring-color] duration-150 select-none hover:ring-gray-400 active:ring-gray-600 disabled:ring-transparent"
				disabled={!delta}
				style={`
					background-color: #9ca3af;
                    mask-image: url(${data.silhouettes[s]});
                    -webkit-mask-image: url(${data.silhouettes[s]});
                    `}
				onclick={() => {
					if (s == currentSilhouette) {
						handleAnswer();
					} else if (revised) {
						retryMessage =
							'Силуэт распознан неверно. Добавляйте оттенок и выбирайте силуэт, когда будете уверены в его очертаниях';
					} else {
						rejectedChoices++;
					}
				}}
			></button>
		{/each}
	</div>
	{#if !revised}
		<p
			class="min-h-6 rounded px-2 text-center text-sm"
			role="status"
			use:stimulusFeedback={rejectedChoices}
		>
			{rejectedChoices ? 'Выбор не засчитан' : ''}
		</p>
	{/if}
	<p class="text-center">
		{#if currentStage == 1}
			Изменяйте оттенок, пока силуэт не станет различимым, а затем выберите правильный силуэт.
		{:else}
			Изменяйте оттенок, пока силуэт не перестанет быть виден. Затем нажмите "Больше не
			видно".
		{/if}
	</p>
{:else}
	<div class="flex flex-col items-center gap-4 py-8">
		<svg
			class="h-16 w-16 text-green-600"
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
		<p class="text-gray-500">Результаты отправлены</p>
	</div>
{/if}

<style>
	.progress-dot {
		width: 14px;
		height: 14px;
		border-radius: 9999px;
		background-color: var(--dot-color, #cccccc);
		transition:
			box-shadow 0.15s,
			transform 0.15s;
	}

	.progress-dot-current {
		box-shadow:
			0 0 0 3px #fff,
			0 0 0 5px var(--main-accent-color);
		transform: scale(1.1);
	}

	.background {
		display: flex;
		justify-content: center;
		align-items: center;
		aspect-ratio: 1 / 1;
		margin: 10px auto;
		border-radius: 1.5rem;
		box-shadow: inset 0 0 40px rgba(0, 0, 0, 0.08);
		overflow: hidden;
	}

	/* Вертикальная ориентация */
	@media (orientation: portrait) {
		.background {
			width: 70vw;
			height: 70vw;
			border-radius: 1.5rem;
		}
	}

	/* Горизонтальная ориентация */
	@media (orientation: landscape) {
		.background {
			width: 50vh;
			height: 50vh;
		}
	}
</style>
