<script lang="ts">
	import { getLocale } from '$lib/paraglide/runtime.js';
</script>

{#if getLocale() === 'en'}
	<p>
		Choose figures, numbers, or emojis and the comparison step — 1, 2, or 3. Memorize the first
		stimuli, then compare each new one with the one that many steps back. The whole block lasts
		60 seconds.
	</p>
{:else}
	<p>
		Выберите фигуры, числа или эмодзи и шаг сравнения — 1, 2 или 3. Запомните первые стимулы,
		затем сравнивайте каждый новый с тем, который был столько шагов назад. На весь блок — 60
		секунд.
	</p>
{/if}
