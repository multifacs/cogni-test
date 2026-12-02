<script lang="ts">
	import Button from '$lib/components/ui/Button.svelte';
	import { onDestroy, onMount } from 'svelte';
	import * as m from '$lib/paraglide/messages.js';
	import { getLocale } from '$lib/paraglide/runtime';
	import type { LettersTrialRow, RoundEntry } from './types';
	import { SvelteMap } from 'svelte/reactivity';
	import ProgressBar from '$lib/components/ui/ProgressBar.svelte';

	let {
		gameEnd,
		sendResults
	}: {
		gameEnd: () => void;
		sendResults: (results: LettersTrialRow[]) => void;
	} = $props();

	// Стимул-алфавит (wire: target/submitted пишутся в результаты как есть,
	// сервер значения не валидирует). EN-локаль — 26 латинских букв.
	const LETTERS = (
		getLocale() === 'en' ? 'ABCDEFGHIJKLMNOPQRSTUVWXYZ' : 'АБВГДЕЁЖЗИЙКЛМНОПРСТУФХЦЧШЩЪЫЬЭЮЯ'
	).split('');
	const MAX_GAME_SECONDS = 60;
	const SHOW_SECONDS = 3;
	const START_LENGTH = 2;

	let lettersToShow = $state('');
	let userAnswer = $state<string[]>([]);
	let gridLetters = $state<string[]>([]);
	let numLetters = $state(START_LENGTH);
	let showTime = $state(SHOW_SECONDS);
	let started = $state(false);
	let finished = $state(false);
	let showing = $state(false);
	let elapsed = $state(0);
	let maxSpan = $state(0);
	let timeoutTriggered = $state(false);

	let showInterval: ReturnType<typeof setInterval> | null = null;
	let gameInterval: ReturnType<typeof setInterval> | null = null;

	let inputStartedAt = 0;
	let answerLog: RoundEntry[] = [];

	function shuffle<T>(arr: T[]): T[] {
		for (let i = arr.length - 1; i > 0; i--) {
			const j = Math.floor(Math.random() * (i + 1));
			[arr[i], arr[j]] = [arr[j], arr[i]];
		}
		return arr;
	}

	function stopTimers() {
		if (showInterval) {
			clearInterval(showInterval);
			showInterval = null;
		}
		if (gameInterval) {
			clearInterval(gameInterval);
			gameInterval = null;
		}
	}

	function nextRound() {
		userAnswer = [];
		const pool = shuffle([...LETTERS]);
		const picked = pool.slice(0, numLetters);
		lettersToShow = shuffle([...picked]).join('');
		gridLetters = shuffle([...LETTERS]);
		numLetters++;
		showTime = SHOW_SECONDS;
		showing = true;

		if (showInterval) clearInterval(showInterval);
		const interval = setInterval(() => {
			showTime--;
			if (showTime < 0) {
				clearInterval(interval);
				showInterval = null;
				showing = false;
				inputStartedAt = Date.now();
			}
		}, 1000);
		showInterval = interval;
	}

	function startGame() {
		stopTimers();
		started = true;
		finished = false;
		elapsed = 0;
		maxSpan = 0;
		numLetters = START_LENGTH;
		inputStartedAt = 0;
		answerLog = [];
		timeoutTriggered = false;

		gameInterval = setInterval(() => {
			elapsed++;
			if (elapsed >= MAX_GAME_SECONDS) {
				timeoutTriggered = true;
				endGame();
			}
		}, 1000);

		nextRound();
	}

	function pick(letter: string) {
		if (!userAnswer.includes(letter)) userAnswer = [...userAnswer, letter];
	}

	function checkAnswer() {
		const submitted = userAnswer.join('');
		const isCorrect = submitted === lettersToShow;
		const reactionTimeMs = inputStartedAt > 0 ? Date.now() - inputStartedAt : 0;

		answerLog.push({
			target: lettersToShow,
			submitted,
			isCorrect,
			reactionTimeMs,
			letterCount: lettersToShow.length
		});

		if (isCorrect) {
			maxSpan = Math.max(maxSpan, lettersToShow.length);
			nextRound();
		} else {
			endGame();
		}
	}

	function endGame() {
		stopTimers();
		started = false;
		finished = true;
		numLetters = START_LENGTH;
		const trialRows: LettersTrialRow[] = answerLog.map((r, i) => ({
			roundIndex: i + 1,
			target: r.target,
			submitted: r.submitted,
			isCorrect: r.isCorrect,
			reactionTimeMs: r.reactionTimeMs,
			letterCount: r.letterCount,
			timeoutTriggered,
			elapsed
		}));
		sendResults(trialRows);
		gameEnd();
	}

	function handleKeyDown(e: KeyboardEvent) {
		// EN: физическая QWERTY-клавиатура — code KeyA..KeyZ совпадает с буквой.
		if (getLocale() === 'en') {
			if (e.code.startsWith('Key')) {
				const letter = e.code.slice(3);
				if (LETTERS.includes(letter)) pick(letter);
			}
			return;
		}

		// RU: маппинг физических позиций QWERTY на буквы ЙЦУКЕН.
		const letterMap = new SvelteMap<string, string>();

		letterMap.set('KeyQ', 'Й');
		letterMap.set('KeyW', 'Ц');
		letterMap.set('KeyE', 'У');
		letterMap.set('KeyR', 'К');
		letterMap.set('KeyT', 'Е');
		letterMap.set('KeyY', 'Н');
		letterMap.set('KeyU', 'Г');
		letterMap.set('KeyI', 'Ш');
		letterMap.set('KeyO', 'Щ');
		letterMap.set('KeyP', 'З');
		letterMap.set('BracketLeft', 'Х');
		letterMap.set('BracketRight', 'Ъ');

		letterMap.set('KeyA', 'Ф');
		letterMap.set('KeyS', 'Ы');
		letterMap.set('KeyD', 'В');
		letterMap.set('KeyF', 'А');
		letterMap.set('KeyG', 'П');
		letterMap.set('KeyH', 'Р');
		letterMap.set('KeyJ', 'О');
		letterMap.set('KeyK', 'Л');
		letterMap.set('KeyL', 'Д');
		letterMap.set('Semicolon', 'Ж');
		letterMap.set('Quote', 'Э');

		letterMap.set('KeyZ', 'Я');
		letterMap.set('KeyX', 'Ч');
		letterMap.set('KeyC', 'С');
		letterMap.set('KeyV', 'М');
		letterMap.set('KeyB', 'И');
		letterMap.set('KeyN', 'Т');
		letterMap.set('KeyM', 'Ь');
		letterMap.set('Comma', 'Б');
		letterMap.set('Period', 'Ю');

		letterMap.set('Backquote', 'Ё');

		const pickedLetter = letterMap.get(e.code);
		if (pickedLetter && LETTERS.includes(pickedLetter)) {
			pick(pickedLetter);
		}
	}

	onMount(() => {
		window.addEventListener('keydown', handleKeyDown);
	});

	onDestroy(() => {
		window.removeEventListener('keydown', handleKeyDown);
	});
</script>

{#if started && showing}
	<div class="flex flex-col items-center justify-center gap-4">
		<p class="text-center text-xl">{m.lt_memorize_hint()}</p>

		<div class="grid max-w-4xl grid-cols-[repeat(3,auto)] justify-center gap-4">
			<p class="text-center text-base">
				{m.lt_show_left({ time: String(showTime > 0 ? showTime : 0) })}
			</p>
			<p class="text-center text-base font-semibold text-[#4caf50]">
				{m.lt_letters_count({ count: String(lettersToShow.length) })}
			</p>
		</div>

		<!-- Полоска на запоминание -->
		<ProgressBar
			min={0}
			max={SHOW_SECONDS}
			progress={SHOW_SECONDS - showTime}
			remainingSeconds={showTime}
		/>

		<div
			class="flex max-w-4xl flex-wrap justify-center gap-3 rounded-3xl bg-white/8 p-5 backdrop-blur-sm"
		>
			{#each [...lettersToShow] as letter, i (i)}
				<button
					type="button"
					disabled
					class="min-w-18 rounded-2xl bg-white p-4 text-xl font-bold text-indigo-800"
					>{letter}</button
				>
			{/each}
		</div>
	</div>
{:else if started}
	<div class="flex flex-col items-center justify-center gap-4">
		<div class="grid max-w-4xl grid-cols-[repeat(3,auto)] justify-center gap-4">
			<p class="text-center text-base">
				{m.lt_time_left({ time: String(elapsed) })}
			</p>
			<p class="text-center text-base font-semibold text-[#4caf50]">
				{m.lt_selected({
					x: String(userAnswer.length),
					y: String(lettersToShow.length)
				})}
			</p>
			<p class="text-center text-base">
				{userAnswer.length ? userAnswer.join('') : '—'}
			</p>
		</div>
		<ProgressBar
			min={0}
			max={MAX_GAME_SECONDS}
			progress={elapsed}
			remainingSeconds={MAX_GAME_SECONDS - elapsed}
		/>

		<div class="flex max-w-3xl flex-wrap justify-center gap-3 rounded-3xl bg-white/8 p-5">
			{#each gridLetters as letter, i (i)}
				<button
					type="button"
					class={userAnswer.includes(letter)
						? 'h-16 w-16 cursor-pointer rounded-2xl bg-[#4caf50]! font-bold '
						: 'h-16 w-16 cursor-pointer rounded-2xl bg-white font-bold '}
					onclick={() => pick(letter)}>{letter}</button
				>
			{/each}
		</div>

		<div class="flex flex-row flex-wrap items-center justify-center gap-3">
			<Button color="green" onclick={checkAnswer}>{m.lt_next()}</Button>
			<Button color="red" onclick={() => (userAnswer = [])}>{m.lt_cancel()}</Button>
		</div>
	</div>
{:else if finished}
	<div class="flex flex-col items-center justify-center gap-3">
		<p class="text-lg font-semibold">
			{timeoutTriggered ? m.res_timeout() : m.lt_test_finished()}
		</p>
	</div>
{:else}
	<Button color="green" onclick={startGame}>{m.lt_start()}</Button>
{/if}
