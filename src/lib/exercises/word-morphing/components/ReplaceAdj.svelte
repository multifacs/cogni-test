<script lang="ts">
	import Button from '$lib/components/ui/Button.svelte';
	import * as m from '$lib/paraglide/messages.js';

	let { category, adjectiveChoices, setAdjective, shapeChoices, originalColor } = $props();
</script>

{#if category === 'words'}
	<h2 class="text-center">{m.wm_pick_adj()}</h2>
	<div class="grid max-w-lg grid-cols-2 gap-4">
		{#each adjectiveChoices as adj (adj)}
			<Button color="green" onclick={() => setAdjective(adj)}>{adj}</Button>
		{/each}
	</div>
{:else}
	<h2 class="text-center">{m.wm_pick_shape()}</h2>
	<div class="grid grid-cols-3 gap-4">
		{#each shapeChoices as shape (shape)}
			<button
				class="flex cursor-pointer flex-col items-center p-2 transition-all duration-200 hover:scale-105 hover:shadow-md"
				onclick={() => setAdjective(shape)}
			>
				<svg
					class="transition-transform duration-200 hover:scale-105"
					viewBox="0 0 100 100"
					width="80"
					height="80"
				>
					{@html shape.render(originalColor.value)}
				</svg>
				<span class="mt-2 text-sm">{shape.name}</span>
			</button>
		{/each}
	</div>
{/if}
