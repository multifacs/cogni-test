<script lang="ts">
	import { getLocale } from '$lib/paraglide/runtime.js';
</script>

{#if getLocale() === 'en'}
	<p class="sm:text-xl">
		<b>First task</b><br />
		A colored square is shown with several shapes at the bottom. Press “Reveal the shape” until you
		recognize the shape, then select it. 10 times in total.
	</p>
	<p class="sm:text-xl">
		<b>Second task</b><br /> A colored square with a shape inside is shown. Press “Hide the shape”
		until the shape disappears from view.
	</p>
{:else}
	<p class="sm:text-xl">
		<b>Первое задание</b><br />
		Показывается цветной квадрат и несколько фигурок внизу. Нажимайте «Проявить фигуру», пока не узнаете
		фигуру, затем выберите её. Всего 10 раз.
	</p>
	<p class="sm:text-xl">
		<b>Второе задание</b><br /> Показывается цветной квадрат с фигурой внутри. Нажимайте «Скрыть фигуру»,
		пока фигура не исчезнет из виду.
	</p>
{/if}
