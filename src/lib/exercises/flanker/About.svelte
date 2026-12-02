<script lang="ts">
	import { getLocale } from '$lib/paraglide/runtime.js';
</script>

{#if getLocale() === 'en'}
	<p>
		<b>Task:</b><br />Several arrows are shown in a row. Look only at the one in the center and
		press the direction it points. Ignore the others.
	</p>
{:else}
	<p>
		<b>Задание:</b><br />Показывают несколько стрелок в ряд. Смотрите только на ту, что по
		центру, и нажимайте, куда она показывает. На остальные не обращайте внимания.
	</p>
{/if}
