<script lang="ts">
	import { tick } from 'svelte';
	import type { SearchBoard } from './search';

	let {
		board,
		foundCells,
		canZoom,
		allDirections = false,
		disabled = false,
		onselect
	}: {
		board: Pick<SearchBoard, 'rows' | 'columns' | 'cells'>;
		foundCells: number[];
		canZoom: boolean;
		allDirections?: boolean;
		disabled?: boolean;
		onselect: (path: number[]) => void;
	} = $props();

	type Point = { x: number; y: number };
	const pointers = new Map<number, Point>();
	let viewport: HTMLDivElement;
	let grid: HTMLDivElement;
	let zoom = $state(1);
	let start = $state<number | null>(null);
	let end = $state<number | null>(null);
	let multiTouch = false;
	let gesture: {
		center: Point;
		distance: number;
		zoom: number;
		left: number;
		top: number;
	} | null = null;

	function pathBetween(from: number, to: number) {
		if (allDirections) {
			const row = Math.floor(to / board.columns) - Math.floor(from / board.columns);
			const column = (to % board.columns) - (from % board.columns);
			if (row && column && Math.abs(row) !== Math.abs(column)) return [];
			const stride = Math.sign(row) * board.columns + Math.sign(column);
			return Array.from(
				{ length: Math.max(Math.abs(row), Math.abs(column)) + 1 },
				(_, i) => from + i * stride
			);
		}
		if (to < from || Math.floor(from / board.columns) !== Math.floor(to / board.columns))
			return [];
		return Array.from({ length: to - from + 1 }, (_, index) => from + index);
	}

	const preview = $derived(
		disabled || start === null || end === null ? [] : pathBetween(start, end)
	);

	$effect(() => {
		if (disabled) void moveViewport(1, 0, 0);
	});

	function cellAt(event: PointerEvent): number | null {
		const bounds = viewport.getBoundingClientRect();
		const rect = grid.getBoundingClientRect();
		const x = event.clientX - rect.left;
		const y = event.clientY - rect.top;
		if (
			event.clientX < bounds.left ||
			event.clientX >= bounds.left + viewport.clientWidth ||
			event.clientY < bounds.top ||
			event.clientY >= bounds.top + viewport.clientHeight ||
			x < 0 ||
			y < 0 ||
			x >= rect.width ||
			y >= rect.height
		)
			return null;
		return (
			Math.floor((y / rect.height) * board.rows) * board.columns +
			Math.floor((x / rect.width) * board.columns)
		);
	}

	function fingerPositions() {
		const [first, second] = pointers.values();
		const bounds = viewport.getBoundingClientRect();
		return {
			center: {
				x: (first.x + second.x) / 2 - bounds.left,
				y: (first.y + second.y) / 2 - bounds.top
			},
			distance: Math.max(1, Math.hypot(first.x - second.x, first.y - second.y))
		};
	}

	function beginGesture() {
		gesture = {
			...fingerPositions(),
			zoom,
			left: viewport.scrollLeft,
			top: viewport.scrollTop
		};
	}

	function pointerDown(event: PointerEvent) {
		if (disabled || event.button !== 0) return;
		const cell = cellAt(event);
		if (cell === null && (event.pointerType !== 'touch' || pointers.size === 0)) return;
		pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
		viewport.setPointerCapture(event.pointerId);
		event.preventDefault();
		if (pointers.size === 1) {
			start = end = cell;
		} else if (pointers.size === 2) {
			multiTouch = true;
			start = end = null;
			if (canZoom) beginGesture();
		}
	}

	async function moveViewport(nextZoom: number, left: number, top: number) {
		zoom = nextZoom;
		await tick();
		if (viewport?.isConnected) {
			viewport.scrollLeft = left;
			viewport.scrollTop = top;
		}
	}

	function pointerMove(event: PointerEvent) {
		if (!pointers.has(event.pointerId)) return;
		pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
		if (gesture && pointers.size >= 2) {
			const { center, distance } = fingerPositions();
			const nextZoom = Math.min(
				2.5,
				Math.max(1, (gesture.zoom * distance) / gesture.distance)
			);
			const factor = nextZoom / gesture.zoom;
			void moveViewport(
				nextZoom,
				(gesture.left + gesture.center.x) * factor - center.x,
				(gesture.top + gesture.center.y) * factor - center.y
			);
		} else if (!multiTouch && start !== null) {
			const cell = cellAt(event);
			if (cell !== null && pathBetween(start, cell).length) end = cell;
		}
	}

	function release(event: PointerEvent, commit: boolean) {
		if (!pointers.delete(event.pointerId)) return;
		if (pointers.size < 2) gesture = null;
		else if (canZoom) beginGesture();
		if (pointers.size > 0) return;
		const last = commit && !disabled && !multiTouch ? cellAt(event) : null;
		if (start !== null && last !== null && start !== last) onselect(pathBetween(start, last));
		start = end = null;
		multiTouch = false;
	}

	function changeZoom(event: Event & { currentTarget: HTMLInputElement }) {
		const nextZoom = Number(event.currentTarget.value);
		const centerX = viewport.clientWidth / 2;
		const centerY = viewport.clientHeight / 2;
		const factor = nextZoom / zoom;
		void moveViewport(
			nextZoom,
			(viewport.scrollLeft + centerX) * factor - centerX,
			(viewport.scrollTop + centerY) * factor - centerY
		);
	}

	function keyboardSelect(event: MouseEvent, cell: number) {
		if (disabled || event.detail !== 0) return;
		if (start === null) {
			start = end = cell;
		} else {
			const path = pathBetween(start, cell);
			start = end = null;
			onselect(path);
		}
	}
</script>

{#if canZoom}
	<label class="flex flex-wrap items-center gap-2 text-sm">
		Масштаб
		<input
			type="range"
			min="1"
			max="2.5"
			step="any"
			value={zoom}
			{disabled}
			oninput={changeZoom}
		/>
		<span aria-hidden="true">{Math.round(zoom * 100)}%</span>
	</label>
	<p class="text-center text-sm">Двумя пальцами увеличивайте и перемещайте поле.</p>
{/if}

<!-- Pointer capture keeps drag selection working across adjacent buttons. -->
<div
	bind:this={viewport}
	data-word-search
	class="viewport overflow-auto rounded-lg ring-1 ring-slate-300"
	style:aspect-ratio={`${board.columns} / ${board.rows}`}
	role="group"
	aria-label="Буквенное поле"
	onpointerdown={pointerDown}
	onpointermove={pointerMove}
	onpointerup={(event) => release(event, true)}
	onpointercancel={(event) => release(event, false)}
	onlostpointercapture={(event) => release(event, false)}
>
	<div
		class="relative"
		style:width={`${zoom * 100}%`}
		style:aspect-ratio={`${board.columns} / ${board.rows}`}
	>
		<div
			bind:this={grid}
			class="absolute top-0 left-0 grid origin-top-left gap-px"
			style:width={`${100 / zoom}%`}
			style:aspect-ratio={`${board.columns} / ${board.rows}`}
			style:grid-template-columns={`repeat(${board.columns}, minmax(0, 1fr))`}
			style:grid-template-rows={`repeat(${board.rows}, minmax(0, 1fr))`}
			style:transform={`scale(${zoom})`}
		>
			{#each board.cells as value, id (id)}
				<button
					type="button"
					class={[
						'min-h-0 min-w-0 rounded-sm border text-center text-sm leading-none font-semibold select-none',
						preview.includes(id)
							? 'border-sky-600 bg-sky-200'
							: foundCells.includes(id)
								? 'border-green-500 bg-green-100'
								: 'border-slate-200 bg-white'
					]}
					aria-label={`${value}, клетка ${id + 1}`}
					data-selected={preview.includes(id)}
					data-found={foundCells.includes(id)}
					{disabled}
					onclick={(event) => keyboardSelect(event, id)}>{value}</button
				>
			{/each}
		</div>
	</div>
</div>

<style>
	.viewport {
		width: min(100%, 61dvh, 36rem);
		touch-action: none;
		overscroll-behavior: contain;
		scrollbar-width: thin;
	}
</style>
