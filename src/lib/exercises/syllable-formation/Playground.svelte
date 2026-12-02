<script lang="ts">
	import { onDestroy } from 'svelte';
	import Button from '$lib/components/ui/Button.svelte';
	import IntervalWorker from '$lib/workers/interval_worker.ts?worker';
	import { shuffle } from '$lib/utils';
	import { generateSessionPairs, pairToPhrase } from './logic/generation';
	import { isRecallCorrect, validateAssociation } from './logic/validation';
	import { TIME_LIMIT_MS, type SyllableFormationAttemptRow, type SyllablePair } from './types';
	import MemorizeStep from './components/MemorizeStep.svelte';
	import RecallStep from './components/RecallStep.svelte';
	import * as m from '$lib/paraglide/messages.js';

	let {
		gameEnd,
		sendResults,
		timeLimitMs = TIME_LIMIT_MS
	}: {
		gameEnd: () => void;
		sendResults: (results: SyllableFormationAttemptRow[]) => void;
		/** Инъекция лимита времени для тестов; продакшн всегда использует дефолт. */
		timeLimitMs?: number;
	} = $props();

	type Phase = 'intro' | 'memorize' | 'recall' | 'finished';

	/** Пара + накопленное состояние этапа придумывания. */
	type MemorizeRecord = {
		pair: SyllablePair;
		pairIndex: number; // 1..5
		association: string | null;
		associationMs: number;
		associationTimedOut?: boolean;
		associationFinishedAt?: number;
	};

	let phase = $state<Phase>('intro');
	let memorizeRecords = $state<MemorizeRecord[]>([]);
	let memorizeIndex = $state(0);
	let recallQueue = $state<MemorizeRecord[]>([]);
	let recallIndex = $state(0);
	let rows = $state<SyllableFormationAttemptRow[]>([]);
	let input = $state('');
	let error = $state<string | null>(null);

	let deadline = $state<number | null>(null);
	let currentTime = $state(Date.now());
	let stepStartedAt = $state(0);
	let stepTimeout: ReturnType<typeof setTimeout> | undefined;

	// Фолбэк без Date.now() в шаблоне: в фазах memorize/recall deadline всегда задан,
	// а currentTime обновляется тиками воркера.
	const effectiveDeadline = $derived(deadline ?? currentTime);

	// Веб-воркер для тиков таймера: корректно работает, когда страница не в фокусе.
	const intervalWorker = new IntervalWorker();
	intervalWorker.onmessage = ({ data }) => {
		if (data === 'tick') updateTimer(Date.now());
	};

	function updateTimer(now: number) {
		currentTime = now;
		if (deadline === null || now < deadline) return;
		if (phase === 'memorize') commitMemorize(now, true);
		else if (phase === 'recall') commitRecall(now, true);
	}

	function handleInput(value: string) {
		const now = Date.now();
		if (deadline === null) return;
		if (now >= deadline) updateTimer(now);
		else input = value;
	}
	function startStep() {
		clearTimeout(stepTimeout);
		const now = Date.now();
		stepStartedAt = now;
		deadline = now + timeLimitMs;
		currentTime = now;
		input = '';
		error = null;
		stepTimeout = setTimeout(() => updateTimer(Date.now()), timeLimitMs);
	}

	function startSession() {
		const pairs = generateSessionPairs();
		memorizeRecords = pairs.map((pair, i) => ({
			pair,
			pairIndex: i + 1,
			association: null,
			associationMs: 0
		}));
		memorizeIndex = 0;
		rows = [];
		phase = 'memorize';
		startStep();
		intervalWorker.postMessage('start');
	}

	function submitMemorize() {
		const now = Date.now();
		if (deadline === null || phase !== 'memorize') return;
		if (now >= deadline) return commitMemorize(now, true);
		const validation = validateAssociation(input, memorizeRecords[memorizeIndex].pair);
		if (!validation.valid) {
			error = validation.reason === 'empty' ? m.sf_error_empty() : m.sf_error_too_similar();
			return;
		}
		commitMemorize(now, false);
	}

	function commitMemorize(now: number, timedOut: boolean) {
		memorizeRecords[memorizeIndex] = {
			...memorizeRecords[memorizeIndex],
			association: timedOut ? input : input.trim(),
			associationMs: timedOut ? timeLimitMs : now - stepStartedAt,
			associationTimedOut: timedOut,
			associationFinishedAt: timedOut ? (deadline ?? now) : now
		};
		memorizeIndex++;
		if (memorizeIndex === memorizeRecords.length) {
			recallQueue = [...memorizeRecords];
			shuffle(recallQueue);
			recallIndex = 0;
			phase = 'recall';
		}
		startStep();
	}

	function submitRecall() {
		if (deadline === null || phase !== 'recall') return;
		const now = Date.now();
		commitRecall(now, now >= deadline);
	}

	function commitRecall(now: number, timedOut: boolean) {
		const record = recallQueue[recallIndex];
		const phrase = pairToPhrase(record.pair);
		rows = [
			...rows,
			{
				pairIndex: record.pairIndex,
				phrase,
				association: record.association,
				isCorrect: isRecallCorrect(input, phrase),
				reactionTimeMs: timedOut ? timeLimitMs : now - stepStartedAt,
				timedOut,
				associationMs: record.associationMs,
				associationTimedOut: record.associationTimedOut ?? false,
				recallOrder: recallIndex + 1,
				delayMs: stepStartedAt - (record.associationFinishedAt ?? stepStartedAt),
				recalledPhrase: timedOut ? input : input.trim()
			}
		];
		recallIndex++;
		if (recallIndex === recallQueue.length) finish();
		else startStep();
	}
	function finish() {
		clearTimeout(stepTimeout);
		intervalWorker.postMessage('stop');
		deadline = null;
		// Терминальная фаза: индексы шагов уже за границами массивов,
		// рендер memorize/recall после завершения недопустим.
		phase = 'finished';
		sendResults([...rows].sort((a, b) => a.pairIndex - b.pairIndex));
		gameEnd();
	}

	onDestroy(() => {
		clearTimeout(stepTimeout);
		intervalWorker.postMessage('stop');
		intervalWorker.terminate();
	});
</script>

<div class="mx-auto flex w-full max-w-xl flex-col items-center gap-5 p-3 sm:p-5">
	{#if phase === 'intro'}
		<h1 class="text-center text-xl font-semibold">{m.exercise_title_syllable_formation()}</h1>
		<Button color="green" onclick={startSession}>{m.action_ready()}</Button>
	{:else if phase === 'memorize'}
		{@const record = memorizeRecords[memorizeIndex]}
		<MemorizeStep
			pairIndex={record.pairIndex}
			total={memorizeRecords.length}
			phrase={pairToPhrase(record.pair)}
			deadline={effectiveDeadline}
			now={currentTime}
			limitMs={timeLimitMs}
			{error}
			value={input}
			onInput={handleInput}
			onSubmit={submitMemorize}
		/>
	{:else if phase === 'recall'}
		{@const record = recallQueue[recallIndex]}
		<RecallStep
			index={recallIndex + 1}
			total={recallQueue.length}
			association={record.association ?? ''}
			deadline={effectiveDeadline}
			now={currentTime}
			limitMs={timeLimitMs}
			value={input}
			onInput={handleInput}
			onSubmit={submitRecall}
		/>
	{/if}
</div>
