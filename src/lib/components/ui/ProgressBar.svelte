<script lang="ts">
	let {
		min,
		max,
		progress,
		remainingSeconds
	}: { min: number; max: number; progress: number; remainingSeconds?: number } = $props();
</script>

<div class="flex w-full min-w-0 items-center gap-2" class:min-h-6={remainingSeconds !== undefined}>
	<div
		class="bg-surface-1 flex h-2.5 w-full overflow-hidden rounded-full bg-white"
		role="progressbar"
		aria-valuenow={progress}
		aria-valuemin={min}
		aria-valuemax={max}
		aria-valuetext={remainingSeconds === undefined
			? undefined
			: `${Math.max(0, Math.ceil(remainingSeconds))} с`}
	>
		<div
			class="text-primary-foreground flex flex-col justify-center overflow-hidden rounded-full bg-(--main-accent-color) text-center text-xs whitespace-nowrap"
			style={`width: ${((progress - min) / (max - min)) * 100}%`}
		></div>
	</div>

	{#if remainingSeconds !== undefined}
		<span
			class="w-12 shrink-0 text-right text-sm leading-6 whitespace-nowrap text-slate-700 tabular-nums"
			>{Math.max(0, Math.ceil(remainingSeconds))} с</span
		>
	{/if}
</div>
