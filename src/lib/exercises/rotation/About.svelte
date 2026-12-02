<script lang="ts">
	import { getLocale } from '$lib/paraglide/runtime.js';
</script>

{#if getLocale() === 'en'}
	<p>
		Given the front and right views, choose the 3D figure that matches them after rotation.
		There are 10 tasks of three difficulty levels. Each task allows up to 30 seconds.
	</p>
{:else}
	<p>
		По видам спереди и справа выберите объёмную фигуру, которая им соответствует после поворота.
		Всего 10 заданий трёх уровней сложности. На каждое задание — до 30 секунд.
	</p>
{/if}
