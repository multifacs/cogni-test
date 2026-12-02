<script lang="ts">
	import { getLocale } from '$lib/paraglide/runtime.js';
</script>

{#if getLocale() === 'en'}
	<p class="sm:text-xl">
		<b>Task: </b><br />
		First you will be shown 6 words — memorize them. Then other words will be shown one at a time.
		Your task is to answer whether the word was in the first list or not.
	</p>
	<p>10 words to check in total.</p>
{:else}
	<p class="sm:text-xl">
		<b>Задание: </b><br />
		Сначала вам покажут 6 слов — их нужно запомнить. Потом будут показывать другие слова по одному.
		Ваша задача — отвечать, было это слово в первом списке или нет.
	</p>
	<p>Всего нужно проверить 10 слов.</p>
{/if}
