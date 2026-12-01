<script lang="ts">
	import SkillRadar from './SkillRadar.svelte';
	import { resolve } from '$app/paths';
	import SkillTrend from './SkillTrend.svelte';
	import type { SkillPoint, SkillState } from '$lib/cognitive/daily';
	import { DISPLAYED_SKILL_METRICS, metricColor } from '$lib/shared/metricShares';
	import type { SkillMetric } from '$lib/types';
	import { translate } from '$lib/utils/common';

	let {
		skills,
		preview = false,
		trends = {},
		end
	}: {
		skills: SkillState[];
		trends?: Record<string, SkillPoint[]>;
		end?: string;
		preview?: boolean;
	} = $props();
	let periods = $state<Record<string, number>>({});

	const skillDescriptions: Record<SkillMetric, string[]> = {
		executive_function: ['Переключение между правилами', 'и контроль автоматических ответов.'],
		memory: ['Запоминание и воспроизведение', 'информации.'],
		attention: ['Поиск нужных сигналов', 'среди отвлекающих элементов.'],
		thinking: ['Поиск закономерностей', 'и решение логических задач.'],
		reaction_speed: ['Скорость выбора правильного ответа', 'в заданиях с отметкой СР.'],
		verbal_function: ['Распознавание слов', 'и работа со словесным материалом.'],
		spacial_perception: ['Восприятие формы и положения', 'предметов в пространстве.'],
		short_memory: ['Удержание информации', 'на короткое время.'],
		working_memory: ['Удержание и обработка', 'информации в ходе задания.'],
		long_memory: ['Сохранение и воспроизведение', 'информации после задержки.'],
		color_perception: ['Различение оттенков, яркости', 'и насыщенности.']
	};

	const rows = $derived(
		DISPLAYED_SKILL_METRICS.flatMap((key) => {
			const skill = skills.find((item) => item.skill === key);
			return skill
				? [
						{
							...skill,
							label: translate(key),
							color: metricColor(key),
							description: skillDescriptions[key]
						}
					]
				: [];
		})
	);
	const measuredCount = $derived(rows.filter((skill) => skill.score !== null).length);

	function formatDate(value: string) {
		const date = new Date(value.includes('T') ? value : value.replace(' ', 'T') + 'Z');
		return date.toLocaleDateString('ru-RU');
	}
</script>

<section
	class="glass-card flex w-full max-w-5xl min-w-0 flex-col gap-4 rounded-3xl p-4 sm:p-6"
	aria-label="Когнитивные навыки"
>
	<div class="flex flex-wrap items-start justify-between gap-3">
		<div>
			<h2 class="text-xl font-bold text-slate-900 sm:text-2xl">Когнитивные навыки</h2>
			<p class="mt-1 text-sm text-slate-600">
				Шкала 0–100 по зачтённым заданиям ежедневных тренировок
			</p>
		</div>
		{#if preview}
			<a
				class="rounded-full bg-(--main-accent-color) px-3 py-1.5 text-sm font-semibold text-white hover:bg-blue-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-800"
				href={resolve('/profile')}>Подробнее в профиле</a
			>
		{/if}
	</div>

	{#if measuredCount || (!preview && rows.length > 0)}
		<div
			class={preview
				? 'mx-auto w-full max-w-2xl'
				: 'grid items-center gap-4 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]'}
		>
			<SkillRadar {rows} {preview} />
			{#if preview}
				<ul class="sr-only">
					{#each rows as skill (skill.skill)}
						<li>
							{skill.label}: {skill.score === null
								? 'Нет замера'
								: `${skill.score} из 100`}
						</li>
					{/each}
				</ul>
			{:else}
				<ul class="m-0 grid list-none gap-1 p-0">
					{#each rows as skill (skill.skill)}
						<li class="rounded-xl bg-white/70 px-3 py-1.5">
							<details>
								<summary
									class="flex cursor-pointer list-none items-center justify-between gap-2 text-sm"
								>
									<span
										class="flex min-w-0 items-baseline gap-2 font-semibold text-slate-800"
									>
										<span
											class="size-2 shrink-0 rounded-full"
											style:background-color={skill.color}
											aria-hidden="true"
										></span>
										{skill.label}
									</span>
									{#if skill.score === null}
										<span class="shrink-0 text-xs text-slate-500"
											>Нет замера</span
										>
									{:else}
										<span
											class="shrink-0 font-semibold text-slate-900 tabular-nums"
											role="meter"
											aria-label={skill.label}
											aria-valuemin={0}
											aria-valuemax={100}
											aria-valuenow={skill.score}
										>
											{skill.score}<span
												class="text-xs font-normal text-slate-500"
												>/100</span
											>
										</span>
									{/if}
								</summary>
								<p class="mt-1 text-xs text-slate-600">
									{skill.description.join(' ')}
								</p>
								{#if skill.tests?.length}
									<table class="my-2 w-full text-left text-sm">
										<thead class="text-xs text-slate-600"
											><tr
												><th scope="col">Тест</th><th scope="col">Балл</th
												><th scope="col">Замер</th></tr
											></thead
										>
										<tbody>
											{#each skill.tests ?? [] as test (test.id)}
												<tr class="border-t border-slate-200"
													><td class="py-1 pr-2">{test.title}</td><td
														class="pr-2 tabular-nums"
														>{Math.round(test.score)}/100</td
													><td class="whitespace-nowrap tabular-nums"
														>{formatDate(test.date)}</td
													></tr
												>
											{/each}
										</tbody>
									</table>
								{/if}
								{#if end}
									<label
										class="mt-3 flex items-center gap-2 text-sm font-semibold"
										>Динамика
										<select
											class="rounded border px-2 py-1"
											value={periods[skill.skill] ?? 14}
											onchange={(e) =>
												(periods[skill.skill] = Number(
													e.currentTarget.value
												))}
										>
											<option value="14">14 дней</option><option value="30"
												>30 дней</option
											>
										</select>
									</label>
									{#key periods[skill.skill]}<SkillTrend
											points={trends[skill.skill] ?? []}
											{end}
											period={periods[skill.skill] ?? 14}
										/>{/key}
								{/if}
							</details>
						</li>
					{/each}
				</ul>
			{/if}
		</div>
	{:else}
		<p
			class="rounded-2xl border border-dashed border-slate-300 bg-white/60 p-4 text-sm text-slate-600"
		>
			Оценки появятся после первого замера в ежедневной тренировке.
		</p>
	{/if}
</section>
