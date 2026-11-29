<script lang="ts">
	let {
		metrics
	}: {
		metrics: { label: string; value: string | number; detail?: string }[];
	} = $props();
</script>

<dl class="grid w-full grid-cols-2 gap-2.5 sm:gap-4">
	{#each metrics as metric (metric.label)}
		<div
			class="min-w-0 rounded-2xl border border-sky-200/80 bg-sky-50 px-3 py-3 even:border-indigo-200/80 even:bg-indigo-50 sm:px-5 sm:py-4"
		>
			<dt class="text-sm font-medium text-slate-600">{metric.label}</dt>
			<dd
				class="mt-1 text-2xl leading-tight font-bold text-slate-900 tabular-nums sm:text-3xl"
			>
				{metric.value}
			</dd>
			{#if metric.detail}<dd class="mt-1 text-xs text-slate-600">{metric.detail}</dd>{/if}
		</div>
	{/each}
</dl>
