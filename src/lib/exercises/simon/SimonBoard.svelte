<script lang="ts">
	import { simonYellow } from './colors';
	import * as m from '$lib/paraglide/messages.js';
	import Button from '$lib/components/ui/Button.svelte';
	import ProgressBar from '$lib/components/ui/ProgressBar.svelte';
	import { stimulusFeedback } from '$lib/cognitive/interaction-feedback';
	import type { StreamStimulus } from '$lib/cognitive/stream';

	let {
		part,
		duration,
		remaining,
		stimulus,
		onstart,
		onanswer
	}: {
		part: number;
		duration: number;
		remaining: number;
		stimulus: StreamStimulus | null;
		onstart: () => void;
		onanswer: (answer: string) => void;
	} = $props();

	const buttons = [
		{
			arrow: '←',
			key: 'ArrowLeft',
			label: () => m.si_left_cap(),
			color: '#dc2626',
			cell: 'col-start-1 row-start-2'
		},
		{
			arrow: '→',
			key: 'ArrowRight',
			label: () => m.si_right_cap(),
			color: '#2563eb',
			cell: 'col-start-3 row-start-2'
		},
		{
			arrow: '↑',
			key: 'ArrowUp',
			label: () => m.si_up_cap(),
			color: '#16a34a',
			cell: 'col-start-2 row-start-1'
		},
		{
			arrow: '↓',
			key: 'ArrowDown',
			label: () => m.si_down_cap(),
			color: simonYellow,
			cell: 'col-start-2 row-start-3'
		}
	];
	const options = $derived(part === 3 ? buttons : buttons.slice(0, 2));
	const positions: Record<string, [number, number]> = {
		center: [50, 50],
		left: [27, 50],
		right: [73, 50],
		up: [50, 27],
		down: [50, 73]
	};

	function onKeydown(event: KeyboardEvent) {
		if (
			!stimulus ||
			event.repeat ||
			event.altKey ||
			event.ctrlKey ||
			event.metaKey ||
			event.shiftKey
		)
			return;
		const option = options.find((button) => button.key === event.key);
		if (!option) return;
		event.preventDefault();
		onanswer(option.arrow);
	}
</script>

<svelte:window onkeydown={onKeydown} />
<section
	class="mx-auto flex w-full max-w-md flex-col items-center gap-4 p-3 sm:p-5"
	aria-label={m.exercise_title_simon()}
>
	{#if stimulus}
		{@const [left, top] = positions[stimulus.position ?? 'center'] ?? positions.center}
		<div class="flex w-full items-center justify-between gap-2 text-sm text-slate-600">
			<span>{m.si_part_of({ n: part })}</span>
			<span>{m.si_by_circle_color()}</span>
		</div>
		<ProgressBar
			min={0}
			max={duration}
			progress={remaining}
			remainingSeconds={remaining / 1000}
		/>
		<div
			class="relative aspect-[4/3] w-full rounded-2xl border border-slate-200 bg-slate-50"
			aria-label={m.si_board_aria()}
		>
			<span
				class="absolute aspect-square w-[18%] min-w-10 -translate-x-1/2 -translate-y-1/2 rounded-full"
				style:left={`${left}%`}
				style:top={`${top}%`}
				style:background-color={stimulus.colorIndex === 3 ? simonYellow : stimulus.color}
				use:stimulusFeedback={Number(stimulus.historyIndex ?? 0) + 1}
				data-simon-stimulus
				data-position={stimulus.position}
			></span>
		</div>
		<div class={part === 3 ? 'grid grid-cols-3 gap-2' : 'grid w-full grid-cols-2 gap-3'}>
			{#each options as option (option.key)}
				<button
					type="button"
					class={`min-h-12 min-w-14 rounded-xl border border-slate-200 bg-white px-4 text-2xl font-bold text-slate-800 shadow-sm focus-visible:outline-2 focus-visible:outline-blue-600 active:bg-sky-100 ${part === 3 ? option.cell : ''}`}
					aria-label={option.label()}
					onclick={() => onanswer(option.arrow)}>{option.arrow}</button
				>
			{/each}
		</div>
	{:else}
		<h1 class="text-center text-xl font-semibold">{m.exercise_title_simon()}</h1>
		<p class="text-sm font-medium text-slate-600">
			{m.si_part_of_sec({ n: part, seconds: duration / 1000 })}
		</p>
		<p class="text-center">
			{part === 1 ? m.si_board_hint_1() : m.si_board_hint_2()}
		</p>
		<ul class="flex flex-wrap justify-center gap-2">
			{#each options as option (option.key)}
				<li
					class="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
				>
					<span class="size-4 rounded-full" style:background-color={option.color}
					></span>{option.label()}
					{option.arrow}
				</li>
			{/each}
		</ul>
		<Button color="green" onclick={onstart}>
			{part === 1 ? m.action_ready() : m.stroop_start_part()}
		</Button>
	{/if}
</section>
