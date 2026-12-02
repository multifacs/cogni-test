<script lang="ts">
	import { getLocale } from '$lib/paraglide/runtime.js';
</script>

{#if getLocale() === 'en'}
	<p>
		<b>Task</b><br />
		There is a square sheet of paper in front of you. The animation shows how it is folded in one
		or two layers, and then the resulting stack is pierced with a needle. Visualize where the holes
		will end up when the sheet is unfolded, and choose the correct option out of the four offered.
	</p>
	<p>
		On the hard level, there are two piercings. The first is made after one or two folds, the
		second — after the following fold. Answer accuracy and thinking time are both assessed.
	</p>
{:else}
	<p>
		<b>Задание:</b><br />
		Перед вами квадратный лист бумаги. В анимации показано, как его сгибают в один или два слоя, затем
		полученную стопку прокалывают иглой. Восстановите в уме, где окажутся дырки, когда лист развернут,
		и выберите правильный вариант из четырёх предложенных.
	</p>
	<p>
		На сложном уровне два прокола. Первый делается после одного или двух сгибов, второй — после
		следующего сгиба. Оцениваются точность ответов и время на их обдумывание.
	</p>
{/if}
