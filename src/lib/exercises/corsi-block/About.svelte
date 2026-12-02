<script lang="ts">
	import { getLocale } from '$lib/paraglide/runtime.js';
</script>

{#if getLocale() === 'en'}
	<p class="sm:text-xl">
		<b>Task</b><br />
		On a board of nine squares, they light up one by one in a certain order. Memorize this sequence,
		and after the highlighting ends, repeat it by clicking the squares in the same order.<br />

		<b>Difficulty</b><br />
		The game starts with a sequence of three squares. A correct answer makes it one square longer;
		a mistake keeps the length the same, but the sequence will be new.<br />

		<b>Time</b><br />
		You have 15 seconds to repeat. The first wrong square ends the attempt. There are 9 attempts in
		total.
	</p>
{:else}
	<p class="sm:text-xl">
		<b>Задание</b><br />
		На поле из девяти квадратов они загораются по одному в определённом порядке. Запомните эту последовательность,
		а после окончания подсветки повторите её, нажимая на квадраты в том же порядке.<br />

		<b>Сложность</b><br />
		Игра начинается с последовательности из трёх квадратов. Верный ответ удлиняет её на один, ошибка
		— оставляет длину прежней, но последовательность будет новой.<br />

		<b>Время</b><br />
		На повторение даётся 15 секунд. Первый же неверный квадрат завершает попытку. Всего 9 попыток.
	</p>
{/if}
