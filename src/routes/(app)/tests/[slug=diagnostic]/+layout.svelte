<script lang="ts">
	import { getContext, type Snippet } from 'svelte';
	import { trainerTestType } from '$lib/cognitive/versions';
	import { canonicalTestTitle, exerciseTitle } from '$lib/i18n/task-titles';
	import { m } from '$lib/paraglide/messages.js';

	let { data, children }: { data: { slug: string }; children: Snippet } = $props();
	const header = getContext<{ value: string }>('headerText');

	const title = $derived.by(() => {
		const testType = trainerTestType(data.slug);
		return testType
			? m.trainer_title_2_0({ title: canonicalTestTitle(testType) })
			: exerciseTitle(data.slug);
	});

	$effect(() => {
		if (header) header.value = title;
	});
</script>

{@render children()}
