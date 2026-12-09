<script lang="ts">
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import { getContext, onDestroy, onMount, untrack } from 'svelte';
	import Button from '$lib/components/ui/Button.svelte';
	import AiQuestionCard from '$lib/ai/questionnaire/AiQuestionCard.svelte';
	import { aiSurveyIntro } from '$lib/ai/questionnaire/i18n';
	import {
		computeAiSurveyProgress,
		isRequiredAnswered,
		nextQuestion,
		q6Branch,
		visibleQuestions
	} from '$lib/ai/questionnaire/branching';
	import type { AiSurveyAnswers } from '$lib/ai/questionnaire/types';
	import type { DevAction } from '$lib/types/header-action';
	import * as msg from '$lib/paraglide/messages.js';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	const headerContext = getContext<{ value: string; devAction: DevAction }>('headerText');

	/** Профиль пользователя из layout — только поля, нужные для префилла. */
	interface PrefillUser {
		birthday: string | Date;
		sex: 'male' | 'female';
	}

	/**
	 * Префилл Q28/Q29 из профиля пользователя (редактируемые дефолты, НЕ readonly):
	 * - Q28 «год рождения» ← год из user.birthday;
	 * - Q29 «пол» ← user.sex ('male' → 'Мужской', 'female' → 'Женский').
	 * Подставляется только если в сохранённых ответах значения ещё нет.
	 */
	function prefillAnswers(base: AiSurveyAnswers, user: PrefillUser | null): AiSurveyAnswers {
		const result: AiSurveyAnswers = { ...base };
		if (!user) return result;
		if (result['q28'] === undefined) {
			const year = new Date(user.birthday).getUTCFullYear();
			if (Number.isFinite(year)) {
				result['q28'] = year;
			}
		}
		if (result['q29'] === undefined) {
			result['q29'] = { choice: user.sex === 'female' ? 'Женский' : 'Мужской' };
		}
		return result;
	}

	// Локальное состояние ответов: инициализируется один раз (навигация внутри
	// страницы идёт с invalidateAll: false — load не перезаписывает правки).
	const answers = $state<AiSurveyAnswers>(untrack(() => prefillAnswers(data.answers, data.user)));

	const branch = $derived(q6Branch(answers));
	const visible = $derived(visibleQuestions(branch));
	const progress = $derived(computeAiSurveyProgress(answers));

	// Текущий вопрос — query ?q=N: индекс в списке видимых вопросов ветки.
	const qParam = $derived(page.url.searchParams.get('q'));
	const currentIndex = $derived(
		qParam === null
			? -1
			: Math.min(Math.max(Number.parseInt(qParam, 10) || 0, 0), visible.length - 1)
	);
	const currentQuestion = $derived(currentIndex >= 0 ? (visible[currentIndex] ?? null) : null);
	const isLast = $derived(currentIndex === visible.length - 1);

	// Все вопросы обязательные: без ответа нельзя ни идти дальше, ни отправить.
	const currentAnswered = $derived(
		currentQuestion !== null && isRequiredAnswered(currentQuestion, answers[currentQuestion.id])
	);

	onMount(() => {
		if (headerContext) headerContext.value = msg.ail_header();
	});

	$effect(() => {
		if (!headerContext || !data.isDevMode) return;
		headerContext.devAction = { label: 'Автопрохождение', onclick: runAutoplay };
		return () => {
			headerContext.devAction = null;
		};
	});

	/* ----------------------------- Навигация ----------------------------- */

	// replaceState: F5-семантика та же (текущий вопрос сохраняется в URL),
	// invalidateAll: false — load не рефетчается, локальные ответы не затираются.
	const NAV_OPTS = {
		replaceState: true,
		invalidateAll: false,
		keepFocus: true,
		noScroll: true
	} as const;

	function start() {
		void goto(resolve('/ai/ai-life?q=0'), NAV_OPTS);
	}

	function next() {
		if (!currentAnswered) return;
		if (!currentQuestion) return;
		const nextId = nextQuestion(currentQuestion.id, branch);
		if (nextId === null) return;
		const index = visible.findIndex((q) => q.id === nextId);
		if (index === -1) return;
		void goto(resolve(`/ai/ai-life?q=${index}`), NAV_OPTS);
	}

	function prev() {
		if (currentIndex < 0) return;
		if (currentIndex === 0) {
			void goto(resolve('/ai/ai-life'), NAV_OPTS);
			return;
		}
		void goto(resolve(`/ai/ai-life?q=${currentIndex - 1}`), NAV_OPTS);
	}

	// Смена ответа Q6 может сменить ветку и «схлопнуть» список видимых вопросов:
	// если индекс вышел за границы — корректный переход на ближайший видимый
	// (forward-clamp).
	$effect(() => {
		if (qParam === null) return;
		const parsed = Number.parseInt(qParam, 10);
		if (Number.isNaN(parsed) || parsed < 0 || parsed >= visible.length) {
			const clamped = Number.isNaN(parsed)
				? 0
				: Math.min(Math.max(parsed, 0), visible.length - 1);
			void goto(resolve(`/ai/ai-life?q=${clamped}`), NAV_OPTS);
		}
	});

	/* ---------------------------- Автосохранение ---------------------------- */

	const AUTOSAVE_DELAY_MS = 600;
	let saveTimer: ReturnType<typeof setTimeout> | null = null;
	let pendingSave = Promise.resolve();
	let autoplayPending = $state(false);
	let autoplayError = $state(false);
	const autoplayController = new AbortController();

	function saveNow(): Promise<void> {
		const fd = new FormData();
		fd.append('answers', JSON.stringify(answers));
		pendingSave = pendingSave.then(async () => {
			try {
				const res = await fetch('/ai/ai-life?/save', { method: 'POST', body: fd });
				if (!res.ok) throw new Error(`Save failed: ${res.status}`);
			} catch (e) {
				console.error('[ai-survey autosave] failed', e);
			}
		});
		return pendingSave;
	}

	function scheduleSave(): void {
		if (saveTimer !== null) clearTimeout(saveTimer);
		saveTimer = setTimeout(() => {
			saveTimer = null;
			void saveNow();
		}, AUTOSAVE_DELAY_MS);
	}

	// Обычная (не $state) переменная: initialized гасит автосейв при монтировании
	// (дефолты и префилл Q28/Q29 не отправляют fetch сами по себе).
	let autosaveInitialized = false;

	$effect(() => {
		void JSON.stringify(answers); // глубокая зависимость от всех ответов
		if (!autosaveInitialized) {
			autosaveInitialized = true;
			return;
		}
		scheduleSave();
	});

	async function runAutoplay() {
		if (autoplayPending) return;
		autoplayPending = true;
		autoplayError = false;
		const hadQueuedSave = saveTimer !== null;
		if (saveTimer !== null) {
			clearTimeout(saveTimer);
			saveTimer = null;
		}
		try {
			await pendingSave;
			const response = await fetch(resolve('/ai/ai-life/autoplay'), {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify(answers),
				signal: autoplayController.signal
			});
			if (!response.ok) throw new Error(`Autoplay failed: ${response.status}`);
			if (!autoplayController.signal.aborted) await goto(resolve('/ai'));
		} catch {
			if (autoplayController.signal.aborted) return;
			autoplayError = true;
			if (hadQueuedSave) scheduleSave();
		} finally {
			autoplayPending = false;
		}
	}

	async function submit() {
		if (!currentAnswered) return;
		// Первый неотвеченный видимый вопрос — на него, подсказка появится сама.
		const firstUnansweredIndex = visible.findIndex(
			(q) => !isRequiredAnswered(q, answers[q.id])
		);
		if (firstUnansweredIndex !== -1) {
			void goto(resolve(`/ai/ai-life?q=${firstUnansweredIndex}`), NAV_OPTS);
			return;
		}
		if (saveTimer !== null) {
			clearTimeout(saveTimer);
			saveTimer = null;
		}
		await saveNow();
		void goto(resolve('/ai'));
	}

	// При уходе со страницы незавершённый debounce не должен терять правки
	onDestroy(() => {
		autoplayController.abort();
		if (saveTimer !== null) {
			clearTimeout(saveTimer);
			saveTimer = null;
			void saveNow();
		}
	});
</script>

<main class="main glass-scene flex w-full flex-col items-center justify-center-safe">
	<div class="glass-bg" aria-hidden="true">
		<div class="glass-blob glass-blob--bottom"></div>
	</div>

	<div class="ai-life-content relative z-1 flex w-full max-w-2xl flex-col gap-6 p-6 max-sm:p-4" inert={autoplayPending}>
		{#if autoplayError}
			<p role="alert">{msg.ail_autoplay_error()}</p>
		{/if}
		{#if currentQuestion === null}
			<div class="glass-card flex flex-col gap-6 p-6">
				<h2 class="card-title">{msg.ail_title()}</h2>
				<p class="intro-text">{aiSurveyIntro()}</p>
				<Button color="green" onclick={start}>{msg.action_start()}</Button>
			</div>
		{:else}
			<div class="glass-card flex flex-col gap-6 p-6">
				<div class="meta-row">
					<span class="counter">{msg.ail_question_of({ current: String(currentIndex + 1), total: String(visible.length) })}</span>
					<span class="counter">{msg.ail_passed_pct({ pct: String(progress.percent) })}</span>
				</div>

				<AiQuestionCard
					question={currentQuestion}
					bind:value={answers[currentQuestion.id]}
				/>

				{#if !currentAnswered}
					<p class="required-hint">{msg.ail_required_hint()}</p>
				{/if}

				<div class="nav-row">
					<Button color="blue" onclick={prev}>{msg.action_prev()}</Button>
					{#if isLast}
						<Button color="green" onclick={submit} disabled={!currentAnswered}
							>{msg.action_send()}</Button
						>
					{:else}
						<Button color="green" onclick={next} disabled={!currentAnswered}
							>{msg.action_next()}</Button
						>
					{/if}
				</div>
			</div>
		{/if}
	</div>
</main>

<style>
	.card-title {
		font-weight: 800;
		font-size: 1.75rem;
		color: var(--main-text-color);
	}

	.intro-text {
		white-space: pre-line;
		font-size: 0.9375rem;
		line-height: 1.6;
		color: var(--main-text-color);
	}

	.meta-row {
		display: flex;
		flex-wrap: wrap;
		justify-content: space-between;
		gap: 0.5rem;
	}

	.counter {
		font-size: 0.8125rem;
		font-weight: 600;
		opacity: 0.6;
		color: var(--main-text-color);
	}

	.required-hint {
		font-size: 0.8125rem;
		font-weight: 600;
		opacity: 1;
		color: var(--main-text-color);
	}

	.nav-row {
		display: flex;
		justify-content: space-between;
		gap: 0.75rem;
	}
</style>
