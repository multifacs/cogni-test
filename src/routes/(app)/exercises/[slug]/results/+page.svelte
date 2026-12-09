<script lang="ts">
	import HelpTooltip from '$lib/components/ui/HelpTooltip.svelte';
	import * as msg from '$lib/paraglide/messages.js';
	import AttemptScore from '$lib/components/charts/AttemptScore.svelte';
	import { computeSessionScore, type AttemptLike } from '$lib/shared/session-score';
	import { evaluateNBackRows } from '$lib/exercises/nback-stream/quality';
	import type { NBackTrialRow } from '$lib/exercises/nback-stream/types';
	import { evaluateSimonRows } from '$lib/exercises/simon/quality';
	import { evaluateRotationRows } from '$lib/exercises/rotation/quality';
	import type { RotationAttemptRow } from '$lib/exercises/rotation/results-adapter';
	import type { SimonResult } from '$lib/exercises/simon/types';
	import CatalogResult from '$lib/cognitive/Result.svelte';
	import type { StreamTrial } from '$lib/cognitive/stream';
	import { onMount } from 'svelte';
	import { invalidateAll } from '$app/navigation';
	import Button from '$lib/components/ui/Button.svelte';
	import type { ExerciseResultMap } from '$lib/exercises/types.js';
	import { exerciseRegistry, EXERCISE_SLUG_TO_TEST_TYPE } from '$lib/exercises';
	import { mergeSessions, type ResultsPageSession } from '$lib/results';
	import { formatUserLocalDate } from '$lib/utils/common.js';
	import { getPendingAttempts, flushQueue, type QueueElement } from '$lib/client/offline-queue';
	import { type Component } from 'svelte';
	import { sessionInvalidReason } from '$lib/shared/validation';
	import AttemptInvalidReason from '$lib/components/ui/AttemptInvalidReason.svelte';
	import { catalogInvalidReason } from '$lib/cognitive/tasks';
	import { evaluateProtocol } from '$lib/exercises/protocol/scoring';
	import type { ProtocolTrial } from '$lib/exercises/protocol/types';
	import { isProtocolType } from '$lib/exercises/protocol/config';

	const { data } = $props();
	const slug = $derived(data.slug);
	const dailyResultIds = $derived(new Set(data.dailyResultIds ?? []));
	const serverResults = $derived(data.results as ResultsPageSession[]);

	const exercise = $derived(exerciseRegistry[slug]);
	const componentPromise = $derived(exercise?.result?.());
	const summaryPromise = $derived(exercise?.summary?.());

	let pending = $state<QueueElement[]>([]);
	const mergedResults = $derived(mergeSessions(serverResults, pending));

	onMount(() => {
		async function mergePending() {
			pending = await getPendingAttempts(slug, 'exercise');
			if (pending.length === 0) return;
			// Race with the layout-level flush is accepted: the server is
			// idempotent by sessionId, and flushQueue's re-read + done-set
			// prevents losing concurrently enqueued elements.
			flushQueue()
				.then((s) => {
					if (s.flushed > 0) invalidateAll();
				})
				.catch(() => {});
		}
		mergePending();
	});

	// null — авто (первая попытка); иначе — явный выбор пользователя для этого slug
	let choice = $state<{ slug: string; id: string | null } | null>(null);

	const openedSessionId = $derived(
		choice && choice.slug === slug ? choice.id : (mergedResults[0]?.sessionId ?? null)
	);

	const toggleSession = (sessionId: string) => {
		choice = { slug, id: openedSessionId === sessionId ? null : sessionId };
	};

	function parseMeta(meta: unknown): Record<string, string> | null {
		if (meta && typeof meta === 'object' && !Array.isArray(meta)) {
			return meta as Record<string, string>;
		}
		return null;
	}

	function invalidReason(
		attempts: ResultsPageSession['attempts'],
		meta: Record<string, string> | null
	) {
		if (meta?.end_reason === 'technical_error')
			return msg.exr_attempt_technical();
		if (meta?.end_reason === 'aborted') return msg.exr_attempt_aborted();
		if (isProtocolType(slug))
			return evaluateProtocol(
				slug,
				attempts as unknown as ProtocolTrial[],
				meta?.completed === 'true'
			).invalidReason;
		if (meta?.catalog_version === '1')
			return catalogInvalidReason(meta.task, attempts as unknown as StreamTrial[], meta);
		return null;
	}

	function difficultyLabel(key: string): string {
		if (key === 'easy') return msg.exr_difficulty_easy();
		if (key === 'medium') return msg.exr_difficulty_medium();
		if (key === 'hard') return msg.exr_difficulty_hard();
		return key;
	}
</script>

<main class="main mx-auto flex w-full max-w-5xl flex-col items-center justify-center-safe gap-2">
	{#await summaryPromise then summaryModule}
		{#if summaryModule}
			{@const SummaryComp = summaryModule.default as Component}
			<div class="w-full">
				<!-- Intentionally server-only data (trust model: server = source of truth) -->
				<SummaryComp results={serverResults} />
			</div>
		{/if}
	{/await}

	{#if mergedResults.length > 0}
		{#each mergedResults as result (result.sessionId)}
			{@const meta = parseMeta(result.meta)}
			{@const playedInDailyTraining = dailyResultIds.has(result.sessionId)}
			{@const skill = exercise?.primarySkill ?? exercise?.user_metrics?.[0]}
			{@const protocol = isProtocolType(slug) || meta?.catalog_version === '1'}
			{@const nback =
				slug === 'nback-stream' && !protocol
					? evaluateNBackRows(result.attempts as NBackTrialRow[])
					: null}
			{@const simon =
				slug === 'simon' && !protocol
					? evaluateSimonRows(result.attempts as SimonResult[])
					: null}
			{@const rotation =
				slug === 'rotation'
					? evaluateRotationRows(result.attempts as RotationAttemptRow[])
					: null}
			{@const legacyEvaluation = nback ?? simon ?? rotation}
			{@const legacyReason = legacyEvaluation
				? legacyEvaluation.invalidReason
				: protocol
					? null
					: sessionInvalidReason(
							result.attempts as Parameters<typeof sessionInvalidReason>[0]
						)}
			{@const isValid = protocol
				? meta?.eligible_for_profile === 'true'
				: legacyReason === null}
			<div
				class="w-full rounded-2xl bg-white shadow"
				class:ring-1={playedInDailyTraining}
				class:ring-amber-300={playedInDailyTraining}
			>
				<div
					class={playedInDailyTraining
						? 'relative flex items-center rounded-t-2xl bg-amber-50 pr-3'
						: 'relative flex items-center'}
				>
					<button
						class={`flex w-full cursor-pointer items-center justify-between gap-2 rounded-t-2xl px-4 py-3 transition-colors ${playedInDailyTraining ? 'hover:bg-amber-100/70' : 'hover:bg-gray-100'} ${openedSessionId !== result.sessionId ? 'hover:rounded-b-2xl' : ''}`}
						aria-expanded={openedSessionId === result.sessionId}
						onclick={() => toggleSession(result.sessionId)}
					>
						<span class="flex min-w-0 flex-1 items-center justify-between gap-2 max-sm:flex-wrap">
							<span
								class="flex min-w-0 flex-wrap items-center gap-2 text-left font-medium"
							>
								{#if playedInDailyTraining}
									<span
										class="rounded-full bg-amber-100 px-2 py-0.5 text-xs font-semibold text-amber-900"
										>{msg.exr_daily_training()}</span>
									>
								{/if}
								{#if result.pending}
									<span
										class="inline-block h-2.5 w-2.5 rounded-full bg-red-500"
										title={msg.exr_awaiting_upload()}
										aria-label={msg.exr_awaiting_upload()}
									></span>
								{:else if !isValid}
									<span
										class={`inline-block h-2.5 w-2.5 rounded-full ${protocol ? 'bg-amber-500' : 'bg-red-500'}`}
										title={protocol
											? msg.exr_not_in_profile()
											: msg.exr_invalid_results()}
										aria-label={protocol
											? msg.exr_not_in_profile()
											: msg.exr_invalid_results()}
									></span>
								{:else}
									<span
										class="inline-block h-2.5 w-2.5 rounded-full bg-green-500"
										title={msg.exr_loaded()}
										aria-label={msg.exr_loaded()}
									></span>
								{/if}
								<span>
									<span class="max-sm:text-sm">
										{openedSessionId === result.sessionId
											? msg.exr_attempt_from({ date: formatUserLocalDate(result.createdAt) })
											: formatUserLocalDate(result.createdAt)}
									</span>
									{#if protocol}
										<span
											class="ml-2 rounded-full bg-gray-100 px-2 py-0.5 text-xs text-gray-700"
											>{meta?.end_reason === 'aborted'
												? msg.exr_status_aborted()
												: meta?.end_reason === 'technical_error'
													? msg.exr_status_technical()
													: msg.exr_status_completed()}</span
										>
										{#if !isValid}<span
												class="ml-2 rounded-full bg-amber-50 px-2 py-0.5 text-xs text-amber-800"
												>{msg.exr_not_in_profile()}</span
											>{/if}
									{:else if !isValid}
										<span
											class="inline-flex cursor-help items-center rounded-full bg-red-100 px-2 py-0.5 text-xs font-medium text-red-500"
											title={legacyReason ?? undefined}
											>{msg.exr_invalid_results()}</span
										>
									{/if}
								</span>
								{#if meta?.difficulty}
									<span
										class="inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium {meta.difficulty ===
										'hard'
											? 'bg-red-100 text-red-700'
											: meta.difficulty === 'medium'
												? 'bg-amber-100 text-amber-700'
												: 'bg-green-100 text-green-700'}"
									>
										{difficultyLabel(meta.difficulty)}
									</span>
								{/if}
							</span>
							<AttemptScore
								{skill}
								score={isValid && skill
									? protocol
										? meta?.score
										: legacyEvaluation
											? legacyEvaluation.score
											: computeSessionScore(
													EXERCISE_SLUG_TO_TEST_TYPE[slug],
													result.attempts as AttemptLike[],
													skill
												)
									: null}
							/>
						</span>
						<svg
							class={`h-5 w-5 shrink-0 transform text-gray-500 transition-transform max-sm:self-start ${openedSessionId === result.sessionId ? 'rotate-180' : ''}`}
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
					{#if playedInDailyTraining}
						<HelpTooltip
							label={msg.exr_gold_mark_label()}
							text={msg.exr_gold_mark_text()}
						/>
					{/if}
				</div>

				{#if openedSessionId === result.sessionId}
					{#if meta?.catalog_version === '1'}<CatalogResult
							results={result.attempts as unknown as StreamTrial[]}
							{meta}
						/>{:else}
						{#await componentPromise then componentModule}
							{#if componentModule}
								{@const Comp = componentModule.default as Component}
								<div class="box-border flex flex-col items-center border-t p-2">
									<Comp
										exerciseType={slug as keyof ExerciseResultMap}
										results={result.attempts}
										meta={result.meta}
									/>
								</div>
							{/if}
						{/await}{/if}
					{#if !isValid}
						<AttemptInvalidReason
							reason={legacyReason ??
								invalidReason(result.attempts, meta) ??
								msg.exr_reason_unavailable()}
						/>
					{/if}
				{/if}
			</div>
		{/each}
	{:else}
		<h1 class="text-center">{msg.exr_no_attempts()}</h1>
	{/if}
</main>

<section class="low-content grid w-full grid-cols-2 gap-4">
	<Button color="red" goto="/exercises/{slug}">{msg.exr_back()}</Button>
	<Button color="blue" goto="/exercises/{slug}/playground"
		>{isProtocolType(slug) ? msg.exr_retake_protocol() : msg.exr_retake()}</Button
	>
</section>
