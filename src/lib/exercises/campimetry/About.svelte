<script lang="ts">
	import { getLocale } from '$lib/paraglide/runtime.js';
</script>

{#if getLocale() === 'en'}
	<p class="sm:text-xl">
		<b>First task</b><br />
		A colored square and several small figures at the bottom are shown. Keep tapping “Reveal the figure”
		until you recognize the figure, then select it. This happens 10 times in total.<br />

		<b>Second task</b><br />
		A colored square with a figure inside is shown. Keep tapping “Hide the figure” until the figure
		disappears from view.
	</p>
{:else}
	<p class="sm:text-xl">
		<b>Первое задание</b><br />
		Показывается цветной квадрат и несколько фигурок внизу. Нажимайте «Проявить фигуру», пока не узнаете
		фигуру, затем выберите её. Всего 10 раз.<br />

		<b>Второе задание</b><br /> Показывается цветной квадрат с фигурой внутри. Нажимайте «Скрыть фигуру»,
		пока фигура не исчезнет из виду.
	</p>
{/if}
