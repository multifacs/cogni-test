<script module lang="ts">
	export type TrialPoint = {
		x: number;
		y: number | null;
		correct?: boolean;
		description?: string;
		stimulus?: string;
		swatches?: string[];
		color?: string;
		swatch?: string;
	};

	const correctColor = '#22c55e';
	const lineColor = '#3b82f6';
	const referenceColor = '#f43f5e';
</script>

<script lang="ts">
	import { localeTag } from '$lib/i18n/format';
	import * as m from '$lib/paraglide/messages.js';
	import Chart from 'chart.js/auto';
	import annotationPlugin from 'chartjs-plugin-annotation';

	Chart.register(annotationPlugin);

	let {
		points,
		label,
		yLabel = m.chart_reaction_axis(),
		unit = m.chart_unit_ms(),
		reference,
		beginAtZero = true,
		padZero = false,
		integerYTicks = false,
		spanGaps = true,
		statusLabels = { correct: m.rc_correct(), error: m.status_error() },
		showLegend = true,
		errorColor = '#f87171'
	}: {
		points: TrialPoint[];
		label: string;
		yLabel?: string;
		unit?: string;
		reference?: { value: number; label: string };
		beginAtZero?: boolean;
		padZero?: boolean;
		integerYTicks?: boolean;
		spanGaps?: boolean;
		statusLabels?: { correct: string; error: string };
		showLegend?: boolean;
		errorColor?: string;
	} = $props();

	let canvas = $state<HTMLCanvasElement>();
	const showCorrectness = $derived(points.some((point) => point.correct !== undefined));

	$effect(() => {
		if (!canvas) return;
		const stimulusAxis = points.some(
			(point) => point.stimulus || point.swatch || point.swatches?.length
		);
		const getSwatches = (point: TrialPoint) =>
			point.swatches ?? (point.swatch ? [point.swatch] : []);

		const styles = getComputedStyle(canvas);
		function drawSwatches(
			ctx: CanvasRenderingContext2D,
			colors: string[],
			center: number,
			top: number
		) {
			const start = center - (colors.length * 15 - 3) / 2;
			ctx.strokeStyle = '#94a3b8';
			colors.forEach((color, i) => {
				ctx.fillStyle = color.startsWith('--')
					? styles.getPropertyValue(color).trim() || '#94a3b8'
					: color;
				ctx.fillRect(start + i * 15, top, 12, 12);
				ctx.strokeRect(start + i * 15, top, 12, 12);
			});
			ctx.fillStyle = '#475569';
		}
		const values = points.flatMap(({ y }) => (y !== null && Number.isFinite(y) ? [y] : []));
		const lowest = Math.min(0, ...values);
		const highest = Math.max(0, ...values);
		const padding = Math.max(1, (highest - lowest) * 0.08);
		const chart = new Chart(canvas, {
			type: 'line',
			plugins: [
				{
					id: 'trial-stimuli',
					afterDraw({ ctx, scales, chartArea }) {
						if (!stimulusAxis) return;
						ctx.save();
						ctx.font = '11px sans-serif';
						ctx.textAlign = 'center';
						ctx.fillStyle = '#475569';
						const available = chartArea.right - chartArea.left;
						const step = Math.max(
							1,
							Math.ceil(
								points.length /
									Math.max(
										1,
										Math.floor(
											available /
												(points.every(
													(point) => getSwatches(point).length === 1
												)
													? 20
													: 52)
										)
									)
							)
						);
						for (const [index, point] of points.entries()) {
							if (index % step !== 0) continue;
							const x = scales.x.getPixelForValue(point.x);
							const top = scales.x.bottom + 6;
							const swatches = getSwatches(point);
							if (swatches.length) drawSwatches(ctx, swatches, x, top);
							else {
								const text = point.stimulus ?? String(point.x);
								ctx.fillText(
									text.length > 12 ? text.slice(0, 11) + '…' : text,
									x,
									top + 10,
									49
								);
							}
						}
						ctx.restore();
					},
					afterTooltipDraw({ ctx }, { tooltip }) {
						const point = tooltip.dataPoints?.[0]?.raw as TrialPoint | undefined;
						const swatches = point ? getSwatches(point) : [];
						if (!swatches.length) return;
						ctx.save();
						drawSwatches(
							ctx,
							swatches,
							tooltip.x + tooltip.width / 2,
							tooltip.y + tooltip.height - 20
						);
						ctx.restore();
					}
				}
			],
			data: {
				datasets: [
					{
						data: points.map((point) => ({ ...point })),
						borderColor: lineColor,
						borderWidth: 1,
						pointBackgroundColor: points.map(
							(point) =>
								point.color ??
								(point.correct === undefined
									? lineColor
									: point.correct
										? correctColor
										: errorColor)
						),
						pointBorderWidth: 0,
						pointRadius: 5,
						pointHitRadius: 12,
						tension: 0.4,
						cubicInterpolationMode: 'monotone',
						showLine: true,
						spanGaps
					}
				]
			},
			options: {
				color: '#475569',
				responsive: true,
				maintainAspectRatio: false,
				layout: { padding: { bottom: stimulusAxis ? 22 : 0 } },
				scales: {
					x: {
						type: 'linear',
						offset: stimulusAxis,
						min: stimulusAxis ? points[0]?.x - 0.5 : undefined,
						max: stimulusAxis ? points.at(-1)!.x + 0.5 : undefined,
						title: { display: !stimulusAxis, text: m.chart_attempts() },
						ticks: { display: !stimulusAxis, precision: 0, maxTicksLimit: 12 }
					},
					y: {
						beginAtZero,
						suggestedMin: padZero ? lowest - padding : undefined,
						suggestedMax: padZero ? highest + padding : undefined,
						ticks: integerYTicks ? { precision: 0 } : undefined,
						title: { display: true, text: yLabel }
					}
				},
				plugins: {
					legend: { display: false },
					annotation: {
						annotations: reference
							? {
									reference: {
										type: 'line',
										yMin: reference.value,
										yMax: reference.value,
										borderColor: referenceColor,
										borderDash: [6, 6],
										borderWidth: 2
									}
								}
							: {}
					},
					tooltip: {
						callbacks: {
							title: ([item]) => {
								const point = item.raw as TrialPoint;
								return (
									point.stimulus ??
									(getSwatches(point).length ? '' : m.chart_attempt_n({ n: String(point.x) }))
								);
							},
							footer: ([item]) => {
								const colors = getSwatches(item.raw as TrialPoint);
								return colors.length ? ' '.repeat(colors.length * 7) : '';
							},
							afterTitle: ([item]) => (item.raw as TrialPoint).description ?? '',
							label: (item) => {
								const { y, correct } = item.raw as TrialPoint;
								const value = y?.toLocaleString(localeTag(), {
									maximumFractionDigits: 3
								});
								const status =
									correct === undefined
										? ''
										: ` · ${correct ? statusLabels.correct : statusLabels.error}`;
								return `${value}${unit ? ` ${unit}` : ''}${status}`;
							}
						}
					}
				}
			}
		});
		return () => chart.destroy();
	});
</script>

{#if points.length > 0}
	<figure class="w-full min-w-0 space-y-2">
		{#if showLegend && (reference || showCorrectness)}
			<figcaption
				class="flex flex-wrap justify-center gap-x-4 gap-y-1 text-sm text-slate-600"
			>
				{#if reference}
					<span class="inline-flex items-center gap-2">
						<span
							class="w-5 border-t-2 border-dashed"
							style:border-color={referenceColor}
						></span>
						{reference.label}
					</span>
				{/if}
				{#if showCorrectness}
					<span class="inline-flex items-center gap-2">
						<span class="size-2.5 rounded-full" style:background-color={correctColor}
						></span>{statusLabels.correct}
					</span>
					<span class="inline-flex items-center gap-2">
						<span class="size-2.5 rounded-full" style:background-color={errorColor}
						></span>{statusLabels.error}
					</span>
				{/if}
			</figcaption>
		{/if}
		<div class="relative h-56 w-full sm:h-72" role="img" aria-label={label}>
			<canvas bind:this={canvas} aria-hidden="true"></canvas>
		</div>
	</figure>
{/if}
