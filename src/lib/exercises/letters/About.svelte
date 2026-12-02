<script lang="ts">
	import { getLocale } from '$lib/paraglide/runtime.js';
</script>

{#if getLocale() === 'en'}
	<p>
		<b>Task:</b><br />Memorize the letters in the correct order. The sequence gets longer each
		time.
	</p>
{:else}
	<p>
		<b>Задание:</b><br />Запоминайте буквы в правильном порядке. С каждым разом
		последовательность становится длиннее.
	</p>
{/if}
