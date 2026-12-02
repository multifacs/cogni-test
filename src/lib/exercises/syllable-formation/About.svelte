<script lang="ts">
	import { getLocale } from '$lib/paraglide/runtime.js';
</script>

{#if getLocale() === 'en'}
	<p class="sm:text-xl">
		<b>Task</b><br />
		This exercise trains associative memory. You will be shown pseudo-compounds made up of random
		syllables.<br />

		<b>How it works</b><br />
		You will be shown 5 pseudo-compounds one after another. For each of them, think of an association
		— an image, a picture or a situation that will help you remember the pair. Then, relying only
		on your associations, reconstruct each pair. The order of recall is random.<br />

		<b>Time</b><br />
		You have 2 minutes to think of each association, and another 2 minutes for each reconstruction.
		If the time runs out, the text you have entered will be saved and the next step will open.
	</p>
{:else}
	<p class="sm:text-xl">
		<b>Задание</b><br />
		Упражнение тренирует ассоциативную память. Вам будут показаны псевдословосочетания, составленные
		из случайных слогов.<br />

		<b>Ход</b><br />
		Вам будет последовательно показано 5 псевдословосочетаний. К каждому из них придумайте ассоциацию
		— образ, картинку или ситуацию, которая поможет запомнить сочетание. Затем, опираясь только на
		свои ассоциации, восстановите каждое сочетание. Порядок восстановления — случайный.<br />

		<b>Время</b><br />
		На придумывание каждой ассоциации даётся 2 минуты, и ещё 2 минуты — на каждое восстановление.
		Если время истечёт, введённый текст сохранится и откроется следующий шаг.
	</p>
{/if}
