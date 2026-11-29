<script lang="ts">
	import InstructionText from '$lib/cognitive/InstructionText.svelte';
	import { page } from '$app/state';
	import { definitions, isProtocolType } from './config';

	const definition = $derived(
		isProtocolType(page.params.slug ?? '')
			? definitions[page.params.slug as keyof typeof definitions]
			: null
	);
</script>

{#if definition}
	<InstructionText title={definition.title} text={definition.instructions} />
{/if}
