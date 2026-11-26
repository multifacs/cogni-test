<script lang="ts">
	import { instructions } from '$lib/cognitive/instructions';
	import AsyncView from '$lib/cognitive/AsyncView.svelte';
	import catalog from '$lib/cognitive/catalog.json';
	import { isCatalogType } from '$lib/cognitive/tasks';
	import Spinner from '$lib/components/ui/Spinner.svelte';
	import Button from '$lib/components/ui/Button.svelte';
	import { exerciseRegistry } from '$lib/exercises';
	import { page } from '$app/state';

	const { data } = $props();
	const slug = $derived(data.slug);
	const exercise = $derived(exerciseRegistry[slug]);

	const componentPromise = $derived(exercise?.about());

	// GTO session integration
	const gtoSessionId = $derived(page.url.searchParams.get('gtoSessionId') ?? undefined);

	import type { PathnameWithSearchOrHash } from '$app/types';
	import Card from '$lib/components/ui/Card.svelte';

	const playgroundUrl = $derived(
		(gtoSessionId
			? `/exercises/${slug}/playground?gtoSessionId=${gtoSessionId}`
			: `/exercises/${slug}/playground`) satisfies PathnameWithSearchOrHash
	);
</script>

{#key slug}<AsyncView loader={() => componentPromise}
		>{#snippet children(Component)}
			{#if Component}
				<main
					class="main flex w-full flex-col items-center justify-center-safe text-justify"
				>
					<Card className="w-full max-w-5xl">
						{#if isCatalogType(slug) || slug === 'campimetry'}<h1>
								{catalog.tasks.find((t) => t.id === slug)?.title}
							</h1>
							<p>
								{instructions[slug]}
							</p>{:else}<Component></Component>{/if}
					</Card>
				</main>

				{#if !exercise?.playground}
					<section class="low-content grid grid-cols-3 gap-4">
						<div></div>
						<Button color="red" goto="/exercises">Назад</Button>
						<div></div>
					</section>
				{:else if exercise?.result && !gtoSessionId}
					<section class="low-content grid grid-cols-3 gap-4">
						<Button color="red" goto="/exercises">Назад</Button>
						<Button color="green" goto={playgroundUrl}>Начать</Button>
						<Button color="blue" goto={`/exercises/${slug}/results`}>История</Button>
					</section>
				{:else}
					<section class="low-content grid grid-cols-2 gap-4">
						<Button color="red" goto={gtoSessionId ? '/gto' : '/exercises'}
							>Назад</Button
						>
						<Button color="green" goto={playgroundUrl}>Начать</Button>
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
