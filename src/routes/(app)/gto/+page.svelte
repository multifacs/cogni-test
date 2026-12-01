<script lang="ts">
	import Button from '$lib/components/ui/Button.svelte';
	import Modal from '$lib/components/ui/Modal.svelte';
	import { GTO_TEST_ORDER, testRegistry } from '$lib/tests';
	import { exerciseRegistry } from '$lib/exercises';
	import { testTitle, exerciseTitle } from '$lib/i18n/task-titles';
	import { goto, invalidateAll } from '$app/navigation';
	import { resolve } from '$app/paths';
	import type { PathnameWithSearchOrHash } from '$app/types';
	import { getContext, onMount } from 'svelte';
	import { enhance } from '$app/forms';
	import { formatUserLocalDate } from '$lib/utils/common';
	import { computeRemainingMs } from '$lib/gto/words-cooldown';
	import { fullFlow } from '../questionary/flows';
	import { flowProgress } from '../questionary/progress';

	let { data, form } = $props();
	let nowMs = $state(Date.now());
	let windowFocused = $state(true);
	let documentVisible = $state(true);
	let printScreenPressed = $state(false);
	let printScreenTimeout: ReturnType<typeof setTimeout> | undefined;
	const surveyCompleted = $derived(flowProgress(fullFlow, data.profileSurvey ?? null).done);

	const headerContext = getContext<{ value: string }>('headerText');
	onMount(() => {
		invalidateAll();
		windowFocused = document.hasFocus();
		documentVisible = !document.hidden;
		if (headerContext) {
			headerContext.value = 'Сессии ГТО-М';
		}
		const timer = setInterval(() => (nowMs = Date.now()), 1000);
		return () => {
			clearInterval(timer);
			clearTimeout(printScreenTimeout);
		};
	});

	function hideWordsOnPrintScreen(event: KeyboardEvent) {
		if (event.key !== 'PrintScreen' || !data.memorization) return;
		printScreenPressed = true;
		clearTimeout(printScreenTimeout);
		printScreenTimeout = setTimeout(() => (printScreenPressed = false), 2000);
	}

	let showDisclaimer = $state(false);
	let disclaimerType = $state<'tests' | 'words'>('tests');
	let selectedSession = $state<{
		gtoSessionId: string;
		currentTestIndex: number;
	}>({
		gtoSessionId: '',
		currentTestIndex: 0
	});

	function showTestDisclaimer(sessionId: string, currentTestIndex: number) {
		selectedSession = { gtoSessionId: sessionId, currentTestIndex };
		disclaimerType = 'tests';
		showDisclaimer = true;
	}

	function showWordsDisclaimer(sessionId: string) {
		selectedSession = { gtoSessionId: sessionId, currentTestIndex: 0 };
		disclaimerType = 'words';
		showDisclaimer = true;
	}

	const targetUrl = $derived(
		(disclaimerType === 'tests'
			? `/gto/session/${selectedSession.gtoSessionId}/play`
			: `/gto/session/${selectedSession.gtoSessionId}/words`) satisfies PathnameWithSearchOrHash
	);

	function confirmAction() {
		showDisclaimer = false;
		goto(resolve(targetUrl));
	}

	// resolve() возвращает ResolvedPathname (plain string) — сужаем до типа
	// goto-пропа Button (PathnameWithSearchOrHash), как это сделано в самом Button.svelte
	const questionaryUrl = (resolve('/questionary') + '?gto=false') as PathnameWithSearchOrHash;

	const statusConfig = {
		active: {
			label: 'Активна',
			bg: 'bg-(--button-green)/50',
			text: 'text-(--button-green-text)',
			dot: 'bg-(--button-green-text)'
		},
		paused: {
			label: 'На паузе',
			bg: 'bg-(--button-red)/45',
			text: 'text-(--button-red-text)',
			dot: 'bg-(--button-red-text)'
		},
		completed: {
			label: 'Завершена',
			bg: 'bg-(--main-bg-color)',
			text: 'text-(--main-accent-color)',
			dot: 'bg-(--main-accent-color)'
		}
	} as const;

	function getStatusStyle(status: string) {
		return statusConfig[status as keyof typeof statusConfig] ?? statusConfig.active;
	}

	function getProgressLabel(index: number): string {
		const entry = GTO_TEST_ORDER[index];
		if (!entry) return '';
		return gtoEntryTitle(entry);
	}

	// i18n: локализованные названия выполняемых заданий. Упражнение по слагу,
	// иначе тест по типу, иначе сырой тип (см. src/lib/i18n/task-titles.ts).
	function gtoEntryTitle(entry: { type: string; route: string }): string {
		const exerciseSlug = entry.route.split('/').pop() ?? '';
		const hasExercise = !!exerciseRegistry[exerciseSlug];
		if (hasExercise) return exerciseTitle(exerciseSlug) || entry.type;
		if (testRegistry[entry.type]) return testTitle(entry.type) || entry.type;
		return entry.type;
	}
</script>

<svelte:window
	onkeydown={hideWordsOnPrintScreen}
	onkeyup={hideWordsOnPrintScreen}
	onblur={() => (windowFocused = false)}
	onfocus={() => (windowFocused = true)}
/>
<svelte:document onvisibilitychange={() => (documentVisible = !document.hidden)} />

<main class="main flex flex-col items-center overflow-auto px-3 py-4 sm:p-6 lg:justify-center-safe">
	<div class="mx-auto flex w-full max-w-6xl flex-col gap-4 lg:shrink-0">
		{#if !data.profileSurvey?.gtoId}
			<div
				class="glass-card mx-auto flex w-full max-w-md flex-col gap-4 border border-(--main-accent-color)/15 p-4 sm:p-6"
			>
				<h2 class="text-center text-lg font-semibold text-(--main-accent-color)">
					Введите ваш ГТО-М ID
				</h2>
				<p class="text-center text-sm text-(--main-text-color)/80">
					ГТО-М ID выдаёт организатор исследования. После ввода вы попадёте в анкету.
				</p>
				<form method="POST" action="?/saveGtoId" use:enhance class="flex flex-col gap-3">
					<input
						name="gtoId"
						type="text"
						placeholder="Ваш ГТО-М ID"
						class="rounded-lg border border-(--main-accent-color)/20 px-3 py-2 text-sm text-(--main-accent-color) placeholder-gray-400 focus:border-(--main-accent-color) focus:ring-1 focus:ring-(--main-accent-color) focus:outline-hidden"
					/>
					{#if form?.error}
						<p class="text-sm text-(--error-color)">{form.error}</p>
					{/if}
					<Button color="green" type="submit" class="w-full">Продолжить</Button>
				</form>
			</div>
		{:else}
			<div class="mx-auto mb-3 w-full max-w-3xl sm:mb-5">
				{#if surveyCompleted}
					<p
						class="flex h-12 w-full items-center justify-center gap-2 rounded-lg bg-(--button-green) px-4 py-3 text-center text-sm font-medium text-(--button-green-text)"
					>
						<span aria-hidden="true">✓</span>
						Анкета заполнена
					</p>
				{:else}
					<Button color="green" class="w-full" goto={questionaryUrl}
						>Заполнить анкету</Button
					>
				{/if}
			</div>
			{#if data.activeSessions.length === 0 && data.completedSessions.length === 0}
				<div class="flex flex-col items-center gap-3 py-10 text-(--main-text-color)/80">
					<svg
						xmlns="http://www.w3.org/2000/svg"
						class="h-14 w-14 opacity-30"
						fill="none"
						viewBox="0 0 24 24"
						stroke="currentColor"
					>
						<path
							stroke-linecap="round"
							stroke-linejoin="round"
							stroke-width="1.5"
							d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"
						/>
					</svg>
					<p class="text-center text-lg">У вас нет сессий ГТО-М</p>
					<p class="text-center text-sm text-(--main-text-color)/80">
						Когда вам назначат сессию, она появится здесь
					</p>
				</div>
			{:else}
				<!-- Completed sessions -->
				{#if data.activeSessions.length === 0 && data.completedSessions.length > 0}
					<div class="grid w-full grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
						{#each data.completedSessions as session (session.gtoSessionId)}
							{@const ss = getStatusStyle(session.status)}
							<div
								class="glass-card flex min-w-0 flex-col gap-3 border border-(--main-accent-color)/15 p-4"
							>
								<div class="flex flex-wrap items-center justify-between gap-2">
									<h2
										class="min-w-0 text-lg font-semibold wrap-anywhere text-(--main-accent-color)"
									>
										{session.name}
									</h2>
									<span
										class="inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs {ss.bg} {ss.text}"
									>
										<span class="h-1.5 w-1.5 rounded-full {ss.dot}"></span>
										{ss.label}
									</span>
								</div>
								<p class="text-xs text-(--main-text-color)">
									{formatUserLocalDate(session.createdAt)}
								</p>
								{#if session.wordScore !== null}
									<div class="flex items-center gap-2 text-sm">
										<span class="text-(--main-text-color)">Слова:</span>
										<span class="font-medium text-(--main-accent-color)"
											>{session.wordScore}/5</span
										>
									</div>
								{/if}
								<Button
									color="blue"
									class="mt-auto w-full"
									goto="/gto/session/{session.gtoSessionId}/results"
								>
									Просмотр результатов
								</Button>
							</div>
						{/each}
					</div>
				{/if}
				<!-- Active sessions -->
				{#if data.activeSessions.length > 0}
					<div class="mx-auto grid w-full max-w-3xl grid-cols-1 gap-4">
						{#each data.activeSessions as session (session.gtoSessionId)}
							{@const ss = getStatusStyle(session.status)}
							{@const progress = session.currentTestIndex}
							{@const total = GTO_TEST_ORDER.length}
							{@const percent = Math.round((progress / total) * 100)}
							<div
								class="glass-card flex min-w-0 flex-col gap-4 border border-(--main-accent-color)/15 p-4 sm:p-6"
							>
								<!-- Session header -->
								<div class="flex flex-wrap items-center justify-between gap-2">
									<h2
										class="min-w-0 text-lg font-semibold wrap-anywhere text-(--main-accent-color)"
									>
										{session.name}
									</h2>
									<span
										class="inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs {ss.bg} {ss.text}"
									>
										<span class="h-1.5 w-1.5 rounded-full {ss.dot}"></span>
										{ss.label}
									</span>
								</div>

								<!-- Progress section — shown when tests are in progress or completed -->
								{#if session.status === 'paused'}
									{#if !session.hasCompletedTests}
										<div
											class="rounded-lg bg-(--button-red)/35 px-3 py-2 text-sm text-(--button-red-text)"
										>
											⏸ Сессия приостановлена
										</div>
									{:else if !session.hasSubmittedWords}
										<div
											class="rounded-lg bg-(--button-green)/40 px-3 py-2 text-sm text-(--button-green-text)"
										>
											✓ Все тесты пройдены
										</div>
									{:else}
										<div
											class="rounded-lg bg-(--main-bg-color) px-3 py-2 text-sm text-(--main-accent-color)"
										>
											Вы завершили электронную часть. Ожидайте результатов.
										</div>
									{/if}
								{:else if !session.hasCompletedTests}
									<!-- Active session, tests in progress -->
									<div class="flex flex-col gap-2.5">
										{#if progress > 0}
											<div
												class="flex flex-wrap items-center justify-between gap-2 text-sm"
											>
												<span class="text-(--main-text-color)/80"
													>Пройдено тестов: <span class="font-medium"
														>{progress} из {total}</span
													></span
												>
												<span
													class="text-xs text-(--main-text-color)/80 tabular-nums"
													>{percent}%</span
												>
											</div>
											<!-- Progress bar -->
											<div
												class="h-2 overflow-hidden rounded-full bg-(--main-bg-color)"
											>
												<div
													class="h-full rounded-full bg-(--main-accent-color) transition-all duration-500"
													style="width: {percent}%"
												></div>
											</div>
											<!-- Test list -->
											<div class="flex flex-col gap-1">
												{#each GTO_TEST_ORDER as entry, i (entry.type)}
													{@const done = i < progress}
													{@const current = i === progress}
													<div
														class="flex items-center gap-2 rounded-md px-2 py-1.5 text-sm {current
															? 'bg-(--button-blue)/35 ring-1 ring-(--main-accent-color)/20'
															: done
																? 'bg-(--button-green)/15'
																: ''}"
													>
														{#if done}
															<svg
																xmlns="http://www.w3.org/2000/svg"
																class="h-4 w-4 shrink-0 text-(--button-green-text)"
																viewBox="0 0 20 20"
																fill="currentColor"
															>
																<path
																	fill-rule="evenodd"
																	d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z"
																	clip-rule="evenodd"
																/>
															</svg>
														{:else if current}
															<span
																class="flex h-4 w-4 shrink-0 items-center justify-center text-xs font-bold text-(--main-accent-color)"
																>▶</span
															>
														{:else}
															<span class="h-4 w-4 shrink-0"></span>
														{/if}
														<span
															class={current
																? 'font-medium'
																: done
																	? 'text-(--main-text-color)/80'
																	: 'text-(--main-text-color)/80'}
														>
															{i + 1}. {gtoEntryTitle(entry)}
														</span>
													</div>
												{/each}
											</div>
										{:else}
											<p class="text-sm text-(--main-text-color)/80">
												Вам предстоит пройти {total} когнитивных тестов подряд.
											</p>
										{/if}
									</div>
								{:else if !session.hasSubmittedWords}
									<div
										class="rounded-lg bg-(--button-green)/40 px-3 py-2 text-sm text-(--button-green-text)"
									>
										✓ Все тесты пройдены
									</div>
								{:else}
									<div
										class="rounded-lg bg-(--main-bg-color) px-3 py-2 text-sm text-(--main-accent-color)"
									>
										Вы завершили электронную часть. Ожидайте результатов.
									</div>
								{/if}

								<!-- Action buttons -->
								<div class="flex gap-2">
									{#if session.status !== 'paused' && !session.hasCompletedTests}
										<Button
											color="blue"
											class="flex-1"
											onclick={() =>
												showTestDisclaimer(
													session.gtoSessionId,
													session.currentTestIndex
												)}
										>
											{session.currentTestIndex > 0
												? 'Продолжить тестирование'
												: 'Начать тестирование'}
										</Button>
									{/if}
								</div>
								<section
									class="flex flex-col gap-5 rounded-xl bg-(--main-bg-color)/65 p-4 text-center text-sm leading-relaxed sm:p-5"
								>
									<h3
										class="text-base font-semibold text-(--main-accent-color) sm:text-lg"
									>
										Последовательность слов
									</h3>
									{#if session.hasSubmittedWords}
										<p>Слова отправлены</p>
									{:else}
										{@const remaining = Math.ceil(
											computeRemainingMs(session.wordSetSelectedAt, nowMs) /
												1000
										)}
										{#if session.wordSetSelectedAt}
											{@const number = data.wordSets.find(
												(set) => set.id === session.wordSetId
											)?.number}
											{#if number !== undefined}<p class="font-medium">
													Набор №{number}
												</p>{/if}
											{#if remaining > 0}
												<div
													class="mx-auto flex flex-col items-center gap-1"
												>
													<p id={`words-timer-${session.gtoSessionId}`}>
														До ввода слов
													</p>
													<div
														role="timer"
														aria-labelledby={`words-timer-${session.gtoSessionId}`}
														class="rounded-xl bg-(--main-accent-color) px-5 py-2 text-2xl leading-none font-bold text-white tabular-nums sm:text-3xl"
													>
														{String(
															Math.floor(remaining / 60)
														).padStart(2, '0')}:{String(
															remaining % 60
														).padStart(2, '0')}
													</div>
												</div>
											{/if}
										{:else if session.isMemorizingWords}
											<p>Запомните слова из выбранного набора.</p>
										{:else if data.wordSets.length}
											<form
												method="POST"
												action="?/selectWordSet"
												use:enhance
												class="flex min-w-0 flex-col gap-2 sm:flex-row sm:items-center"
											>
												<input
													type="hidden"
													name="sessionId"
													value={session.gtoSessionId}
												/>
												<select
													name="wordSetId"
													aria-label="Номер набора слов"
													required
													class="min-h-11 w-full min-w-0 rounded-lg border border-(--main-accent-color)/20 bg-white px-3 text-sm focus-visible:outline-(--main-accent-color) sm:flex-1"
												>
													<option value="" selected={!session.wordSetId}
														>Выберите номер набора</option
													>
													{#each data.wordSets as set (set.id)}
														<option
															value={set.id}
															selected={session.wordSetId === set.id}
															>№{set.number}</option
														>
													{/each}
												</select>
												<Button color="green" type="submit"
													>Подтвердить выбор</Button
												>
											</form>
											{#if form?.sessionId === session.gtoSessionId && form.wordSetError}
												<p class="text-sm text-(--error-color)">
													{form.wordSetError}
												</p>
											{/if}
										{:else}
											<p>Наборы слов пока недоступны</p>
										{/if}
										<Button
											color="blue"
											disabled={!session.wordSetSelectedAt ||
												!session.wordSetId ||
												remaining > 0}
											onclick={() =>
												showWordsDisclaimer(session.gtoSessionId)}
											>Перейти к вводу слов</Button
										>
									{/if}
								</section>
							</div>
						{/each}
					</div>
				{/if}
			{/if}
		{/if}
	</div>
</main>

{#if data.memorization}
	{#key data.memorization.sessionId}
		<Modal showModal={true} dismissible={false}>
			{#snippet header()}
				<h2 class="text-center text-xl text-(--main-accent-color) sm:text-2xl">
					Запомните слова по порядку
				</h2>
			{/snippet}
			<ol
				class="memorization-words list-decimal space-y-1 pl-6 text-lg select-none"
				class:invisible={!windowFocused || !documentVisible || printScreenPressed}
				oncopy={(event) => event.preventDefault()}
				oncut={(event) => event.preventDefault()}
				oncontextmenu={(event) => event.preventDefault()}
				ondragstart={(event) => event.preventDefault()}
			>
				{#each data.memorization.words as word, position (position)}
					<li>{word}</li>
				{/each}
			</ol>
			<form method="POST" action="?/finishMemorizing" use:enhance class="mt-4 space-y-2">
				<input type="hidden" name="sessionId" value={data.memorization.sessionId} />
				{#if form?.memorizationError}
					<p role="alert" class="text-sm text-(--error-color)">
						{form.memorizationError}
					</p>
				{/if}
				<Button color="green" type="submit" class="w-full">Закрыть и начать отсчёт</Button>
			</form>
		</Modal>
	{/key}
{:else if showDisclaimer}
	<Modal bind:showModal={showDisclaimer}>
		{#snippet header()}
			<h2 class="text-center text-xl text-(--main-accent-color) sm:text-2xl">
				{#if disclaimerType === 'tests'}
					{selectedSession.currentTestIndex > 0
						? 'Продолжить тестирование?'
						: 'Начать тестирование?'}
				{:else}
					Заполнить последовательность слов?
				{/if}
			</h2>
		{/snippet}
		<div class="flex flex-col items-center gap-4 text-center">
			<p class="">
				{#if disclaimerType === 'tests'}
					{#if selectedSession.currentTestIndex > 0}
						Вы прошли {selectedSession.currentTestIndex} из {GTO_TEST_ORDER.length}
						тестов.
						<br /><br />
						Следующий тест:
						<span class="font-semibold text-(--main-accent-color)"
							>{selectedSession.currentTestIndex + 1}.
							{getProgressLabel(selectedSession.currentTestIndex)}</span
						>
						<br /><br />
						Продолжить?
					{:else}
						Вам предстоит пройти {GTO_TEST_ORDER.length} когнитивных тестов подряд. Убедитесь,
						что у вас есть достаточно времени и вас ничего не отвлекает.
					{/if}
				{:else}
					Советуем ввести слова после прохождения тестов. Отправить слова можно только
					один раз. Второй попытки не будет. Убедитесь, что вы готовы.
				{/if}
			</p>
			<div class="flex w-full flex-wrap justify-center gap-2 sm:gap-4">
				<Button color="green" onclick={confirmAction}>Продолжить</Button>
				<Button color="red" onclick={() => (showDisclaimer = false)}>Отмена</Button>
			</div>
		</div>
	</Modal>
{/if}

<style>
	@media print {
		.memorization-words {
			display: none;
		}
	}
</style>
