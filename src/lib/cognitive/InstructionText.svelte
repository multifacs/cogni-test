<script lang="ts">
	import * as m from '$lib/paraglide/messages.js';
	let { title, text }: { title?: string; text: string } = $props();
</script>

<h1>{title}</h1>
<p class="text-left leading-relaxed sm:text-xl">
	<strong>{m.task_word()}</strong><br />
	{text}
</p>
