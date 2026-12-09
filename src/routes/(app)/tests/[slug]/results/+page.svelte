<script lang="ts">
	import AttemptScore from '$lib/components/charts/AttemptScore.svelte';
	import { computeSessionScore, type AttemptLike } from '$lib/shared/session-score';
	import AsyncView from '$lib/cognitive/AsyncView.svelte';
	import CatalogResult from '$lib/cognitive/Result.svelte';
	import { catalogInvalidReason } from '$lib/cognitive/tasks';
	import type { StreamTrial } from '$lib/cognitive/stream';
	import { isVersionedResult } from '$lib/cognitive/versions';
	import Button from '$lib/components/ui/Button.svelte';
	import type { TestResultMap } from '$lib/tests/types.js';
	import { testRegistry } from '$lib/tests';
	import { mergeSessions, type ResultsPageSession } from '$lib/results';
	import { formatUserLocalDate } from '$lib/utils/index.js';
	import { getPendingAttempts, flushQueue, type QueueElement } from '$lib/client/offline-queue';
	import { invalidateAll } from '$app/navigation';
	import { onMount } from 'svelte';
	import { isStreamingActive } from '$lib/stores/streaming.svelte';
	import Spinner from '$lib/components/ui/Spinner.svelte';
	import Card from '$lib/components/ui/Card.svelte';
	import { sessionInvalidReason } from '$lib/shared/validation';
	import AttemptInvalidReason from '$lib/components/ui/AttemptInvalidReason.svelte';
	import { page } from '$app/state';
	import { withFromAi } from '$lib/ai/flow';

	const { data } = $props();
	const slug = $derived(data.slug);
	// Loading state (Spinner) смотрит на серверные данные — пока их нет,
	// показываем загрузку, даже если очередь уже принесла pending-попытки
	const results = $derived(data.results as ResultsPageSession[] | null | undefined);
	const serverResults = $derived(results ?? []);
	const test = $derived(testRegistry[slug]);
	const componentPromise = $derived(
		test?.resultsChart?.().catch(() => import('$lib/components/charts/ResultsChart.svelte')) ??
			import('$lib/components/charts/ResultsChart.svelte')
	);

	let pending = $state<QueueElement[]>([]);
	const mergedResults = $derived(mergeSessions(serverResults, pending));

	// Зависит только от test/slug: НЕ должен реагировать на mergedResults,
	// иначе каждое обновление pending-очереди перегружало бы график

	onMount(async () => {
		const queued = await getPendingAttempts(slug, 'test');
		pending = queued.filter((attempt) => !isVersionedResult(attempt.payload.results));
		if (pending.length > 0) {
			// Гонка с layout-flush принята: сервер идемпотентен по sessionId,
			// а done-set внутри flushQueue не теряет параллельно
			// поставленные в очередь элементы.
			flushQueue()
				.then((s) => {
					if (s.flushed > 0) invalidateAll();
				})
				.catch(() => {});
		}
	});

	// null — авто (первая попытка); иначе — явный выбор пользователя для этого slug
	let choice = $state<{ slug: string; id: string | null } | null>(null);

	const openedSessionId = $derived(
		choice && choice.slug === slug ? choice.id : (mergedResults[0]?.sessionId ?? null)
	);

	const toggleSession = (sessionId: string) => {
		choice = { slug, id: openedSessionId === sessionId ? null : sessionId };
	};
</script>

{#key slug}<AsyncView loader={() => componentPromise}
		>{#snippet children(Comp)}
			<main
				class="main mx-auto flex w-full max-w-5xl flex-col items-center justify-center-safe gap-2"
			>
				{#if !results}
					<Spinner></Spinner>
					<p>Загрузка теста {slug}...</p>
				{:else if mergedResults.length != 0}
					{#each mergedResults as result (result.sessionId)}
						{@const skill = testRegistry[slug]?.user_metrics?.[0]}
						{@const catalogMeta = isVersionedResult(result) ? result.meta as Record<string, string> : null}
						{@const catalogTrials = result.attempts as unknown as StreamTrial[]}
						{@const invalidReason = catalogMeta
							? catalogInvalidReason(catalogMeta.task, catalogTrials, catalogMeta)
							: sessionInvalidReason(result.attempts as Parameters<typeof sessionInvalidReason>[0])}
						<Card className="w-full p-1!">
							<button
								class={`flex w-full cursor-pointer items-center justify-between gap-2 rounded-t-2xl px-4 py-3 transition-colors hover:bg-gray-100 ${openedSessionId != result.sessionId ? 'hover:rounded-b-2xl' : ''}`}
								aria-expanded={openedSessionId === result.sessionId}
								onclick={() => toggleSession(result.sessionId)}
							>
								<span class="flex min-w-0 flex-1 items-center justify-between gap-2 max-sm:flex-wrap">
									<span
										class="text-var(--main-text-color) flex min-w-0 flex-wrap items-center gap-2 text-left font-medium"
									>
										{#if result.pending}
											<span
												class="inline-block h-2.5 w-2.5 rounded-full bg-yellow-500"
												title="Ожидает загрузки"
												aria-label="Ожидает загрузки"
											></span>
										{:else if invalidReason}
											<span
												class="inline-block h-2.5 w-2.5 rounded-full bg-red-500"
												title="Недействительные результаты"
												aria-label="Недействительные результаты"
											></span>
										{:else}
											<span
												class="inline-block h-2.5 w-2.5 rounded-full bg-green-500"
												title="Загружено"
												aria-label="Загружено"
											></span>
										{/if}
										<span class="max-sm:text-sm">
											{openedSessionId === result.sessionId
												? 'Попытка от ' + formatUserLocalDate(result.createdAt)
												: formatUserLocalDate(result.createdAt)}
										</span>
										{#if invalidReason}
											<span
												class="inline-flex cursor-help items-center rounded-full bg-red-100 px-2 py-0.5 text-xs font-medium text-red-500"
												title="Результаты не учитываются в метриках: слишком быстрые ответы, низкая точность или высокая вариабельность"
												>Недействительные результаты</span
											>
										{/if}
									</span>
									<AttemptScore
										{skill}
										score={!invalidReason && skill
											? catalogMeta
												? catalogMeta.score
												: computeSessionScore(
													slug,
													result.attempts as AttemptLike[],
													skill
												)
											: null}
									/>
								</span>
								<svg
									class={`h-5 w-5 shrink-0 transform text-gray-500 transition-transform max-sm:self-start ${
										openedSessionId === result.sessionId ? 'rotate-180' : ''
									}`}
									fill="none"
									viewBox="0 0 24 24"
									stroke="currentColor"
								>
									<path
										stroke-linecap="round"
										stroke-linejoin="round"
										stroke-width="2"
										d="M19 9l-7 7-7-7"
									/>
								</svg>
							</button>

							{#if openedSessionId === result.sessionId && catalogMeta}
								<CatalogResult results={catalogTrials} meta={catalogMeta} />
							{:else if openedSessionId === result.sessionId && Comp}
								<div class="box-border flex flex-col items-center border-t p-2">
									<Comp
										testType={slug as keyof TestResultMap}
										results={result.attempts}
										meta={'meta' in result ? result['meta'] : undefined}
									/>
								</div>
							{/if}
							{#if openedSessionId === result.sessionId && invalidReason}
								<AttemptInvalidReason reason={invalidReason} />
							{/if}
						</Card>
					{/each}
				{:else}
					<h1 class="text-center">Попыток нет</h1>
				{/if}
			</main>

			<section class="low-content grid grid-cols-2 gap-4">
				<Button color="red" goto={withFromAi('/tests', page.url)}>
					{isStreamingActive() ? 'К следующему' : 'К тестам'}
				</Button>
				<Button color="blue" goto={withFromAi(page.url.searchParams.get('v') === '2' ? `/tests/${slug}2/about` : `/tests/${slug}`, page.url)}>Заново</Button>
			</section>

			<style>
				.test-container {
					scrollbar-width: none;
				}
			</style>
		{/snippet}</AsyncView
	>{/key}
