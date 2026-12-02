<script lang="ts">
	import { getLocale } from '$lib/paraglide/runtime.js';
</script>

{#if getLocale() === 'en'}
	<p>
		Memorize a row of numbers. After the countdown, choose positions and enter the numbers in
		the same order. After a fully correct answer, the next row will contain one more number.
	</p>
{:else}
	<p>
		Запомните ряд чисел. После отсчёта выбирайте позиции и вводите числа в том же порядке. После
		полностью верного ответа в следующем ряду будет на одно число больше.
	</p>
{/if}
