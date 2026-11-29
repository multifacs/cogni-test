<script lang="ts">
	let { title, text }: { title?: string; text: string } = $props();
</script>

<h1>{title}</h1>
<p class="text-left leading-relaxed sm:text-xl">
	<strong>Задание</strong><br />
	{text}
</p>
