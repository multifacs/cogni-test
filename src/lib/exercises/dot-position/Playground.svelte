<script lang="ts">
	import { stimulusFeedback } from '$lib/cognitive/interaction-feedback';
	import { onDestroy, onMount } from 'svelte';
	import * as m from '$lib/paraglide/messages.js';
	import ProgressBar from '$lib/components/ui/ProgressBar.svelte';
	import type { MetaResult } from '$lib/exercises/types';
	import type { DotPositionResult } from './types';
	import {
		buildMeta,
		createRoundState,
		DOTS_PER_STAGE,
		evaluateRound,
		nextRound,
		normalizeTap,
		STAGES,
		TIME_MEMORIZE_MS,
		TIME_RESPOND_MS,
		TIME_WAIT_MS
	} from './logic/engine';

	let {
		gameEnd,
		sendResults,
		introMs = 0,
		memorizeMs = TIME_MEMORIZE_MS,
		waitMs = TIME_WAIT_MS,
		respondMs = TIME_RESPOND_MS,
		rng = Math.random
	}: {
		gameEnd: () => void;
		sendResults?: (payload: MetaResult) => void;
		/** Инъекция длительности intro-паузы перед первым раундом (тесты ускоряют, прод — константа движка). */
		introMs?: number;
		/** Инъекция длительности фазы запоминания (тесты ускоряют, прод — константа движка). */
		memorizeMs?: number;
		/** Инъекция длительности паузы после скрытия точки (тесты ускоряют, прод — константа движка). */
		waitMs?: number;
		/** Инъекция длительности фазы ответа (тесты ускоряют, прод — константа движка). */
		respondMs?: number;
		/** Инъекция ГПСЧ: тесты передают детерминированный, прод — Math.random. */
		rng?: () => number;
	} = $props();

	/** Всего раундов: по DOTS_PER_STAGE на каждый этап. */
	const TOTAL_ROUNDS = DOTS_PER_STAGE * STAGES.length;

	/** Светофор этапов green-600 / amber-600 / red-500 от лёгкого к сложному; контраст ≥2:1 к --app-bg (светлый сине-лавандовый градиент), приглушённые past/future задаются opacity в CSS. */
	const STAGE_DOT_COLORS: readonly [string, string, string] = ['#16a34a', '#d97706', '#ef4444'];

	// rng снапшотится при создании компонента: ГПСЧ упражнения выбирается один
	// раз и не меняется в процессе игры.
	// svelte-ignore state_referenced_locally
	let game = $state(createRoundState(rng));
	// Реальные значения фаз устанавливает startPhase() в onMount — до первой
	// отрисовки; константы здесь лишь безопасные заглушки типов.
	let phaseDuration = $state(TIME_MEMORIZE_MS);
	let timeLeft = $state(TIME_MEMORIZE_MS);

	// Аккумулятор результатов: раунды идут строго последовательно, поэтому
	// обычного массива достаточно; пересоздаётся вместе с компонентом.
	let results: DotPositionResult[] = [];
	let lastResponse = $state('');
	let tapFeedback = $state<{ x: number; y: number } | null>(null);
	const TAP_FEEDBACK_MS = 600;
	let memorizeField = $state({ x: 5, y: 5 });
	let responseField = $state({ x: 40, y: 40 });
	let respondStart = 0;
	let deadline = 0;
	let phaseTimer: ReturnType<typeof setTimeout> | undefined;
	let progressTimer: ReturnType<typeof setInterval> | undefined;

	const grid = $derived(STAGES[game.stage - 1].grid);
	const isIntro = $derived(game.phase === 'intro');
	const isMemorize = $derived(game.phase === 'memorize');
	// Анти-чит: курсор скрыт, пока точка видна или вот-вот должна появиться
	// снова — нельзя «припарковать» его на месте точки.
	const isWait = $derived(game.phase === 'wait');
	const isRespond = $derived(game.phase === 'respond');
	const phaseLabel = $derived(
		game.phase === 'intro'
			? m.dp_phase_intro()
			: game.phase === 'memorize'
				? m.dp_phase_memorize()
				: isWait
					? m.dp_phase_wait()
					: tapFeedback
						? m.dp_phase_tap_marked()
						: m.dp_phase_respond()
	);

	onMount(() => {
		if (introMs > 0) startPhase();
		else nextPhase();
	});

	onDestroy(() => {
		clearTimers();
	});

	function clearTimers() {
		clearTimeout(phaseTimer);
		clearInterval(progressTimer);
	}

	/** Запускает таймеры текущей фазы: intro → memorize → wait → respond → таймаут раунда. */
	function startPhase() {
		clearTimers();
		if (isMemorize) {
			memorizeField = { x: rng() * 45, y: rng() * 45 };
			responseField = { x: (memorizeField.x + 25) % 45, y: (memorizeField.y + 25) % 45 };
		}
		phaseDuration = isIntro ? introMs : isMemorize ? memorizeMs : isWait ? waitMs : respondMs;
		const startedAt = performance.now();
		deadline = startedAt + phaseDuration;
		timeLeft = phaseDuration;
		if (isIntro) {
			// Позиция первой точки уже в game.position от createRoundState —
			// rng/nextRound здесь не вызываются, intro только держит паузу.
			phaseTimer = setTimeout(nextPhase, introMs);
		} else if (isMemorize) {
			phaseTimer = setTimeout(nextPhase, memorizeMs);
		} else if (isWait) {
			phaseTimer = setTimeout(nextPhase, waitMs);
		} else if (isRespond) {
			respondStart = startedAt;
			phaseTimer = setTimeout(timeoutRound, respondMs);
		}
		progressTimer = setInterval(() => {
			timeLeft = Math.max(0, deadline - performance.now());
		}, 100);
	}

	/** Переход к следующей фазе раунда: intro → memorize → wait → respond. */
	function nextPhase() {
		game.phase = isIntro ? 'memorize' : isMemorize ? 'wait' : 'respond';
		startPhase();
	}

	function timeoutRound() {
		advance({
			...evaluateRound(game, null, respondMs),
			target: { ...game.position },
			tap: null,
			timedOut: true,
			actualTimeMs: null
		});
	}

	function handleTap(event: PointerEvent) {
		// Ввод валиден только в respond-фазе: тапы в memorize и wait — тихий
		// игнор, evaluateRound иначе бросает (fail-fast guard движка).
		if (!isRespond || tapFeedback) return;
		event.preventDefault();
		const clickedAt = performance.now();
		const rect =
			event.currentTarget instanceof HTMLElement
				? event.currentTarget.getBoundingClientRect()
				: null;
		if (!rect) return;
		const tap = normalizeTap(
			{ width: rect.width, height: rect.height },
			event.clientX,
			event.clientY,
			rect.left,
			rect.top
		);
		if (clickedAt >= deadline) {
			timeoutRound();
			return;
		}
		const elapsed = clickedAt - respondStart;
		const result = {
			...evaluateRound(game, tap, elapsed),
			target: { ...game.position },
			tap,
			timedOut: false,
			actualTimeMs: elapsed
		};
		clearTimers();
		timeLeft = Math.max(0, deadline - clickedAt);
		tapFeedback = tap;
		phaseTimer = setTimeout(() => {
			tapFeedback = null;
			advance(result);
		}, TAP_FEEDBACK_MS);
	}

	function advance(result: DotPositionResult) {
		lastResponse = result.timedOut ? m.res_timeout() : '';
		results.push({
			...result,
			memorizeField: { ...memorizeField },
			responseField: { ...responseField }
		});
		game = nextRound(game, result, rng);
		if (game.phase === 'finished') {
			finish();
		} else {
			startPhase();
		}
	}

	function finish() {
		clearTimers();
		sendResults?.({ results, meta: buildMeta() });
		gameEnd();
	}

	/** Состояние кружка по номеру раунда: пройденный / текущий / будущий. */
	function dotState(attempt: number): 'past' | 'current' | 'future' {
		if (attempt < game.attempt) return 'past';
		return attempt === game.attempt ? 'current' : 'future';
	}
</script>

<div class="mx-auto flex w-full max-w-md flex-col items-center gap-3 px-3 sm:px-0">
	{#if game.phase !== 'finished'}
		<!-- Кружки-прогресс: один на раунд, цвет = этап. Корректность НЕ
		     кодируется — кружки не говорят, попал ли игрок в раунде. -->
		<div class="flex items-center justify-center gap-2" aria-hidden="true">
			<!-- eslint-disable-next-line @typescript-eslint/no-unused-vars -->
			{#each { length: TOTAL_ROUNDS } as _, index (index)}
				{@const attempt = index + 1}
				{@const stage = Math.floor(index / DOTS_PER_STAGE) + 1}
				{@const state = dotState(attempt)}
				<span
					class="progress-dot progress-dot-{state}"
					style={`--dot-color: ${STAGE_DOT_COLORS[stage - 1]}`}
					data-attempt={attempt}
					data-stage={stage}
					data-state={state}
				></span>
			{/each}
		</div>

		<!-- Фраза состояния над полем: режим фазы без счётчиков. -->
		<p
			class="phase-phrase h-7 text-center text-xl leading-7 font-semibold text-slate-600"
			aria-live="polite"
			data-phase={game.phase}
		>
			{phaseLabel}
		</p>
		<p
			class="h-6 rounded px-2 text-center text-sm leading-6 text-slate-600"
			use:stimulusFeedback={game.attempt}
		>
			{lastResponse}
		</p>
	{/if}

	<div
		class="relative aspect-square w-full max-w-[54dvh] rounded-2xl bg-slate-100 ring-1 ring-slate-200"
		data-dot-board
	>
		{#if isWait}<p
				class="pointer-events-none absolute inset-0 z-10 grid place-items-center text-6xl font-semibold text-slate-900 tabular-nums"
				aria-live="polite"
			>
				{Math.max(1, Math.ceil(timeLeft / 1000))}
			</p>{/if}

		<button
			type="button"
			style:left={`${(isRespond ? responseField : memorizeField).x}%`}
			style:top={`${(isRespond ? responseField : memorizeField).y}%`}
			style:visibility={isMemorize || isRespond ? 'visible' : 'hidden'}
			tabindex={-1}
			class="dot-panel absolute aspect-square w-[55%] touch-none overflow-hidden rounded-2xl select-none {isRespond
				? 'cursor-pointer bg-green-50'
				: 'cursor-none bg-white'}"
			data-phase={game.phase}
			data-grid={grid}
			aria-label={m.dp_board_aria()}
			onpointerdown={handleTap}
			aria-disabled={tapFeedback !== null || !isRespond}
		>
			{#if grid > 0}
				<!-- Декоративная сетка-ориентир; тапы по ячейкам всплывают к панели -->
				<div
					class="grid-overlay absolute inset-0 grid"
					style="grid-template-columns: repeat({grid}, 1fr); grid-template-rows: repeat({grid}, 1fr);"
					aria-hidden="true"
				>
					{#each Array(grid * grid).entries() as [index] (index)}
						<div class="border border-slate-200"></div>
					{/each}
				</div>
			{/if}

			{#if isMemorize}
				<div
					class="pointer-events-none absolute z-10 rounded-full bg-[#F26D6D]"
					style="left: {game.position.x * 100}%; top: {game.position.y *
						100}%; width: 3.5%; aspect-ratio: 1; transform: translate(-50%, -50%);"
				></div>
			{/if}
			{#if tapFeedback}
				<span
					data-dot-tap
					class="dot-tap pointer-events-none absolute z-10 size-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white bg-sky-600"
					style:left={`${tapFeedback.x * 100}%`}
					style:top={`${tapFeedback.y * 100}%`}
					aria-hidden="true"
				></span>
			{/if}
		</button>
	</div>

	<div class="h-6 w-full max-w-[54dvh] shrink-0" data-dot-timer>
		{#if isRespond}
			<ProgressBar
				min={0}
				max={respondMs}
				progress={timeLeft}
				remainingSeconds={timeLeft / 1000}
			/>
		{/if}
	</div>
</div>

<style>
	.dot-tap {
		animation: dot-tap 600ms ease-out both;
	}

	@keyframes dot-tap {
		from {
			box-shadow: 0 0 0 2px rgb(2 132 199 / 0.65);
		}
		to {
			box-shadow: 0 0 0 10px rgb(2 132 199 / 0);
		}
	}

	@media (prefers-reduced-motion: reduce) {
		.dot-tap {
			animation: none;
		}
	}

	.progress-dot {
		width: 14px;
		height: 14px;
		border-radius: 9999px;
		background-color: var(--dot-color);
		transition:
			box-shadow 0.15s,
			transform 0.15s,
			opacity 0.15s;
	}

	/* Будущий раунд: полупрозрачный контур цвета этапа. */
	.progress-dot-future {
		background-color: transparent;
		box-shadow: inset 0 0 0 2px var(--dot-color);
		opacity: 0.55;
	}

	/* Пройденный раунд: заполнен, но приглушён относительно текущего. */
	.progress-dot-past {
		opacity: 0.35;
	}

	/* Текущий раунд: заполнен цветом этапа + кольцо (паттерн campimetry). */
	.progress-dot-current {
		box-shadow:
			0 0 0 3px #fff,
			0 0 0 5px var(--dot-color);
		transform: scale(1.1);
	}
</style>
