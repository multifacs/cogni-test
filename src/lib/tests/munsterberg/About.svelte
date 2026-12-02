<script lang="ts">
	import { getLocale } from '$lib/paraglide/runtime.js';
</script>

{#if getLocale() === 'en'}
	<p class="sm:text-xl">
		<b>Task: </b><br />
		A letter matrix is displayed for 1 minute on the large screen.
		<b>You need to find words in it horizontally, from left to right.</b> On the phone screen, tap
		each word you find.
	</p>
{:else}
	<p class="sm:text-xl">
		<b>Задание: </b><br />
		На большом экране в течение 1 минуты отображается матрица из букв.
		<b>В ней необходимо по горизонтали слева направо находить слова.</b> На экране телефона каждое
		найденное слово нужно выделить.
	</p>
{/if}
