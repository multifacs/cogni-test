<script lang="ts">
	import { m } from '$lib/paraglide/messages.js';
	import { trainerTestType } from '$lib/cognitive/versions';
	import InstructionText from '$lib/cognitive/InstructionText.svelte';
	import { instructions } from '$lib/cognitive/instructions';
	import AsyncView from '$lib/cognitive/AsyncView.svelte';
	import { isCatalogType } from '$lib/cognitive/tasks';
	import Spinner from '$lib/components/ui/Spinner.svelte';
	import Button from '$lib/components/ui/Button.svelte';
	import { exerciseRegistry } from '$lib/exercises';
	import { page } from '$app/state';
	import { withFromAi } from '$lib/ai/flow';
	import { GTO_TEST_ORDER } from '$lib/tests';
	import { localizePageHref } from '$lib/i18n/page-locale';

	const { data } = $props();
	const slug = $derived(data.slug);
	const exercise = $derived(exerciseRegistry[slug]);
	const originalType = $derived(trainerTestType(slug));

	const componentPromise = $derived(exercise?.about());

	// GTO session integration
	const gtoSessionId = $derived(page.url.searchParams.get('gtoSessionId'));
	const daily = $derived(page.url.searchParams.get('daily'));
	const ageTest = $derived(
		(page.route?.id?.includes('[slug=diagnostic]') || page.url.searchParams.get('age') === '1') && !gtoSessionId && !daily
			? GTO_TEST_ORDER.find(({ route }) => route === `/exercises/${slug}`)?.type
			: undefined
	);
	const launchQuery = $derived(
		gtoSessionId
			? `?gtoSessionId=${encodeURIComponent(gtoSessionId)}`
			: daily
				? `?daily=${encodeURIComponent(daily)}`
				: ageTest
					? '?age=1'
					: ''
	);

	import type { PathnameWithSearchOrHash } from '$app/types';
	import Card from '$lib/components/ui/Card.svelte';

	const playgroundUrl = $derived(
		localizePageHref(
			withFromAi(
				ageTest && page.route?.id?.includes('[slug=diagnostic]')
					? `/tests/${ageTest}2/playground`
					: `/exercises/${slug}/playground${launchQuery}`,
				page.url
			),
			page.url
		) as PathnameWithSearchOrHash
	);
</script>

{#key slug}<AsyncView loader={() => componentPromise}
		>{#snippet children(Component)}
			{#if Component}
				<main
					class="main flex w-full flex-col items-center justify-center-safe text-justify"
				>
					<Card className="w-full max-w-5xl">
						{#if originalType || isCatalogType(slug) || slug === 'campimetry'}
								<InstructionText text={instructions[originalType ?? slug]} />{:else}<Component></Component>{/if}
					</Card>
				</main>

				{#if !exercise?.playground}
					<section class="low-content grid grid-cols-3 gap-4">
						<div></div>
						<Button color="red" goto="/exercises">{m.action_back()}</Button>
						<div></div>
					</section>
				{:else if ageTest || (exercise?.result && !gtoSessionId && !daily)}
					<section class="low-content grid grid-cols-2 gap-4 sm:grid-cols-3">
						<Button color="red" goto={ageTest ? withFromAi('/tests', page.url) : '/exercises'}>
							{m.action_back()}
						</Button>
						<Button class="max-sm:order-first max-sm:col-span-2" color="green" goto={playgroundUrl}>
							{m.action_start_testing()}
						</Button>
						<Button
							color="blue"
							goto={ageTest
								? withFromAi(`/tests/${ageTest}/results?v=2`, page.url)
								: `/exercises/${slug}/results`}
						>
							{m.exercise_history()}
						</Button>
					</section>
				{:else}
					<section class="low-content grid grid-cols-1 gap-4 sm:grid-cols-2">
						<Button color="red" goto={gtoSessionId ? '/gto' : '/exercises'}
							>{daily ? m.training_exit() : m.action_back()}</Button
						>
						<Button class="max-sm:order-first" color="green" goto={playgroundUrl}>{m.action_start_testing()}</Button>
					</section>
				{/if}
			{:else}
				<main class="main flex flex-col items-center justify-center gap-4">
					<Spinner></Spinner>
					<p>{m.loading()}</p>
				</main>

				<section class="low-content flex justify-center gap-2 align-middle">
					<Button color="red" goto="/exercises">{m.action_back()}</Button>
				</section>
			{/if}
		{/snippet}</AsyncView
	>{/key}
