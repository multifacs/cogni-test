<script lang="ts">
	import { getLocale } from '$lib/paraglide/runtime.js';
</script>

{#if getLocale() === 'en'}
	<p class="sm:text-xl">
		<b>Task: </b><br />
		A numerical equality is shown on the screen.
		<b>Press the green button (YES) if it is correct, the red button (NO) if it is incorrect.</b
		>
	</p>
	<p class="sm:text-xl">
		There are 10 equalities in total; you have 3 seconds to judge each one.
	</p>
{:else}
	<p class="sm:text-xl">
		<b>Задание: </b><br />
		На экране отражено числовое равенство.
		<b
			>Необходимо нажать на зеленую кнопку (ДА), если оно верно, на красную кнопку (НЕТ) –
			если неверно.</b
		>
	</p>
	<p class="sm:text-xl">
		Всего предложено 10 числовых равенств, на определение правильности каждого дается 3 секунды.
	</p>
{/if}
