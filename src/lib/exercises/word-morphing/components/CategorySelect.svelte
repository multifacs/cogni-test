<script lang="ts">
	import Button from '$lib/components/ui/Button.svelte';
	import * as m from '$lib/paraglide/messages.js';

	let { selectCategory } = $props();
</script>

<h2 class="text-center">{m.wm_select_category()}</h2>
<div class="flex flex-wrap justify-center gap-4">
	<Button color="green" onclick={() => selectCategory('words')}>{m.pt_col_words()}</Button>
	<Button color="blue" onclick={() => selectCategory('shapes')}>{m.mat_figures()}</Button>
</div>
