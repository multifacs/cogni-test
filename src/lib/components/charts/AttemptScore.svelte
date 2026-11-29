<script lang="ts">
	import { translate } from '$lib/utils/common';
	let { skill, score }: { skill?: string; score: number | string | null | undefined } = $props();
	const value = $derived(
		score === null || score === undefined || score === '' ? NaN : Number(score)
	);
</script>

{#if skill && Number.isFinite(value)}
	<span
		class="rounded-full bg-blue-100 px-3 py-1 text-left text-xs font-semibold text-blue-950 sm:text-sm"
	>
		{translate(skill)} — {value.toLocaleString('ru-RU', { maximumFractionDigits: 2 })}
	</span>
{/if}
