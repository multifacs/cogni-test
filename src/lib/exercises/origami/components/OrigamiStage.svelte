<script lang="ts">
	import type { Line, OrigamiStep, Pt } from '../types';
	import * as m from '$lib/paraglide/messages.js';

	let {
		steps,
		onfinished,
		onreplay,
		stepMs = 1200,
		allowSkip = true,
		allowReplay = true
	}: {
		steps: OrigamiStep[];
		onfinished?: () => void;
		onreplay?: () => void;
		stepMs?: number;
		allowSkip?: boolean;
		allowReplay?: boolean;
	} = $props();

	let stepIndex = $state(0);
	let isFinished = $state(false);

	const currentStep = $derived(steps[stepIndex]);

	function skip() {
		if (!allowSkip || isFinished) return;
		stepIndex = steps.length - 1;
		isFinished = true;
		onfinished?.();
	}

	function replay() {
		if (!allowReplay) return;
		onreplay?.();
		stepIndex = 0;
		isFinished = steps.length <= 1;
		if (isFinished) onfinished?.();
	}

	function polyPoints(poly: Pt[]): string {
		return poly.map((v) => `${v.x.toFixed(2)},${v.y.toFixed(2)}`).join(' ');
	}

	/** ax + by + c = 0 → длинный отрезок через всю область просмотра. */
	function creaseSegment(line: Line): { x1: number; y1: number; x2: number; y2: number } {
		const px = -line.a * line.c;
		const py = -line.b * line.c;
		const dx = -line.b * 160;
		const dy = line.a * 160;
		return { x1: px - dx, y1: py - dy, x2: px + dx, y2: py + dy };
	}
</script>

<div
	class="flex w-full flex-col items-center gap-2"
	{@attach () => {
		const activeSteps = steps;
		stepIndex = 0;
		isFinished = false;
		const timer = setInterval(() => {
			if (isFinished || !activeSteps.length) return;
			if (stepIndex < activeSteps.length - 1) stepIndex++;
			else {
				isFinished = true;
				onfinished?.();
			}
		}, stepMs);
		return () => clearInterval(timer);
	}}
>
	<svg
		viewBox="-20 -20 140 140"
		class="aspect-square w-full max-w-64 rounded-xl border border-slate-200 bg-slate-50 sm:max-w-80"
		role="img"
		aria-label={m.or_stage_aria()}
	>
		{#if currentStep}
			<!-- Куски бумаги: полупрозрачные полигоны, перекрытия темнее (alpha-композитинг) -->
			{#each currentStep.pieces as piece (piece)}
				<polygon
					points={polyPoints(piece.poly)}
					fill="rgba(59, 130, 246, 0.22)"
					stroke="#3b82f6"
					stroke-width="0.8"
				/>
			{/each}

			<!-- Подсветка свежеперегнутых частей -->
			{#each currentStep.movedPolys ?? [] as poly, i (i)}
				<polygon
					points={polyPoints(poly)}
					fill="rgba(249, 115, 22, 0.28)"
					stroke="#f97316"
					stroke-width="1.2"
				/>
			{/each}

			<!-- Линия сгиба -->
			{#if currentStep.crease}
				{@const seg = creaseSegment(currentStep.crease)}
				<line
					x1={seg.x1}
					y1={seg.y1}
					x2={seg.x2}
					y2={seg.y2}
					stroke="#64748b"
					stroke-width="1"
					stroke-dasharray="4 3"
				/>
			{/if}

			<!-- Точки проколов -->
			{#each currentStep.dots as dot, i (i)}
				<circle
					cx={dot.x}
					cy={dot.y}
					r="2.5"
					fill="#dc2626"
					stroke={currentStep.kind === 'puncture' && i === currentStep.dots.length - 1
						? '#fff'
						: undefined}
					stroke-width="1.2"
				/>
			{/each}
		{/if}
	</svg>

	<div class="flex items-center gap-2 text-sm text-slate-600">
		<span class="tabular-nums" aria-live="polite">{stepIndex + 1} / {steps.length}</span>
		{#if allowSkip}
			<button
				type="button"
				class="rounded-full bg-white/70 px-3 py-1.5 ring-1 ring-slate-300/40 transition-colors hover:bg-white"
				onclick={skip}
				disabled={isFinished}
			>
				{m.or_skip()}
			</button>
		{/if}
		<button
			type="button"
			class="rounded-full bg-white/70 px-3 py-1.5 ring-1 ring-slate-300/40 transition-colors hover:bg-white"
			onclick={replay}
			disabled={!allowReplay}
		>
			{m.action_retry()}
		</button>
	</div>
</div>
