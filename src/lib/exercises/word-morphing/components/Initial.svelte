<script lang="ts">
	import Button from '$lib/components/ui/Button.svelte';
	import * as m from '$lib/paraglide/messages.js';

	let { category, originalAdjective, originalNoun, originalShape, originalColor, nextPhase } =
		$props();
</script>

<h2 class="text-center">{m.wm_combo_to_memorize()}</h2>
{#if category === 'words'}
	<p class="text-3xl">{originalAdjective} {originalNoun}</p>
{:else}
	<div class="flex flex-col items-center">
		<svg class="shape-svg" viewBox="0 0 100 100" width="120" height="120">
			{@html originalShape.render(originalColor.value)}
		</svg>
		<p class="mt-2 text-xl">{originalShape.name} {originalColor.name}</p>
	</div>
{/if}
<Button color="green" onclick={nextPhase}>{m.wm_next()}</Button>
