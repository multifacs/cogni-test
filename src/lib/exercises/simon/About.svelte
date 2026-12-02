<script lang="ts">
	import { getLocale } from '$lib/paraglide/runtime.js';
</script>

{#if getLocale() === 'en'}
	<p class="sm:text-xl">
		<b>Task</b><br />
		A colored circle appears on the field. Respond with the arrow that matches its color: red — left,
		blue — right; in the third part, green up and yellow down are added. In the second part the circle
		appears on the left or on the right — respond by color, not by position.<br />

		<b>Complexity</b><br />
		Three parts are timed: 10, 30 and 60 seconds. Trials run continuously: the faster you answer,
		the more trials you complete. Between parts there is an instruction screen — the timer is paused
		then.<br />

		<b>Time</b><br />
		There is no separate limit per trial: a part ends when the overall timer runs out. You can answer
		with the on-screen arrows or the keyboard arrow keys.
	</p>
{:else}
	<p class="sm:text-xl">
		<b>Задание</b><br />
		На поле появляется цветной кружок. Отвечайте стрелкой, соответствующей его цвету: красный — влево,
		синий — вправо; в третьей части добавляются зелёный вверх и жёлтый вниз. Во второй части кружок
		появляется слева или справа — отвечайте по цвету, а не по месту.<br />

		<b>Сложность</b><br />
		Три части идут на время: 10, 30 и 60 секунд. Пробы идут непрерывно: чем быстрее отвечаете, тем
		больше проб успеете. Между частями есть экран инструкции — таймер в это время не идёт.<br />

		<b>Время</b><br />
		Отдельного лимита на пробу нет: часть заканчивается по общему таймеру. Отвечать можно стрелками
		на экране или стрелками клавиатуры.
	</p>
{/if}
