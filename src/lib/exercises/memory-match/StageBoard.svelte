<script lang="ts">
	import { createEventDispatcher, onDestroy } from 'svelte';
	import type { CardModel, StageResult } from './types';
	let {
		rows,
		cols,
		cards,
		overlayUrl,
		stage,
		stageStartedAt,
		cardSizePxOverride = null,
		minCardPx = 56,
		maxCardPx = 160,
		gapPx = 8
	}: {
		rows: number;
		cols: number;
		cards: CardModel[];
		overlayUrl: string;
		stage: number;
		stageStartedAt: number;
		cardSizePxOverride?: number | null;
		minCardPx?: number;
		maxCardPx?: number;
		gapPx?: number;
	} = $props();
	const dispatch = createEventDispatcher<{ finished: StageResult }>();
	class Board {
		cards = $state<CardModel[]>([]);
		flips = $state(0);
		mistakes = $state(0);
		turns = 0;
		first: string | null = null;
		constructor(source: CardModel[]) {
			this.cards = source.map((c) => ({ ...c }));
		}
	}
	const board = $derived(new Board(cards));
	// Timer handles are not rendered.
	// eslint-disable-next-line svelte/prefer-svelte-reactivity
	const timers = new Set<ReturnType<typeof setTimeout>>();
	onDestroy(() => {
		for (const timer of timers) clearTimeout(timer);
	});
	function click(id: string) {
		const active = board;
		const card = active.cards.find((c) => c.id === id);
		if (!card || card.isOpen || card.isMatched) return;
		card.isOpen = true;
		active.flips++;
		if (active.first === null) {
			active.first = id;
			return;
		}
		const other = active.cards.find((c) => c.id === active.first)!;
		active.first = null;
		active.turns++;
		if (card.key === other.key) {
			card.isMatched = true;
			other.isMatched = true;
			if (active.cards.every((c) => c.isMatched)) {
				const endedAt = Date.now();
				dispatch('finished', {
					stage,
					rows,
					cols,
					cardsCount: rows * cols,
					pairsCount: (rows * cols) / 2,
					flipsCount: active.flips,
					mistakes: active.mistakes,
					startedAt: stageStartedAt,
					endedAt,
					durationMs: endedAt - stageStartedAt,
					efficiency: active.flips / (rows * cols),
					turnCount: active.turns,
					pairMetrics: [],
					avgPairEfficiency: null
				});
			}
		} else {
			active.mistakes++;
			const timer = setTimeout(() => {
				card.isOpen = false;
				other.isOpen = false;
				timers.delete(timer);
			}, 500);
			timers.add(timer);
		}
	}
</script>

<div
	class="grid w-full gap-(--gap) p-4"
	style:--gap={`${gapPx}px`}
	style:grid-template-columns={`repeat(${cols},minmax(0,1fr))`}
>
	{#each board.cards as card (card.id)}
		<button
			class="aspect-square w-full overflow-hidden rounded-xl border bg-white shadow"
			style:max-width={`${cardSizePxOverride ?? maxCardPx}px`}
			style:min-width={`min(100%,${minCardPx}px)`}
			onclick={() => click(card.id)}
			aria-label="card"
			aria-pressed={card.isOpen}
			disabled={card.isMatched}
		>
			<img
				class="h-full w-full object-contain p-1"
				src={card.isOpen || card.isMatched ? card.imgUrl : overlayUrl}
				alt=""
				draggable="false"
			/>
		</button>
	{/each}
</div>
