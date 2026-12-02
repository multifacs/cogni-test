<script lang="ts">
	import { getLocale } from '$lib/paraglide/runtime.js';
</script>

{#if getLocale() === 'en'}
	<b>Task:</b>
	<p>
		In the center of the screen a bird appears, facing up, down, left, or right. The circle
		around it may be blue or red.
	</p>

	<ul>
		<li>🔵 <b>Blue</b> circle — press where the bird is flying <b>to</b>.</li>
		<li>
			🔴 <b>Red</b> circle — press where it flew <b>from</b> (the opposite direction).
		</li>
	</ul>

	<ul>
		<li>You have <b>3</b> lives — you lose one for each mistake.</li>
		<li>Time — <b>60</b> seconds.</li>
		<li>Try to answer quickly and accurately.</li>
	</ul>
{:else}
	<b>Задание:</b>
	<p>
		В центре экрана появляется птица, повёрнутая вверх, вниз, влево или вправо. Круг вокруг неё
		может быть синим или красным.
	</p>

	<ul>
		<li>🔵 <b>Синий</b> круг — нажмите, <b>куда</b> летит птица.</li>
		<li>
			🔴<b>Красный</b> круг — нажмите, <b>откуда</b> она прилетела (противоположное направление).
		</li>
	</ul>

	<ul>
		<li>У вас <b>3</b> жизни — за каждую ошибку теряете одну.</li>
		<li>Время — <b>60</b> секунд.</li>
		<li>Старайтесь отвечать быстро и правильно.</li>
	</ul>
{/if}
