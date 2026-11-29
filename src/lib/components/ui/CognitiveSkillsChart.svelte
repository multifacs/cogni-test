<script lang="ts">
	import Chart from 'chart.js/auto';
	import { resolve } from '$app/paths';
	import type { SkillState } from '$lib/cognitive/daily';
	import { SKILL_METRICS, metricColor } from '$lib/shared/metricShares';
	import type { SkillMetric } from '$lib/types';
	import { translate } from '$lib/utils/common';

	let { skills, preview = false }: { skills: SkillState[]; preview?: boolean } = $props();
	let canvas = $state<HTMLCanvasElement>();

	const skillDescriptions: Record<SkillMetric, string[]> = {
		executive_function: ['Переключение между правилами', 'и контроль автоматических ответов.'],
		memory: ['Запоминание и воспроизведение', 'информации.'],
		attention: ['Поиск нужных сигналов', 'среди отвлекающих элементов.'],
		thinking: ['Поиск закономерностей', 'и решение логических задач.'],
		reaction_speed: ['Скорость ответа', 'на появление сигнала.'],
		verbal_function: ['Распознавание слов', 'и работа со словесным материалом.'],
		spacial_perception: ['Восприятие формы и положения', 'предметов в пространстве.'],
		short_memory: ['Удержание информации', 'на короткое время.'],
		working_memory: ['Удержание и обработка', 'информации в ходе задания.'],
		long_memory: ['Сохранение и воспроизведение', 'информации после задержки.'],
		color_perception: ['Различение оттенков, яркости', 'и насыщенности.']
	};

	const rows = $derived(
		SKILL_METRICS.flatMap((key) => {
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

	$effect(() => {
		if (!canvas || !measuredCount) return;
		const chartRows = rows;
		const chart = new Chart<'radar', (number | null)[]>(canvas, {
			type: 'radar',
			data: {
				labels: chartRows.map((row) => row.label.split(' ')),
				datasets: [
					{
						data: chartRows.map((row) => row.score),
						borderColor: '#355fbe',
						backgroundColor: 'rgba(87, 129, 222, 0.20)',
						borderWidth: 2,
						fill: measuredCount >= 3,
						spanGaps: true,
						pointRadius: 5,
						pointHoverRadius: 7,
						pointHitRadius: 12,
						pointBackgroundColor: chartRows.map((row) => row.color),
						pointBorderColor: '#254784',
						pointBorderWidth: 1.5
					}
				]
			},
			options: {
				maintainAspectRatio: false,
				animation: false,
				interaction: { mode: 'nearest', intersect: true },
				scales: {
					r: {
						min: 0,
						max: 100,
						ticks: {
							stepSize: 25,
							showLabelBackdrop: false,
							color: '#64748b',
							font: { size: 10 },
							callback: (value) => (value === 0 ? '' : value)
						},
						grid: { color: '#d8e2f2' },
						angleLines: { color: '#d8e2f2' },
						pointLabels: {
							color: (context) =>
								chartRows[context.index]?.score === null ? '#64748b' : '#1e3a66',
							font: { size: 11, weight: 600 },
							padding: 8
						}
					}
				},
				plugins: {
					legend: { display: false },
					tooltip: {
						displayColors: false,
						backgroundColor: '#152849',
						padding: 12,
						callbacks: {
							title: ([item]) => chartRows[item.dataIndex].label,
							label: ({ dataIndex }) =>
								`Оценка: ${chartRows[dataIndex].score} из 100`,
							afterLabel: ({ dataIndex }) => {
								const row = chartRows[dataIndex];
								return [
									...row.description,
									...(row.updatedAt
										? [`Замер: ${formatDate(row.updatedAt)}`]
										: [])
								];
							}
						}
					}
				}
			}
		});
		return () => chart.destroy();
	});
</script>

<section
	class="glass-card w-full max-w-5xl min-w-0 rounded-3xl p-4 sm:p-6"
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
				class="rounded-full bg-blue-50 px-3 py-1.5 text-sm font-semibold text-blue-900 hover:bg-blue-100"
				href={resolve('/profile')}>Подробнее в профиле</a
			>
		{/if}
	</div>

	{#if measuredCount}
		<div
			class={preview
				? 'mx-auto mt-4 w-full max-w-2xl'
				: 'mt-4 grid items-center gap-4 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]'}
		>
			<div
				class={preview
					? 'relative h-[clamp(240px,72vw,280px)] min-w-0 rounded-2xl bg-blue-50/50'
					: 'relative h-[clamp(260px,80vw,370px)] min-w-0 rounded-2xl bg-blue-50/50'}
				role="img"
				aria-label="Лепестковая диаграмма когнитивных навыков"
			>
				<canvas bind:this={canvas} aria-hidden="true"></canvas>
			</div>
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
								{#if skill.updatedAt}
									<p class="mt-1 text-xs text-slate-500">
										Замер: {formatDate(skill.updatedAt)}
									</p>
								{/if}
							</details>
						</li>
					{/each}
				</ul>
			{/if}
		</div>
	{:else}
		<p
			class="mt-4 rounded-2xl border border-dashed border-slate-300 bg-white/60 p-4 text-sm text-slate-600"
		>
			Оценки появятся после первого замера в ежедневной тренировке.
		</p>
	{/if}
</section>
