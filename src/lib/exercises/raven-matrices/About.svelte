<script lang="ts">
	import { getLocale } from '$lib/paraglide/runtime.js';
</script>

{#if getLocale() === 'en'}
	<p>
		<b>Task</b><br />
		In each picture, one cell is empty. Look at the other cells, work out the rule, and choose the
		correct option from those offered.
	</p>
{:else}
	<p>
		<b>Задание:</b><br />
		В каждой картинке одна ячейка пустая. Посмотрите на остальные ячейки, поймите правило и выберите
		правильный вариант из предложенных.
	</p>
{/if}
