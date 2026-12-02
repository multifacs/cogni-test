<script lang="ts">
	import { stimulusFeedback } from '$lib/cognitive/interaction-feedback';
	import ProgressBar from '$lib/components/ui/ProgressBar.svelte';
	import Button from './components/Button.svelte';
	import type { Background, Direction } from './types';
	import * as m from '$lib/paraglide/messages.js';

	let {
		background,
		direction,
		stimulusNumber,
		duration,
		progress,
		remainingSeconds,
		lives,
		disabled = false,
		onanswer
	}: {
		background: Background;
		direction: Direction;
		stimulusNumber: number;
		duration: number;
		progress: number;
		remainingSeconds: number;
		lives?: number;
		disabled?: boolean;
		onanswer: (direction: Direction) => void;
	} = $props();

	const rotation: Record<Direction, string> = {
		up: 'rotate-none',
		right: 'rotate-90',
		down: 'rotate-180',
		left: '-rotate-90'
	};
</script>

{#if lives !== undefined}
	<div
		class="flex justify-center gap-1.5 text-2xl"
		aria-label={m.sw_lives_aria({ n: String(lives) })}
	>
		{#each { length: lives } as _, i (i)}<span>❤️</span>{/each}
	</div>
{/if}
{#if !disabled}
	<ProgressBar min={0} max={duration} {progress} {remainingSeconds} />
	<h2 class="text-center">
		{background === 'blue' ? m.sw_title_to() : m.sw_title_from()}
	</h2>
{:else}
	<h1 class="text-center">{m.game_end()}</h1>
{/if}

<div
	class="bird-wrapper flex h-40 w-40 items-center justify-center rounded-full"
	style:background-color={background}
	use:stimulusFeedback={stimulusNumber}
>
	<img
		src="/tests/swallow.svg"
		alt={m.sw_alt()}
		class={`bird-img h-24 w-24 ${rotation[direction]} transition-all duration-200`}
	/>
</div>

<div class="controls grid grid-cols-3 grid-rows-2 gap-4">
	<div></div>
	<Button {disabled} onclick={() => onanswer('up')}>▲</Button>
	<div></div>
	<Button {disabled} onclick={() => onanswer('left')}>◄</Button>
	<Button {disabled} onclick={() => onanswer('down')}>▼</Button>
	<Button {disabled} onclick={() => onanswer('right')}>►</Button>
</div>
