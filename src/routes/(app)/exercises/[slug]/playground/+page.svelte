<script lang="ts">
	import { m } from '$lib/paraglide/messages.js';
	import { interactionFeedback } from '$lib/cognitive/interaction-feedback';
	import { trainerTestType } from '$lib/cognitive/versions';
	import { withFromAi } from '$lib/ai/flow';
	import { completeTest } from '$lib/stores/streaming.svelte';
	import { GTO_TEST_ORDER } from '$lib/tests';
	import AttemptExit from '$lib/components/ui/AttemptExit.svelte';
	import {
		readRequiredAttempt,
		storeRequiredAttempt
	} from '$lib/client/pending-required-attempt';
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import Button from '$lib/components/ui/Button.svelte';
	import Spinner from '$lib/components/ui/Spinner.svelte';
	import type { MetaResult, ExerciseResults } from '$lib/exercises/types.js';
	import { getContext, onDestroy, type Component as ComponentType } from 'svelte';
	import { exerciseRegistry, EXERCISE_SLUG_TO_TEST_TYPE } from '$lib/exercises';
	import { exerciseTitle } from '$lib/i18n/task-titles';
	import { localizePageHref } from '$lib/i18n/page-locale';
	import type { DevAction } from '$lib/types/header-action';
	import { generate } from 'short-uuid';
	import { enqueueAttempt, flushQueue } from '$lib/client/offline-queue';

	const { data } = $props();
	const slug = $derived(data.slug);
	const exercise = $derived(exerciseRegistry[slug]);
	let Component: ComponentType | null = $state(null);

	let isGameEnd = $state(false);
	let isSaving = $state(false);
	let saveError = $state(false);
	let canLeave = $state(false);
	let recovered = $state(false);
	let attemptNumber = $state(0);
	let pendingResults: ExerciseResults | MetaResult | null = $state(null);
	// Not rendered — plain variable is enough; retry reuses it to stay idempotent
	// (the exercise endpoint accepts sessionId in the body)
	let pendingSessionId: string | undefined;
	let discarded = false;
	let ready = $state(false);
	let waitingForRecall = $state(false);
	function discardAttempt() {
		discarded = true;
	}
	onDestroy(discardAttempt);

	// GTO session integration: read gtoSessionId from URL params
	const gtoSessionId = $derived(page.url.searchParams.get('gtoSessionId') ?? undefined);

	const daily = $derived(page.url.searchParams.get('daily'));
	const ageTest = $derived(
		(page.route?.id?.includes('[slug=diagnostic]') || page.url.searchParams.get('age') === '1') && !gtoSessionId && !daily
			? GTO_TEST_ORDER.find(({ route }) => route === `/exercises/${slug}`)?.type
			: undefined
	);
	const required = $derived(
		Boolean(gtoSessionId || daily || ageTest || recovered || slug === 'word-morphing')
	);
	const canLeaveDuringWait = $derived(waitingForRecall && !gtoSessionId && !daily);
	const attemptKey = $derived(
		`pending-required:${data.user?.id ?? ''}:exercises:${gtoSessionId ?? daily ?? (ageTest ? 'age' : '')}:${slug}`
	);
	import type { PathnameWithSearchOrHash } from '$app/types';
	import { resolve } from '$app/paths';
	const backUrl = $derived(
		resolve(
			(ageTest
				? withFromAi(`/tests/${ageTest}2/about`, page.url)
				: `/exercises/${slug}/about`) satisfies PathnameWithSearchOrHash
		)
	);

	function resetAttempt() {
		discarded = false;
		ready = false;
		waitingForRecall = false;
		isGameEnd = false;
		isSaving = false;
		saveError = false;
		canLeave = false;
		recovered = false;
		pendingResults = null;
		pendingSessionId = undefined;
	}

	function restartAttempt() {
		storeRequiredAttempt(attemptKey, null);
		resetAttempt();
		attemptNumber += 1;
	}

	function allowExit() {
		storeRequiredAttempt(attemptKey, null);
		canLeave = true;
	}

	$effect(() => {
		const key = attemptKey;
		const loader = exercise?.playground;
		resetAttempt();
		const saved = readRequiredAttempt<ExerciseResults | MetaResult>(key);
		if (saved) {
			pendingResults = saved.results;
			pendingSessionId = saved.sessionId;
			recovered = true;
			isGameEnd = true;
			saveError = true;
		}
		Component = null;
		let active = true;
		void loader?.().then((module) => {
			if (active) Component = module.default;
		});
		return () => {
			active = false;
		};
	});

	// Shared header context (owned by (app) layout): DEV-only banner slot
	const headerContext = getContext<{ value: string; devAction: DevAction }>('headerText');

	// DEV autoplay: ask the server for random results, then push them through
	// the same save path as a real game run. onSendResults owns the navigation;
	// onGameEnd only switches to the local end-screen.
	async function runAutoplay() {
		const testType = EXERCISE_SLUG_TO_TEST_TYPE[slug] ?? slug;
		const response = await fetch(gtoSessionId ? `/gto/session/${gtoSessionId}/play` : `/exercises/${slug}/playground`, {
			method: 'POST',
			headers: {
				'Content-Type': 'application/json'
			},
			body: JSON.stringify(gtoSessionId || ageTest ? { action: 'generate-autoplay', testType } : { action: 'generate-random' })
		});

		if (!response.ok) {
			console.error('Autoplay generation failed:', response.status);
			return;
		}

		const { results } = await response.json();

		await onSendResults(results);
		if (!gtoSessionId) {
			onGameEnd();
		}
	}

	const supportsAutoplay = $derived(
		gtoSessionId
			? GTO_TEST_ORDER.some(({ type }) => type === (EXERCISE_SLUG_TO_TEST_TYPE[slug] ?? slug))
			: !!ageTest || slug === 'raven-matrices'
	);

	$effect(() => {
		// Clear the action when leaving the test or changing its mode.
		if (data.isDevMode && supportsAutoplay) {
			if (headerContext) {
				headerContext.devAction = { label: 'Автопрохождение', onclick: runAutoplay };
			}
		}
		return () => {
			if (headerContext) {
				headerContext.devAction = null;
			}
		};
	});

	function onGameEnd() {
		// Local end-screen only: navigation is onSendResults' job
		isGameEnd = true;
	}

	async function onSendResults(results: ExerciseResults | MetaResult) {
		if (isSaving || canLeave || discarded) return;
		isGameEnd = true;
		// Sync before the first await: exercises games call gameEnd() right
		// before sendResults() in the same tick, so the saving state must be
		// visible in the same render batch (no button flicker).
		isSaving = true;
		saveError = false;
		pendingResults = results;
		pendingSessionId ??= generate();
		if (required) storeRequiredAttempt(attemptKey, { sessionId: pendingSessionId, results });
		try {
			if (gtoSessionId) {
				// GTO mode: save result and link to GTO session, advance checkpoint
				const response = await fetch(`/gto/session/${gtoSessionId}/play`, {
					method: 'POST',
					body: JSON.stringify({
						action: 'save-result',
						testType: EXERCISE_SLUG_TO_TEST_TYPE[slug] ?? slug,
						sessionId: pendingSessionId,
						results
					}),
					headers: {
						'Content-Type': 'application/json'
					}
				});

				if (!response.ok) {
					console.error('Failed to save GTO results', response.status);
					saveError = true;
					return;
				}

				const result = await response.json();
				allowExit();

				if (result.nextTestUrl) {
					// Navigate to next test's about page in GTO sequence
					goto(localizePageHref(result.nextTestUrl, page.url));
				} else {
					// All tests done — go to words page
					goto(localizePageHref(resolve(`/gto/session/${gtoSessionId}/words`), page.url));
				}
			} else if (ageTest) {
				const response = await fetch(`/tests/${ageTest}/playground`, {
					method: 'POST',
					body: JSON.stringify({
						action: 'save-age-result',
						results,
						sessionId: pendingSessionId
					}),
					headers: { 'Content-Type': 'application/json' }
				});
				if (!response.ok) {
					saveError = true;
					return;
				}
				allowExit();
				completeTest(ageTest);
				goto(resolve(withFromAi(`/tests/${ageTest}/results${page.route?.id?.includes('[slug=diagnostic]') ? '?v=2' : ''}`, page.url)));
			} else {
				let response: Response | undefined;
				try {
					response = await fetch(`/exercises/${slug}/playground`, {
						method: 'POST',
						body: JSON.stringify({
							results,
							sessionId: pendingSessionId,
							dailyDay: daily ?? undefined
						}),
						headers: { 'Content-Type': 'application/json' }
					});
				} catch {
					// Standalone tests can still use the offline queue.
				}
				if (!response?.ok) {
					if (required) {
						saveError = true;
						return;
					}
					await enqueueAttempt(slug, { sessionId: pendingSessionId, results });
					void flushQueue().catch(() => {});
				}
				const next = daily ? (await response!.json()).nextTestUrl : null;
				allowExit();
				goto(
					daily ? (next ?? resolve('/exercises')) : resolve(`/exercises/${slug}/results`)
				);
			}
		} catch {
			saveError = true;
		} finally {
			isSaving = false;
		}
	}

	function retrySave() {
		if (pendingResults === null) return;
		void onSendResults(pendingResults);
	}
</script>

<main class="main flex w-full flex-col">
	<AttemptExit
		back={backUrl}
		required={required || isSaving}
		canLeave={canLeave || canLeaveDuringWait || (isGameEnd && !pendingResults && !required)}
		discard={discardAttempt}
	/>
	<div class="flex w-full flex-1 flex-col items-center justify-evenly" use:interactionFeedback>
		{#if Component && !recovered}
			{#if ['campimetry', 'campimetry-v2', 'dot-position', 'pictures'].includes(slug) && !ready}
				<div class="flex flex-col items-center gap-4">
					<h1 class="text-center">{exerciseTitle(slug)}</h1>
					<Button color="green" onclick={() => (ready = true)}>{m.action_ready()}</Button>
				</div>
			{:else}
				{#key attemptNumber}
					<Component
						gameEnd={onGameEnd}
						onWaitingChange={(waiting: boolean) => (waitingForRecall = waiting)}
						allowLeaveDuringWait={!gtoSessionId && !daily}
						sendResults={exercise?.result || required ? onSendResults : undefined}
						data={{ ...data, slug: trainerTestType(slug) ?? slug }}
					/>
				{/key}
			{/if}
		{:else if !recovered}
			<Spinner />
			<p>Загрузка теста…</p>
		{/if}
	</div>
</main>

{#if isSaving}
	<section class="low-content flex flex-col items-center justify-center gap-2" aria-live="polite">
		<Spinner />
		<p>Сохранение результатов…</p>
	</section>
{:else if saveError}
	<section class="low-content flex flex-col items-center gap-4">
		<p role="alert">
			{recovered
				? 'Результат прошлой попытки ждёт сохранения.'
				: 'Не удалось сохранить результаты'}
		</p>
		<div class="flex flex-wrap justify-center gap-3">
			<Button color="blue" onclick={retrySave}>Повторить сохранение</Button>
			{#if required}<Button color="green" onclick={restartAttempt}>Пройти заново</Button>{/if}
		</div>
	</section>
{/if}
