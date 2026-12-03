<script lang="ts">
	import Button from '$lib/components/ui/Button.svelte';
	import GtoIdForm from '$lib/components/ui/GtoIdForm.svelte';
	import Modal from '$lib/components/ui/Modal.svelte';
	import { GTO_TEST_ORDER, testRegistry } from '$lib/tests';
	import { exerciseRegistry } from '$lib/exercises';
	import { testTitle, exerciseTitle } from '$lib/i18n/task-titles';
	import * as m from '$lib/paraglide/messages.js';
	import { goto, invalidateAll } from '$app/navigation';
	import { resolve } from '$app/paths';
	import type { PathnameWithSearchOrHash } from '$app/types';
	import { getContext, onMount } from 'svelte';
	import { enhance } from '$app/forms';
	import { formatUserLocalDate } from '$lib/utils/common';
	import type { DevAction } from '$lib/types/header-action';
	import { computeRemainingMs } from '$lib/gto/words-cooldown';
	import { localizePageHref } from '$lib/i18n/page-locale';
	import { page } from '$app/state';
	import { fullFlow } from '../questionary/flows';
	import { flowProgress } from '../questionary/progress';

	let { data, form } = $props();
	let editingId = $state(false);
	let filterCurrentId = $state(true);
	let nowMs = $state(Date.now());
	let windowFocused = $state(true);
	let documentVisible = $state(true);
	let printScreenPressed = $state(false);
	let printScreenTimeout: ReturnType<typeof setTimeout> | undefined;
	const surveyCompleted = $derived(flowProgress(fullFlow, data.profileSurvey ?? null).done);
	const sessions = $derived([
		...data.activeSessions.map((session) => ({ kind: 'active' as const, session })),
		...data.completedSessions.map((session) => ({ kind: 'completed' as const, session }))
	]);
	const visibleSessions = $derived(
		filterCurrentId
			? sessions.filter(({ session }) =>
					(session.gtoId ?? (data.profileSurvey?.gtoIds == null ? data.profileSurvey?.gtoId : null)) === data.profileSurvey?.gtoId
				)
			: sessions
	);

	const headerContext = getContext<{ value: string; devAction: DevAction }>('headerText');
	let timerError = $state(false);
	const hasRunningTimers = $derived(
		data.activeSessions.some((session: { wordSetSelectedAt: string | null; hasSubmittedWords: boolean }) =>
			!session.hasSubmittedWords && !!session.wordSetSelectedAt &&
			computeRemainingMs(session.wordSetSelectedAt, nowMs) > 0
		)
	);

	async function shortenTimers() {
		timerError = false;
		try {
			const response = await fetch('?/shortenTimers', {
				method: 'POST',
				body: new URLSearchParams(),
				headers: { 'x-sveltekit-action': 'true' }
			});
			if (!response.ok) throw new Error('Failed to shorten timers');
			await invalidateAll();
			nowMs = Date.now();
		} catch {
			timerError = true;
		}
	}

	const timerActionLabel = $derived(m.gto_timer_dev_action());
	$effect(() => {
		if (!headerContext || !data.isDevMode || !hasRunningTimers) return;
		headerContext.devAction = { label: timerActionLabel, onclick: shortenTimers };
		return () => { headerContext.devAction = null; };
	});
	onMount(() => {
		invalidateAll();
		windowFocused = document.hasFocus();
		documentVisible = !document.hidden;
		if (headerContext) {
			headerContext.value = m.gto_sessions_header();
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
		goto(localizePageHref(resolve(targetUrl), page.url));
	}

	// resolve() возвращает ResolvedPathname (plain string) — сужаем до типа
	// goto-пропа Button (PathnameWithSearchOrHash), как это сделано в самом Button.svelte
	const questionaryUrl = (resolve('/questionary') + '?gto=false') as PathnameWithSearchOrHash;

	const statusConfig = {
		active: {
			label: m.gto_status_active(),
			bg: 'bg-(--button-green)/50',
			text: 'text-(--button-green-text)',
			dot: 'bg-(--button-green-text)'
		},
		paused: {
			label: m.gto_status_paused(),
			bg: 'bg-(--button-red)/45',
			text: 'text-(--button-red-text)',
			dot: 'bg-(--button-red-text)'
		},
		completed: {
			label: m.gto_status_completed(),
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

<main
	class="main flex flex-col items-center overflow-auto px-3 py-4 sm:p-6 lg:justify-center-safe"
	class:justify-center-safe={!data.profileSurvey?.gtoId}
>
	<div class="mx-auto flex w-full max-w-6xl flex-col gap-4 lg:shrink-0">
		{#if timerError}<p role="alert" class="text-center text-(--error-color)">{m.gto_timer_dev_failed()}</p>{/if}
		{#if !data.profileSurvey?.gtoId}
			<div
				class="glass-card mx-auto flex w-full max-w-md flex-col gap-4 border border-(--main-accent-color)/15 p-4 sm:p-6"
			>
				<h2 class="text-center text-lg font-semibold text-(--main-accent-color)">
					{m.gto_id_required()}
				</h2>
				<p class="text-center text-sm text-(--main-text-color)/80">
					{m.gto_id_hint()}
				</p>
				<GtoIdForm hideLabel currentEmail={data.profileSurvey?.email} error={form?.error} />
			</div>
		{:else}
			<div class="mx-auto mb-3 flex w-full max-w-3xl flex-col gap-3 sm:mb-5">
				<div class="flex flex-wrap gap-3">
					<Button color="blue" class="flex-1" onclick={() => (editingId = !editingId)}>
						{m.gto_id_change()}
					</Button>
					<Button color="green" class="flex-1" goto={questionaryUrl}>
						{surveyCompleted ? m.gto_survey_done() : m.gto_fill_survey()}
					</Button>
				</div>
				{#if editingId}
					<div class="glass-card flex flex-col gap-3 p-4">
						<p class="text-sm">{m.gto_id_session_hint()}</p>
						<GtoIdForm
							currentId={data.profileSurvey.gtoId}
							currentEmail={data.profileSurvey.email}
							savedIds={data.profileSurvey.gtoIds}
							error={form?.error}
							onSaved={() => (editingId = false)}
						/>
					</div>
				{/if}
			</div>
			<div class="mx-auto flex w-full max-w-3xl flex-col gap-4">
			<label class="flex cursor-pointer items-center gap-2 text-sm">
				<input type="checkbox" bind:checked={filterCurrentId} class="h-4 w-4 accent-(--main-accent-color)" />
				{m.gto_filter_current_id()}
			</label>
			{#if sessions.length === 0}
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
					<p class="text-center text-lg">{m.gto_no_sessions()}</p>
					<p class="text-center text-sm text-(--main-text-color)/80">
						{m.gto_no_sessions_hint()}
					</p>
				</div>
			{:else if visibleSessions.length === 0}
				<p class="text-center text-sm text-(--main-text-color)/80">{m.gto_filter_no_sessions()}</p>
			{:else}
					{#each visibleSessions as item (item.session.gtoSessionId)}
						{#if item.kind === 'completed'}
							{@const session = item.session}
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
									{#if session.gtoId}
										<p class="text-sm break-all">{m.gto_id_label()} {session.gtoId}</p>
									{/if}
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
										<span class="text-(--main-text-color)">{m.gto_words_label()}</span>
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
									{m.gto_view_results()}
								</Button>
							</div>
						{:else}
							{@const session = item.session}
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
									{#if session.gtoId}
										<p class="text-sm break-all">{m.gto_id_label()} {session.gtoId}</p>
									{/if}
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
											{m.gto_paused_banner()}
										</div>
									{:else if !session.hasSubmittedWords}
										<div
											class="rounded-lg bg-(--button-green)/40 px-3 py-2 text-sm text-(--button-green-text)"
										>
											{m.gto_all_tests_done()}
										</div>
									{:else}
										<div
											class="rounded-lg bg-(--main-bg-color) px-3 py-2 text-sm text-(--main-accent-color)"
										>
											{m.gto_awaiting_results()}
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
													>{m.gto_tests_done_label()} <span class="font-medium"
															>{m.x_of_y({ x: String(progress), y: String(total) })}</span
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
												{m.gto_upcoming_tests({ total: String(total) })}
											</p>
										{/if}
									</div>
								{:else if !session.hasSubmittedWords}
									<div
										class="rounded-lg bg-(--button-green)/40 px-3 py-2 text-sm text-(--button-green-text)"
									>
										{m.gto_all_tests_done()}
									</div>
								{:else}
									<div
										class="rounded-lg bg-(--main-bg-color) px-3 py-2 text-sm text-(--main-accent-color)"
									>
										{m.gto_awaiting_results()}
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
												? m.action_continue_testing()
												: m.action_start_testing()}
										</Button>
									{/if}
								</div>
								<section
									class="flex flex-col gap-5 rounded-xl bg-(--main-bg-color)/65 p-4 text-center text-sm leading-relaxed sm:p-5"
								>
									<h3
										class="text-base font-semibold text-(--main-accent-color) sm:text-lg"
									>
										{m.gto_words_sequence()}
									</h3>
									{#if session.hasSubmittedWords}
										<p>{m.gto_words_submitted()}</p>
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
													{m.gto_wordset_n({ number: String(number) })}
												</p>{/if}
											{#if remaining > 0}
												<div
													class="mx-auto flex flex-col items-center gap-1"
												>
													<p id={`words-timer-${session.gtoSessionId}`}>
														{m.gto_until_words_input()}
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
											<p>{m.gto_memo_hint()}</p>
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
													aria-label={m.gto_wordset_number_aria()}
													required
													class="min-h-11 w-full min-w-0 rounded-lg border border-(--main-accent-color)/20 bg-white px-3 text-sm focus-visible:outline-(--main-accent-color) sm:flex-1"
												>
													<option value="" selected={!session.wordSetId}
														>{m.gto_pick_wordset()}</option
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
													>{m.gto_confirm_choice()}</Button
												>
											</form>
											{#if form?.sessionId === session.gtoSessionId && form.wordSetError}
												<p class="text-sm text-(--error-color)">
													{form.wordSetError}
												</p>
											{/if}
										{:else}
											<p>{m.gto_wordsets_unavailable()}</p>
										{/if}
										<Button
											color="blue"
											disabled={!session.wordSetSelectedAt ||
												!session.wordSetId ||
												remaining > 0}
											onclick={() =>
												showWordsDisclaimer(session.gtoSessionId)}
											>{m.gto_go_to_words()}</Button
										>
									{/if}
								</section>
							</div>
						{/if}
					{/each}
			{/if}
			</div>
		{/if}
	</div>
</main>

{#if data.memorization}
	{#key data.memorization.sessionId}
		<Modal showModal={true} dismissible={false}>
			{#snippet header()}
				<h2 class="text-center text-xl text-(--main-accent-color) sm:text-2xl">
					{m.gto_memo_title()}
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
				<Button color="green" type="submit" class="w-full">{m.gto_close_start_countdown()}</Button>
			</form>
		</Modal>
	{/key}
{:else if showDisclaimer}
	<Modal bind:showModal={showDisclaimer}>
		{#snippet header()}
			<h2 class="text-center text-xl text-(--main-accent-color) sm:text-2xl">
				{#if disclaimerType === 'tests'}
					{selectedSession.currentTestIndex > 0
						? m.gto_continue_testing_q()
						: m.gto_start_testing_q()}
				{:else}
					{m.gto_words_q()}
				{/if}
			</h2>
		{/snippet}
		<div class="flex flex-col items-center gap-4 text-center">
			<p class="">
				{#if disclaimerType === 'tests'}
					{#if selectedSession.currentTestIndex > 0}
						{m.gto_you_passed({ x: String(selectedSession.currentTestIndex), y: String(GTO_TEST_ORDER.length) })}
						<br /><br />
						{m.gto_next_test()}
						<span class="font-semibold text-(--main-accent-color)"
							>{selectedSession.currentTestIndex + 1}.
							{getProgressLabel(selectedSession.currentTestIndex)}</span
						>
						<br /><br />
						{m.gto_continue_q()}
					{:else}
						{m.gto_tests_disclaimer({ total: String(GTO_TEST_ORDER.length) })}
					{/if}
				{:else}
					{m.gto_words_disclaimer()}
				{/if}
			</p>
			<div class="flex w-full flex-wrap justify-center gap-2 sm:gap-4">
				<Button color="green" onclick={confirmAction}>{m.action_continue()}</Button>
				<Button color="red" onclick={() => (showDisclaimer = false)}>{m.action_cancel()}</Button>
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
