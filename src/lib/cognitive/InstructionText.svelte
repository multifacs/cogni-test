<script lang="ts">
	import * as m from '$lib/paraglide/messages.js';
	let { text }: { text: string } = $props();
</script>

<p class="text-left leading-relaxed sm:text-xl">
	<strong>{m.task_word()}</strong><br />
	{text}
</p>
