<script lang="ts">
	import { getContext, type Snippet } from 'svelte';
	import type { LayoutData } from './$types';
	import { m } from '$lib/paraglide/messages.js';
	import { trainerTestType } from '$lib/cognitive/versions';
	import { exerciseRegistry } from '$lib/exercises';
	import { exerciseTitle, canonicalTestTitle } from '$lib/i18n/task-titles';

	let { data, children }: { data: LayoutData; children: Snippet } = $props();
	const title = $derived.by(() => {
		const testType = trainerTestType(data.slug);
		if (testType) return m.trainer_title_2_0({ title: canonicalTestTitle(testType) });
		return exerciseRegistry[data.slug] ? exerciseTitle(data.slug) : '';
	});
	const headerContext = getContext<{ value: string }>('headerText');

	$effect(() => {
		if (headerContext) {
			headerContext.value = title;
		}
	});
</script>

{@render children()}
