<script lang="ts">
	import { localeTag } from '$lib/i18n/format';
	import { translate } from '$lib/utils/common';
	let { skill, score }: { skill?: string; score: number | string | null | undefined } = $props();
	const value = $derived(
		score === null || score === undefined || score === '' ? NaN : Number(score)
	);
</script>

{#if skill && Number.isFinite(value)}
	<span
		class="inline-flex max-w-full items-baseline gap-2 rounded-full bg-blue-100 px-3 py-1 text-left text-xs font-medium text-blue-950 sm:text-right sm:text-sm"
	>
		<span>{translate(skill)}</span>
		<span class="shrink-0 font-bold tabular-nums">
			{value.toLocaleString(localeTag(), { maximumFractionDigits: 2 })}
		</span>
	</span>
{/if}
