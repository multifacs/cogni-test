<script lang="ts">
	import NativePlayground from './NativePlayground.svelte';
	import type { StreamPayload } from './stream';
	let {
		data,
		gameEnd,
		sendResults
	}: {
		data: { slug: string; [key: string]: unknown };
		gameEnd: () => void;
		sendResults: (p: StreamPayload) => void | Promise<void>;
	} = $props();
</script>

<NativePlayground {data} {gameEnd} {sendResults} section="tests" />
