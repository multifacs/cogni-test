<script lang="ts">
	import ProgressBar from '$lib/components/ui/ProgressBar.svelte';

	let { deadline, now, limitMs }: { deadline: number; now: number; limitMs: number } = $props();
	const remainingMs = $derived(Math.max(0, deadline - now));
</script>

<ProgressBar min={0} max={limitMs} progress={remainingMs} remainingSeconds={remainingMs / 1000} />
