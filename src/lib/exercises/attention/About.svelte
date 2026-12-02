<script lang="ts">
	import { getLocale } from '$lib/paraglide/runtime.js';
</script>

{#if getLocale() === 'en'}
	<p>
		<b>Task:</b><br />
		Find the target numbers among many others. Speed and accuracy both matter.
	</p>
{:else}
	<p>
		<b>Задание:</b><br />
		Найдите нужные числа среди множества других. Важно — быстро и без ошибок.
	</p>
{/if}
