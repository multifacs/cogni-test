<script lang="ts">
	import { localeTag } from '$lib/i18n/format';
	import * as m from '$lib/paraglide/messages.js';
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

	// i18n: описания навыков — Paraglide-сообщения; вызываются в момент рендера
	// (локаль request-scoped, замораживать на module-level нельзя).
	function skillDescription(key: SkillMetric): string[] {
		switch (key) {
			case 'executive_function':
				return [m.skill_desc_executive_function()];
			case 'memory':
				return [m.skill_desc_memory()];
			case 'attention':
				return [m.skill_desc_attention()];
			case 'thinking':
				return [m.skill_desc_thinking()];
			case 'reaction_speed':
				return [m.skill_desc_reaction_speed()];
			case 'verbal_function':
				return [m.skill_desc_verbal_function()];
			case 'spacial_perception':
				return [m.skill_desc_spacial_perception()];
			case 'short_memory':
				return [m.skill_desc_short_memory()];
			case 'working_memory':
				return [m.skill_desc_working_memory()];
			case 'long_memory':
				return [m.skill_desc_long_memory()];
			case 'color_perception':
				return [m.skill_desc_color_perception()];
		}
	}

	const rows = $derived(
		DISPLAYED_SKILL_METRICS.flatMap((key) => {
			const skill = skills.find((item) => item.skill === key);
			return skill
				? [
						{
							...skill,
							label: translate(key),
							color: metricColor(key),
							description: skillDescription(key)
						}
					]
				: [];
		})
	);
	const measuredCount = $derived(rows.filter((skill) => skill.score !== null).length);

	function formatDate(value: string) {
		const date = new Date(value.includes('T') ? value : value.replace(' ', 'T') + 'Z');
		return date.toLocaleDateString(localeTag());
	}
</script>

<section
	class="glass-card flex w-full max-w-5xl min-w-0 flex-col gap-4 rounded-3xl p-4 sm:p-6"
	aria-label={m.skills_chart_title()}
>
	<div class="flex flex-wrap items-start justify-between gap-3">
		<div>
			<h2 class="text-xl font-bold text-slate-900 sm:text-2xl">{m.skills_chart_title()}</h2>
			<p class="mt-1 text-sm text-slate-600">
				{m.skills_chart_scale()}
			</p>
		</div>
		{#if preview}
			<a
				class="rounded-full bg-(--main-accent-color) px-3 py-1.5 text-sm font-semibold text-white hover:bg-blue-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-800"
				href={resolve('/profile')}>{m.skills_more_in_profile()}</a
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
								? m.no_measurement()
								: m.score_of_100({ score: skill.score })}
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
											>{m.no_measurement()}</span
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
												><th scope="col">{m.col_test()}</th><th scope="col"
													>{m.col_score()}</th
												><th scope="col">{m.col_measurement()}</th></tr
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
										>{m.dynamics()}
										<select
											class="rounded border px-2 py-1"
											value={periods[skill.skill] ?? 14}
											onchange={(e) =>
												(periods[skill.skill] = Number(
													e.currentTarget.value
												))}
										>
											<option value="14">{m.days_14()}</option><option value="30"
												>{m.days_30()}</option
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
			{m.skills_chart_empty()}
		</p>
	{/if}
</section>
