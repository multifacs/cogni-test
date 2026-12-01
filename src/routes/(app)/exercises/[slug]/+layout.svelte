<script lang="ts">
	import { getContext, onMount, type Snippet } from 'svelte';
	import type { LayoutData } from './$types';
	import { exerciseRegistry } from '$lib/exercises';
	import { exerciseTitle } from '$lib/i18n/task-titles';

	let { data, children }: { data: LayoutData; children: Snippet } = $props();
	const title = $derived(exerciseRegistry[data.slug] ? exerciseTitle(data.slug) : '');
	const headerContext = getContext<{ value: string }>('headerText');

	onMount(() => {
		if (headerContext) {
			headerContext.value = title;
		}
	});
</script>

{@render children()}
