<script lang="ts">
	import { getLocale } from '$lib/paraglide/runtime.js';
</script>

{#if getLocale() === 'en'}
	<p>
		<b>Task:</b><br />
		Smilies appear one after another. Quickly decide whether each smiley has changed or stayed the
		same.
	</p>
{:else}
	<p>
		<b>Задание:</b><br />
		Появляются смайлики один за другим. Нужно быстро сказать, изменился ли смайлик или остался таким
		же.
	</p>
{/if}
