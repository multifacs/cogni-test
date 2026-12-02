<script lang="ts">
	import { trainerTestType } from '$lib/cognitive/versions';
	import InstructionText from '$lib/cognitive/InstructionText.svelte';
	import { instructions } from '$lib/cognitive/instructions';
	import AsyncView from '$lib/cognitive/AsyncView.svelte';
	import catalog from '$lib/cognitive/catalog.json';
	import { isCatalogType } from '$lib/cognitive/tasks';
	import Spinner from '$lib/components/ui/Spinner.svelte';
	import Button from '$lib/components/ui/Button.svelte';
	import { exerciseRegistry } from '$lib/exercises';
	import { exerciseTitle, taskTitle, trainerTitle } from '$lib/i18n/task-titles';
	import { page } from '$app/state';
	import { withFromAi } from '$lib/ai/flow';
	import { GTO_TEST_ORDER } from '$lib/tests';

	const { data } = $props();
	const slug = $derived(data.slug);
	const exercise = $derived(exerciseRegistry[slug]);
	const originalType = $derived(trainerTestType(slug));
	const task = $derived(
		catalog.tasks.find((entry) =>
			originalType
				? entry.section === 'tests' && entry.id === originalType
				: entry.section === 'exercises' && entry.id === slug
		)
	);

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
		withFromAi((ageTest && page.route?.id?.includes('[slug=diagnostic]') ? `/tests/${ageTest}2/playground` : `/exercises/${slug}/playground${launchQuery}`) satisfies PathnameWithSearchOrHash, page.url)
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
							<InstructionText
								title={originalType
									? trainerTitle(originalType)
									: task
										? taskTitle(task)
										: exerciseTitle(slug)}
								text={instructions[originalType ?? slug]}
							/>{:else}<Component></Component>{/if}
					</Card>
				</main>

				{#if !exercise?.playground}
					<section class="low-content grid grid-cols-3 gap-4">
						<div></div>
						<Button color="red" goto="/exercises">Назад</Button>
						<div></div>
					</section>
				{:else if ageTest || (exercise?.result && !gtoSessionId && !daily)}
					<section class="low-content grid grid-cols-2 gap-4 sm:grid-cols-3">
						<Button color="red" goto={ageTest ? withFromAi('/tests', page.url) : '/exercises'}>
							Назад
						</Button>
						<Button class="max-sm:order-first max-sm:col-span-2" color="green" goto={playgroundUrl}>
							Перейти к прохождению
						</Button>
						<Button
							color="blue"
							goto={ageTest
								? withFromAi(`/tests/${ageTest}/results?v=2`, page.url)
								: `/exercises/${slug}/results`}
						>
							История
						</Button>
					</section>
				{:else}
					<section class="low-content grid grid-cols-1 gap-4 sm:grid-cols-2">
						<Button color="red" goto={gtoSessionId ? '/gto' : '/exercises'}
							>{daily ? 'Выйти из тренировки' : 'Назад'}</Button
						>
						<Button class="max-sm:order-first" color="green" goto={playgroundUrl}>Перейти к прохождению</Button>
					</section>
				{/if}
			{:else}
				<main class="main flex flex-col items-center justify-center gap-4">
					<Spinner></Spinner>
					<p>Загрузка упражнения {slug}...</p>
				</main>

				<section class="low-content flex justify-center gap-2 align-middle">
					<Button color="red" goto="/exercises">Назад</Button>
				</section>
			{/if}
		{/snippet}</AsyncView
	>{/key}
