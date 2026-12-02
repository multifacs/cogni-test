<script lang="ts">
	import ProgressBar from '$lib/components/ui/ProgressBar.svelte';
	import { stimulusFeedback } from './interaction-feedback';
	import { stroopColors } from './stroop-colors';
	import * as m from '$lib/paraglide/messages.js';

	let {
		word,
		color,
		instruction,
		stimulusNumber,
		duration,
		progress,
		remainingSeconds,
		onanswer
	}: {
		word: string;
		color: string;
		instruction: string;
		stimulusNumber: number | null;
		duration: number;
		progress: number;
		remainingSeconds: number;
		onanswer: (choice: (typeof stroopColors)[number]) => void;
	} = $props();
</script>

<section class="mx-auto flex w-full max-w-lg flex-col items-center gap-3 px-3 py-4">
	<ProgressBar min={0} max={duration} {progress} {remainingSeconds} />
	<p class="text-center text-sm opacity-75 sm:text-base">{instruction}</p>

	{#if stimulusNumber !== null}
		<div class="flex w-full justify-between gap-3 text-sm tabular-nums">
			<p>{m.stimulus_n({ n: stimulusNumber })}</p>
		</div>
	{/if}


	<div class="choices-grid" data-stroop-colors>
		<div
			use:stimulusFeedback={stimulusNumber ?? 0}
			class="col-span-2 flex items-center justify-center rounded-2xl border-2 border-(--input-bg-color) bg-white px-4 py-3"
		>
			<h1 class="word text-center font-bold" style:color>{word}</h1>
		</div>
		{#each stroopColors as choice (choice.color)}
			<button
				type="button"
				class="aspect-square w-full cursor-pointer rounded-2xl shadow-md hover:shadow-lg disabled:cursor-default"
				style:background-color={choice.color}
				aria-label={choice.name}
				disabled={stimulusNumber === null}
				onclick={() => onanswer(choice)}
			></button>
		{/each}
	</div>
</section>

<style>
	.choices-grid {
		display: grid;
		grid-template-columns: repeat(2, min(6.5rem, max(3rem, 12dvh), calc((100vw - 3rem) / 2)));
		gap: 0.75rem;
	}

	.word {
		font-size: clamp(1.25rem, 4vh, 2rem);
		text-shadow:
			0 0 2px rgb(0 0 0 / 35%),
			0 0 1px rgb(0 0 0 / 50%);
	}
</style>
