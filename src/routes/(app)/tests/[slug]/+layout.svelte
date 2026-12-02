<script lang="ts">
	import { getContext, type Snippet } from 'svelte';
	import type { LayoutData } from './$types';
	import { testRegistry } from '$lib/tests';
	import { canonicalTestTitle } from '$lib/i18n/task-titles';

	let { data, children }: { data: LayoutData; children: Snippet } = $props();
	const title = $derived(testRegistry[data.slug] ? canonicalTestTitle(data.slug) : '');
	const headerContext = getContext<{ value: string }>('headerText');

	$effect(() => {
		if (headerContext) {
			headerContext.value = title;
		}
	});
</script>

{@render children()}
