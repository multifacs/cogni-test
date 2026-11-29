<script lang="ts">
	import { isStandaloneOnlyExercise } from '$lib/cognitive/versions';
	import { translate } from '$lib/utils/common';
	import DailyTraining from '$lib/components/ui/DailyTraining.svelte';
	import { userStore } from '$lib/stores/user.js';
	import { onMount } from 'svelte';
	import ExerciseCard from '$lib/components/ui/ExerciseCard.svelte';
	// import RecommendationCard from '$lib/components/ui/RecommendationCard.svelte';
	import { getContext } from 'svelte';

	let { data } = $props();
	let exerciseSessionCounts: Record<string, number> = $state({});

	const headerContext = getContext<{ value: string }>('headerText');

	onMount(() => {
		userStore.set(data.user || '');
		if (data.exerciseSessionCounts) {
			exerciseSessionCounts = data.exerciseSessionCounts;
		}
		if (headerContext) {
			headerContext.value = 'Когнитивный тренажер';
		}
	});
</script>

<main class="main flex w-full flex-col items-center justify-center-safe">
	<!-- <div
		class="content flex flex-col items-center justify-center gap-8 pt-[2%] pb-[4%] pl-[2%] pr-[2%]"
	>
		<h2 class="text-center">Регулярные тренировки помогают поддерживать когнитивные навыки</h2>
		<RecommendationCard
			title="Диагностика когнитивного возраста"
			text="Пройдите тесты и узнайте свой возраст"
			icon="/brain.svg"
			goto="/tests"
			button_text="Начать прохождение"
		/>
	</div> -->
	<div class="flex w-full max-w-5xl flex-col items-center justify-center-safe gap-4 sm:gap-12">
		<DailyTraining />
		<div
			class="grid w-full grid-cols-2 gap-4 sm:grid-cols-[repeat(auto-fill,minmax(15rem,1fr))] sm:gap-6"
		>
			{#each data.exercises as { name, title, label, path, img, primarySkill, user_metrics } (name)}
				<ExerciseCard
					{name}
					{title}
					{label}
					{path}
					{img}
					standaloneOnly={isStandaloneOnlyExercise(name)}
					skillLabel={translate(primarySkill ?? user_metrics?.[0] ?? '')}
					testSessionCounts={exerciseSessionCounts}
				/>
			{/each}
		</div>
	</div>
</main>
