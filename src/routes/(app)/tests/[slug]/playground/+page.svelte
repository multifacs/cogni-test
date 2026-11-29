<script lang="ts">
	import { interactionFeedback } from '$lib/cognitive/interaction-feedback';
	import AttemptExit from '$lib/components/ui/AttemptExit.svelte';
	import {
		readRequiredAttempt,
		storeRequiredAttempt
	} from '$lib/client/pending-required-attempt';
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import Button from '$lib/components/ui/Button.svelte';
	import Spinner from '$lib/components/ui/Spinner.svelte';
	import type { MetaResult, RegularResults } from '$lib/tests/types.js';
	import { getContext, onDestroy, type Component as ComponentType } from 'svelte';
	import { testRegistry } from '$lib/tests';
	import { completeTest, isStreamingActive } from '$lib/stores/streaming.svelte';
	import { enqueueAttempt } from '$lib/client/offline-queue';
	import type { DevAction } from '$lib/types/header-action';
	import { generate } from 'short-uuid';
	import { withFromAi } from '$lib/ai/flow';

	const { data } = $props();
	const slug = $derived(data.slug);
	const test = $derived(testRegistry[slug]);
	let Component: ComponentType | null = $state(null);

	let isGameEnd = $state(false);
	let isSaving = $state(false);
	let saveError = $state(false);
	let canLeave = $state(false);
	let recovered = $state(false);
	let attemptNumber = $state(0);
	let pendingResults: RegularResults | MetaResult | null = $state(null);
	// Not rendered — plain variable is enough; retry reuses it to stay idempotent
	let pendingSessionId: string | undefined;
	let discarded = false;

	function discardAttempt() {
		discarded = true;
	}
	onDestroy(discardAttempt);

	// GTO session integration: read gtoSessionId from URL params
	const gtoSessionId = $derived(page.url.searchParams.get('gtoSessionId') ?? undefined);

	const isStreaming = $derived(isStreamingActive() && !gtoSessionId);
	const required = $derived(
		Boolean(gtoSessionId || data.undiagnosed || isStreaming || recovered)
	);
	const attemptKey = $derived(`pending-required:${data.user?.id ?? ''}:tests:${slug}`);
	import type { PathnameWithSearchOrHash } from '$app/types';
	import { resolve } from '$app/paths';
	const backUrl = $derived(resolve(`/tests/${slug}/about` satisfies PathnameWithSearchOrHash));
	const backTarget = $derived(withFromAi(backUrl, page.url));

	function resetAttempt() {
		discarded = false;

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
		const loader = test?.playground;
		resetAttempt();
		const saved = readRequiredAttempt<RegularResults | MetaResult>(key);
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
	// the same save path as a real game run. onSendResults owns the navigation:
	// goto fires only after the server confirms the save; on saveError the
	// page stays put (no onGameEnd call — the end-screen is not part of autoplay).
	async function runAutoplay() {
		const response = await fetch(`/tests/${slug}/playground`, {
			method: 'POST',
			headers: {
				'Content-Type': 'application/json'
			},
			body: JSON.stringify({ action: 'generate-random' })
		});

		if (!response.ok) {
			console.error('Autoplay generation failed:', response.status);
			return;
		}

		const { results } = await response.json();

		await onSendResults(results);
	}

	$effect(() => {
		// Register the "Автопрохождение" banner button only for known tests in
		// DEV mode. The cleanup resets it on unmount/slug change so the button
		// never leaks to about/results pages. Offline tolerance: isDevMode
		// undefined → no registration, no errors.
		if (data.isDevMode && test) {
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

	async function onSendResults(results: RegularResults | MetaResult) {
		if (isSaving || canLeave || discarded) return;
		isGameEnd = true;
		// Sync before the first await: games call gameEnd() right before
		// sendResults() in the same tick, so the saving state must be visible
		// in the same render batch (no button flicker).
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
						testType: slug,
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
					goto(result.nextTestUrl);
				} else {
					// All tests done — go to words page
					goto(resolve(`/gto/session/${gtoSessionId}/words`));
				}
			} else {
				let response: Response | undefined;
				try {
					response = await fetch(`/tests/${slug}/playground`, {
						method: 'POST',
						body: JSON.stringify({ results, sessionId: pendingSessionId }),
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
					await enqueueAttempt(slug, { sessionId: pendingSessionId, results }, 'test');
				}
				allowExit();
				completeTest(slug);
				goto(withFromAi(resolve(`/tests/${slug}/results`), page.url));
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
		back={backTarget}
		required={required || isSaving}
		canLeave={canLeave || (isGameEnd && !pendingResults && !required)}
		discard={discardAttempt}
	/>
	<div class="flex w-full flex-1 flex-col items-center justify-evenly" use:interactionFeedback>
		{#if Component && !recovered}
			{#key attemptNumber}
				<Component gameEnd={onGameEnd} sendResults={onSendResults} {data} />
			{/key}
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
