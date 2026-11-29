<script lang="ts">
	import { onMount } from 'svelte';
	import HelpTooltip from './HelpTooltip.svelte';
	import { resolve } from '$app/paths';

	type Training = {
		completed: number;
		total: number;
		speed?: { score: number | null; titles: string[] };
		nextTestUrl: string | null;
	};
	let training = $state<Training | null>(null);
	let error = $state('');
	async function refresh() {
		try {
			const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone;
			const response = await fetch(
				resolve('/api/daily-training') + '?timezone=' + encodeURIComponent(timezone)
			);
			if (!response.ok) throw new Error();
			training = await response.json();
			error = '';
		} catch {
			error = 'Не удалось загрузить тренировку.';
		}
	}
	onMount(() => {
		void refresh();
		const timer = setInterval(() => void refresh(), 60000);
		return () => clearInterval(timer);
	});
</script>

<svelte:window onfocus={() => void refresh()} />

<section
	class="flex w-full max-w-5xl shrink-0 flex-wrap items-center justify-between gap-x-4 gap-y-3 rounded-2xl bg-white px-4 py-3 text-slate-900 shadow-sm sm:px-5"
	aria-label="Тренировка на сегодня"
>
	<div class="space-y-1">
		<div class="relative flex items-center gap-2">
			<h2 class="text-base font-semibold sm:text-lg">Тренировка на сегодня</h2>
			<HelpTooltip
				label="Как тренировка влияет на когнитивные навыки"
				text="Зачтённые результаты ежедневной тренировки обновляют диаграмму когнитивных навыков."
			/>
		</div>
		{#if training && !error}
			<p class="text-sm text-slate-700 tabular-nums" aria-live="polite">
				Пройдено {training.completed} из {training.total}
			</p>

			<p class="text-xs text-slate-500">Обновление ежедневно в 06:00 по местному времени</p>
		{:else if error}
			<p class="text-sm text-rose-700" role="alert">{error}</p>
		{:else}
			<p class="text-sm text-slate-500" role="status">Подбираем задания…</p>
		{/if}
	</div>
	{#if error}
		<button class="text-sm font-semibold text-blue-800 underline" onclick={refresh}
			>Повторить</button
		>
	{:else if training?.nextTestUrl}
		<a
			class="rounded-xl bg-(--main-accent-color) px-4 py-2 text-sm font-semibold text-white hover:bg-blue-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-800"
			href={resolve(training.nextTestUrl as '/exercises/[slug]/about')}
		>
			{training.completed ? 'Продолжить' : 'Начать тренировку'}
		</a>
	{/if}
</section>
