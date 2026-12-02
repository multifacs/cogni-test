<script lang="ts">
	import { getLocale } from '$lib/paraglide/runtime.js';
</script>

{#if getLocale() === 'en'}
	<p>
		<b>Task:</b><br />Memorize the pictures, then answer questions about what you saw. Attention
		to detail will help you succeed!
	</p>
{:else}
	<p>
		<b>Задание:</b><br />Запоминайте картинки, затем отвечайте на вопросы о том, что видели.
		Внимание к деталям поможет вам справиться!
	</p>
{/if}
