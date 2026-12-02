<script lang="ts">
	import { getLocale } from '$lib/paraglide/runtime.js';
</script>

{#if getLocale() === 'en'}
	<b class="sm:text-xl">Task:</b>

	<p class="sm:text-xl">
		A word appears on the screen, with colored squares below.<br />
		<b>Your task is to choose the correct square</b>.
	</p>
{:else}
	<b class="sm:text-xl">Задание:</b>

	<p class="sm:text-xl">
		На экране появляется слово, а внизу — квадратики разных цветов.<br />
		<b>Ваша задача — выбрать правильный квадратик</b>.
	</p>
{/if}
