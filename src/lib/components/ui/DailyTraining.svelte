<script lang="ts">
	import { onMount } from 'svelte';
	import { resolve } from '$app/paths';
	import type { DailyItem } from '$lib/server/db/models/cognitive-new';
	import type { SkillState } from '$lib/cognitive/daily';
	let training = $state<{ day: string; items: DailyItem[]; skills: SkillState[] } | null>(null);
	let error = $state('');
	const completed = $derived(training?.items.filter((i) => i.completedAt).length ?? 0);
	const labels: Record<string, string> = {
		thinking: 'Мышление',
		attention: 'Внимание',
		memory: 'Память',
		color_perception: 'Цветовое восприятие',
		reaction_speed: 'Скорость реакции',
		verbal_function: 'Вербальные функции',
		executive_function: 'Исполнительные функции',
		spacial_perception: 'Пространственное восприятие'
	};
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
		const timer = setInterval(() => {
			void refresh();
		}, 60000);
		return () => clearInterval(timer);
	});
</script>

<svelte:window
	onfocus={() => {
		void refresh();
	}}
/>
<section
	class="w-full rounded-2xl bg-white p-4 text-slate-900 shadow-sm sm:p-6"
	aria-label="Тренировка на сегодня"
>
	<div class="flex flex-wrap items-center justify-between gap-3">
		<h2 class="text-xl font-semibold">Тренировка на сегодня</h2>
		<p aria-live="polite">Выполнено {completed} из 6</p>
	</div>
	{#if training}
		{#if completed === 6}<p class="mt-3 text-green-700">
				Тренировка завершена. Новая подборка появится в 06:00.
			</p>{/if}
		<ul class="mt-4 grid gap-3 sm:grid-cols-2">
			{#each training.items as item (`${item.section}/${item.id}`)}
				<li
					class="flex items-center justify-between gap-3 rounded-xl border border-slate-200 p-3"
				>
					<div>
						<h3 class="font-semibold">{item.title}</h3>
						<p class="text-sm">{labels[item.skill] ?? item.skill}</p>
						<p class="text-xs text-slate-500">{item.reason}</p>
					</div>
					{#if item.completedAt}<span class="text-sm text-green-700">Выполнено ✓</span
						>{:else}<a
							class="rounded-lg bg-slate-700 px-3 py-2 text-sm text-white"
							href={resolve(
								`/${item.section}/${item.id}/about` as '/exercises/[slug]/about'
							)}>Начать</a
						>{/if}
				</li>
			{/each}
		</ul>
		<details class="mt-4">
			<summary class="cursor-pointer text-sm">Скоры навыков</summary>
			<p class="my-2 text-xs text-slate-500">
				Среднее последних зачтённых результатов каждого задания. Шкала выполнения заданий:
				0–100.
			</p>
			<ul class="grid gap-2 sm:grid-cols-2">
				{#each training.skills as skill (skill.skill)}<li>
						{labels[skill.skill] ?? skill.skill}: {skill.score === null
							? 'Нет замера'
							: skill.score}
					</li>{/each}
			</ul>
		</details>
	{:else if !error}<p role="status" class="mt-3">Подбираем задания…</p>{/if}
	{#if error}<p role="alert" class="mt-3">{error}</p>
		<button class="underline" onclick={refresh}>Повторить загрузку</button>{/if}
</section>
