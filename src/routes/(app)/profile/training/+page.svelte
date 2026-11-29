<script lang="ts">
	import SkillTrend from '$lib/components/ui/SkillTrend.svelte';
	import { translate } from '$lib/utils/common';
	import type { PageData } from './$types';
	let { data }: { data: PageData } = $props();
	let period = $state(14);
</script>

<main class="main mx-auto w-full max-w-4xl space-y-4 p-4">
	<a href="/profile">← Профиль</a>
	<h1 class="text-2xl font-bold">Динамика когнитивных навыков</h1>
	<label
		>Период <select bind:value={period} class="rounded-lg bg-white p-2"
			><option value={14}>14 дней</option><option value={30}>30 дней</option></select
		></label
	>
	{#each data.skills as s (s.skill)}
		<details class="rounded-xl bg-white p-4">
			<summary class="cursor-pointer font-semibold">{translate(s.skill)}</summary>
			{#key period}<SkillTrend points={s.points} end={data.end} {period} />{/key}
		</details>
	{/each}
</main>
