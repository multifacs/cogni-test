<script lang="ts">
	import { getLocale } from '$lib/paraglide/runtime.js';
</script>

{#if getLocale() === 'en'}
	<p class="sm:text-xl">
		<b>Task one</b><br />
		A dot appears on a board with a 5×5 grid. Memorize its position. When the dot disappears, wait
		a moment and tap where it was.<br />

		<b>Task two</b><br />
		Same thing, but the board is divided into 9 large zones (3×3 grid).<br />

		<b>Task three</b><br />
		The dot appears on a board without a grid. Tap where it was.<br />

		Correct hits and errors are counted.
	</p>
{:else}
	<p class="sm:text-xl">
		<b>Первое задание</b><br />
		На поле с сеткой 5×5 появляется точка. Запомните её положение. Когда точка исчезнет, подождите
		немного и нажмите туда, где она была.<br />

		<b>Второе задание</b><br />
		То же самое, но поле разделено на 9 крупных зон (сетка 3×3).<br />

		<b>Третье задание</b><br />
		Точка появляется на поле без сетки. Нажмите туда, где она была.<br />

		Подсчитываются верные попадания и ошибки.
	</p>
{/if}
