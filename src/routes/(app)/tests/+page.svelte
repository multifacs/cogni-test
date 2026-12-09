<script lang="ts">
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import ExerciseCard from '$lib/components/ui/ExerciseCard.svelte';
	import { getContext, onMount } from 'svelte';
	import { page } from '$app/state';
	import RecommendationCard from '$lib/components/ui/RecommendationCard.svelte';
	import Button from '$lib/components/ui/Button.svelte';
	import { streaming, startStreaming } from '$lib/stores/streaming.svelte';
	import { m } from '$lib/paraglide/messages.js';
	import { withFromAi } from '$lib/ai/flow';

	let { data } = $props();

	const testSessionCounts = $derived(data.testSessionCounts ?? {});
	const headerContext = getContext<{ value: string }>('headerText');
	const fromAi = $derived(page.url.searchParams.get('from') === 'ai');

	onMount(() => {
		if (headerContext) {
			headerContext.value = 'Диагностика';
		}

		// Заход с home (requestStreamingStart) — материализуем очередь из data
		if (streaming.pendingStart) {
			startStreaming(data.tests, data.testSessionCounts ?? {});
		}

		goToQueuedTest();
	});

	function handleStartStreaming() {
		startStreaming(data.tests, data.testSessionCounts ?? {});
		goToQueuedTest();
	}

	function goToQueuedTest() {
		const next = streaming.queue[0];
		if (!next) return;
		const path = data.tests.find((test) => test.name === next.name)?.path ?? next.path;
		goto(resolve(withFromAi(path as `/tests/${string}/about`, page.url)));
	}
</script>

<main class="main flex w-full flex-col items-center justify-center-safe">
	<div class="flex w-full max-w-5xl flex-col items-center justify-center-safe gap-4 sm:gap-6">
		{#if fromAi}
			<Button color="red" goto="/ai">Меню ИИ-влияние</Button>
		{/if}
		<div class="w-full">
			<RecommendationCard
				title="Запуск потокового прохождения"
				text="Регулярные тренировки помогают поддерживать когнитивные навыки"
				icon="/brain.svg"
				goto="/tests"
				variant="card"
				button_text="Начать прохождение"
				onclick={handleStartStreaming}
			/>
		</div>

		<div
			class="grid w-full grid-cols-2 gap-4 sm:grid-cols-[repeat(auto-fill,minmax(15rem,1fr))] sm:gap-6"
		>
			{#each data.tests as { name, title, path, label, img } (name)}
				{@const canonicalTitle = label?.trim()}
				<ExerciseCard
					showSpeedBadge={false}
					{name}
					title={name === 'ravenMatrices' ? title : m.trainer_title_2_0({ title: canonicalTitle || title })}
					path={withFromAi(path, page.url)}
					label={name === 'swallow' ? 'Направление' : canonicalTitle ? title : label}
					{img}
					{testSessionCounts}
				/>
			{/each}
		</div>
	</div>
</main>
