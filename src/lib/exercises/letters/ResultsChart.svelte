<script lang="ts">
	import Chart from 'chart.js/auto';
	import annotationPlugin from 'chartjs-plugin-annotation';

	import { Colors, type ScriptableContext } from 'chart.js';
	Chart.register(Colors);
	Chart.register(annotationPlugin);

	import { onDestroy, onMount } from 'svelte';
	import { getCSSVar } from '$lib/utils';
	import * as m from '$lib/paraglide/messages.js';
	import { formatMs, summary, type LettersTrialRow } from './results-adapter';

	type LettersResult = {
		x: number;
		y: number;
		target: string;
		submitted: string;
		isCorrect: boolean;
		letterCount: number;
		timeoutTriggered: boolean;
		elapsed: number;
		raw: LettersTrialRow;
	};

	let { trials }: { trials: LettersTrialRow[] } = $props();

	const pointColor = (ctx: ScriptableContext<'line'>) => {
		const result = ctx.raw as LettersResult | undefined;
		if (!result) return 'var(--main-text-color)';
		return result.isCorrect ? getCSSVar('--color-green-500') : getCSSVar('--color-red-400');
	};

	Chart.defaults.color = 'var(--main-text-color)';

	let canvas: HTMLCanvasElement = $state(Object());
	let chart = $state(Object());

	let avg = $state(0);

	function getResults(trials: LettersTrialRow[]): LettersResult[] {
		return trials.map((t, i) => ({
			x: i + 1,
			y: t.reactionTimeMs,
			target: t.target,
			submitted: t.submitted,
			isCorrect: t.isCorrect,
			letterCount: t.letterCount,
			timeoutTriggered: t.timeoutTriggered,
			elapsed: t.elapsed,
			raw: t
		}));
	}

	onMount(() => {
		const parsed = getResults(trials);
		const s = summary(trials);

		avg = s.averageResponseTimeMs;

		chart = new Chart(canvas, {
			type: 'line',
			data: {
				labels: parsed.map((r) => r.x),
				datasets: [
					{
						label: m.lt_chart_reaction_time(),
						data: parsed,
						borderWidth: 1,
						pointBackgroundColor: pointColor,
						pointRadius: 5,
						tension: 0.4
					}
				]
			},
			options: {
				onHover(event, chartElements, chart) {
					const target = event.native?.target as HTMLElement | undefined;
					(target ?? chart.canvas).style.cursor = chartElements.length
						? 'pointer'
						: 'default';
				},
				responsive: true,
				plugins: {
					tooltip: {
						callbacks: {
							title(context) {
								const value = context[0].raw as LettersResult;
								return m.lt_chart_round_n({ n: String(value.x) });
							},
							afterTitle(context) {
								const value = context[0].raw as LettersResult;
								return `${m.lt_letters_count({ count: String(value.letterCount) })} — ${value.isCorrect ? m.rc_correct() : m.status_error()}`;
							},
							beforeBody(context) {
								const value = context[0].raw as LettersResult;
								return [
									m.lt_chart_target_answer({
										target: value.target,
										answer: value.submitted
									})
								];
							},
							label(context) {
								const value = context.raw as LettersResult;
								const status = value.isCorrect ? m.rc_correct() : m.status_error();
								return m.rc_reaction({ value: formatMs(value.y), status });
							}
						}
					},
					legend: {
						labels: {
							usePointStyle: true,
							generateLabels(chart) {
								const original =
									Chart.defaults.plugins.legend.labels.generateLabels(chart);
								const fontColor = original[0]?.['fontColor'] ?? 'white';
								const strokeStyle = original[0]?.['strokeStyle'] ?? 'white';
								return [
									{
										text: m.rc_avg_reaction(),
										fontColor,
										fillStyle: 'rgba(255,99,132,0.4)',
										strokeStyle: 'rgba(255,99,132,1)',
										pointStyle: 'line' as const,
										lineDash: [6, 6],
										hidden: false,
										index: -1
									},
									{
										text: m.rc_correct(),
										fontColor,
										fillStyle: getCSSVar('--color-green-500'),
										strokeStyle,
										pointStyle: 'circle' as const,
										hidden: false,
										index: -2
									},
									{
										text: m.status_error(),
										fontColor,
										fillStyle: getCSSVar('--color-red-400'),
										strokeStyle,
										pointStyle: 'circle' as const,
										hidden: false,
										index: -3
									}
								];
							}
						}
					},
					annotation: {
						annotations: {
							averageLine: {
								type: 'line',
								yMin: avg,
								yMax: avg,
								borderColor: 'rgba(255,99,132,1)',
								borderWidth: 2,
								borderDash: [6, 6]
							}
						}
					}
				},
				scales: {
					x: {
						title: {
							display: true,
							text: m.lt_chart_trial()
						},
						ticks: {
							callback: (index) => {
								const point = parsed[Number(index)];
								return point ? String(point.target) : '';
							},
							color: (ctx) => {
								const r = parsed[ctx.index];
								if (!r) return 'white';
								const color = r.isCorrect ? '--color-green-500' : '--color-red-400';
								return getCSSVar(color);
							},
							font: {
								weight: 'bold'
							}
						}
					},
					y: {
						title: {
							display: true,
							text: m.chart_reaction_axis()
						}
					}
				}
			}
		});
	});

	onDestroy(() => {
		chart?.destroy?.();
	});
</script>

<div class="grid w-full gap-2 sm:w-4/5">
	<canvas bind:this={canvas}></canvas>
</div>
