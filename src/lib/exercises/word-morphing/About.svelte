<script lang="ts">
	import { getLocale } from '$lib/paraglide/runtime.js';
</script>

{#if getLocale() === 'en'}
	<p>
		<b>Task:</b><br />
		You are given a two-word phrase.<br />
		First replace the first word, then the second one. At the end, recall all the variants you got.
	</p>
{:else}
	<p>
		<b>Задание:</b><br />
		Дано словосочетание из двух слов.<br />
		Сначала замените первое слово, потом — второе. В конце вспомните все варианты, которые у вас вышли.
	</p>
{/if}
