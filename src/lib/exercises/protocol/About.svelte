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
	{#if page.params.slug === 'lexical_decision'}<p
			class="rounded-lg bg-amber-50 p-3 text-sm text-amber-900"
		>
			Используется временный словарь и непроверенные псевдослова. Результат сохраняется для
			тренировки и не включается в профиль.
		</p>{/if}
{/if}
