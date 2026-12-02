<script lang="ts">
	import { getLocale } from '$lib/paraglide/runtime.js';
</script>

{#if getLocale() === 'en'}
	<b>Task:</b>
	<p>
		Two numbers of different sizes appear on the screen. The background color tells you what
		exactly to compare.
	</p>

	<ul>
		<li>
			🟡 <b>Yellow</b> background — answer which number is <b>larger on screen</b> (by font size).
		</li>
		<li>🟢 <b>Green</b> background — answer which number is <b>larger in value</b>.</li>
	</ul>

	<ul>
		<li>
			Don't let the second feature confuse you: the visually larger number is not always the
			largest by value, and vice versa.
		</li>
		<li>
			No need to fear mistakes — <b>there are no lives</b>, the test lasts exactly
			<b>60 seconds</b>.
		</li>
		<li>A new pair of numbers appears right after each answer.</li>
		<li>Answer quickly.</li>
	</ul>
{:else}
	<b>Задание:</b>
	<p>
		На экране появляются два числа разного размера. Цвет фона подсказывает, что именно нужно
		сравнивать.
	</p>

	<ul>
		<li>
			🟡 <b>Жёлтый</b> фон — отвечайте, какое число <b>крупнее на экране</b> (по размеру шрифта).
		</li>
		<li>🟢 <b>Зелёный</b> фон — отвечайте, какое число <b>больше по значению</b>.</li>
	</ul>

	<ul>
		<li>
			Не дайте второму признаку вас запутать: крупное число не всегда самое большое по
			значению, и наоборот.
		</li>
		<li>Ошибок можно не бояться — <b>жизней нет</b>, тест длится ровно <b>60 секунд</b>.</li>
		<li>После каждого ответа сразу появляется новая пара чисел.</li>
		<li>Отвечайте быстро.</li>
	</ul>
{/if}
