<script lang="ts">
	import { getLocale } from '$lib/paraglide/runtime.js';
</script>

{#if getLocale() === 'en'}
	<p>
		<b>Task</b><br />
		3 difficulty levels: 3×4, 4×4, and 4×5 cards.<br />
		Open the cards, find the pairs, and memorize the layout. Match all the pairs in the shortest time
		possible!
	</p>
{:else}
	<p>
		<b>Задание:</b><br />
		3 уровня сложности: 3×4, 4×4 и 4×5 карточек.<br />
		Открывайте карточки, находите пары, запоминайте расположение. Соберите все пары за минимальное
		время!
	</p>
{/if}
