<script lang="ts">
	import NBackStreamGame from './NBackStreamGame.svelte';
	import type { Domain, NBackTrialRow } from './types';

	let {
		gameEnd,
		sendResults,
		data
	}: {
		gameEnd: () => void;
		sendResults: (results: NBackTrialRow[]) => void;
		data?: { nbackDailyDomain?: Domain };
	} = $props();
</script>

<NBackStreamGame {gameEnd} {sendResults} dailyDomain={data?.nbackDailyDomain} />
