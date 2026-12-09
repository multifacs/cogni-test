<script lang="ts">
	import { getContext, onMount } from 'svelte';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import { profileSurveyStore, userStore } from '$lib/stores/user';
	import { goto } from '$app/navigation';

	import { flows, fullFlow, type Flow } from './flows.ts';

	import FlowRunner from './FlowRunner.svelte';
	import { flowProgress } from './progress.ts';
	import Button from '$lib/components/ui/Button.svelte';
	import type { SelectProfileSurvey } from '$lib/server/db/models/survey';
	import type { DevAction } from '$lib/types/header-action';
	import type { PageProps } from './$types';

	let { data }: Pick<PageProps, 'data'> = $props();

	const headerContext = getContext<{ value: string; devAction: DevAction }>('headerText');

	const flowStats = $derived(
		flows.map((f) => ({ flow: f, stats: flowProgress(f, $profileSurveyStore) }))
	);
	const fullStats = $derived(flowProgress(fullFlow, $profileSurveyStore));

	onMount(() => {
		if (headerContext) headerContext.value = 'Анкета';
	});

	let activeFlow: Flow | null = $state(null);
	let autoplayPending = $state(false);
	let autoplayError = $state(false);

	$effect(() => {
		if (!headerContext || !data.isDevMode || activeFlow) return;
		headerContext.devAction = { label: 'Автопрохождение', onclick: runAutoplay };
		return () => {
			headerContext.devAction = null;
		};
	});

	async function runAutoplay() {
		autoplayPending = true;
		autoplayError = false;
		try {
			const response = await fetch(resolve('/questionary/autoplay'), { method: 'POST' });
			if (!response.ok) throw new Error(`Autoplay failed: ${response.status}`);
			const { survey }: { survey: SelectProfileSurvey } = await response.json();
			profileSurveyStore.set(survey);
			finishFlow(fullFlow);
		} catch {
			autoplayError = true;
		} finally {
			autoplayPending = false;
		}
	}

	// GTO-режим хаба: включается только явным ?gto=true в URL
	const gtoMode = $derived(page.url.searchParams.get('gto') === 'true');
	const fromAi = $derived(page.url.searchParams.get('from') === 'ai');

	function start(flow: Flow) {
		if (autoplayPending) return;
		activeFlow = flow;
	}

	function finishFlow(flow = activeFlow) {
		if (flow?.id === 'full' && page.url.searchParams.get('gto') === 'false') {
			const url = new URL(page.url);
			url.searchParams.set('gto', 'true');
			// eslint-disable-next-line svelte/no-navigation-without-resolve -- page.url already includes the locale and base path.
			goto(url, {
				replaceState: true, // не создаёт новую запись истории — F5-семантика та же
				invalidateAll: false, // load не перезапускается, данные не рефетчатся
				keepFocus: true,
				noScroll: true
			});
		}
		activeFlow = null;
	}
</script>

<main class="main flex flex-col items-center justify-center-safe">
	{#if autoplayError}
		<p class="text-center" role="alert">Не удалось сохранить ответы анкеты.</p>
	{/if}
	{#if $profileSurveyStore}
		{#await $userStore}
			<div class="flex justify-center p-8">
				<p>Загрузка...</p>
			</div>
		{:then u}
			{#if u && u.id}
				{#if activeFlow}
					<FlowRunner
						flow={activeFlow}
						onFinish={finishFlow}
						onExit={() => (activeFlow = null)}
					/>
				{:else}
					<div class="flex w-full flex-col items-center justify-center">
						<div class="flex w-full max-w-5xl flex-col items-center gap-6 sm:w-fit">
							{#if fromAi}
								<Button color="red" goto="/ai">Меню ИИ-влияние</Button>
							{/if}
							<h2 style="text-align:center; color: var(--main-text-color);">
								Пройдите всю анкету подряд или выберите нужный раздел
							</h2>

							<div class="glass-card flex w-full flex-col gap-4 p-6 sm:[contain:inline-size]">
								<div class="flex items-center gap-4">
									<img src={fullFlow.emoji} alt="" class="h-9 w-9 shrink-0" />
									<div class="flex flex-col">
										<h3 class="text-2xl max-sm:text-xl">{fullFlow.title}</h3>
										<p class="text-base" style="opacity: 0.75;">
											{fullStats.answered} / {fullStats.total} пройдено
										</p>
									</div>
									{#if fullStats.done}
										<div
											class="ml-auto rounded-full px-3 py-1 text-xs font-semibold"
											style="background-color: var(--button-green); color: var(--button-green-text);"
										>
											✓ Пройдено
										</div>
									{/if}
								</div>

								<Button
									color={fullStats.done ? 'blue' : 'green'}
									onclick={() => start(fullFlow)}
								>
									{fullStats.done ? 'Пройти заново' : 'Начать прохождение'}
								</Button>
							</div>

							{#if gtoMode}
								<div class="glass-card flex w-full flex-col p-6">
									<Button color="green" goto="/gto">Продолжить с ГТО</Button>
								</div>
							{/if}

							<div
								class="grid grid-cols-[repeat(2,1fr)] gap-4 max-sm:grid-cols-[repeat(1,1fr)] sm:w-full"
							>
								{#each flowStats as { flow, stats } (flow.id)}
									<div class="glass-card flex flex-col gap-4 p-6">
										<div class="flex items-center gap-4">
											<img src={flow.emoji} alt="" class="h-8 w-8 shrink-0" />
											<div class="flex flex-col">
												<h3 class="text-xl max-sm:text-lg">{flow.title}</h3>
												<p class="text-sm" style="opacity: 0.75;">
													{flow.description}
												</p>
											</div>
										</div>

										<div class="flex flex-col gap-2">
											<div
												class="h-2 w-full overflow-hidden rounded"
												style="background-color: var(--input-bg-color);"
											>
												<div
													class="h-full rounded transition-all"
													style="background-color: var(--button-green); width: {(stats.answered /
														stats.total) *
														100}%"
												></div>
											</div>
											<p class="text-sm" style="opacity: 0.6;">
												{stats.answered} / {stats.total} пройдено
											</p>
										</div>

										<Button
											color={stats.done ? 'blue' : 'green'}
											onclick={() => start(flow)}
										>
											{stats.done ? 'Пройти заново' : 'Начать'}
										</Button>
									</div>
								{/each}
							</div>
						</div>
					</div>
				{/if}
			{:else}
				<div class="flex justify-center p-8">
					<p style="color: var(--error-color);">
						Пользователь не найден. Возможно, вы не вошли в систему.
					</p>
				</div>
			{/if}
		{/await}
	{/if}
</main>
