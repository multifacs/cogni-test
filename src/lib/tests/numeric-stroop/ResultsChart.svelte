<script lang="ts">
	import ResultMetrics from '$lib/components/charts/ResultMetrics.svelte';
	import { accuracyMetric, timeMetric } from '$lib/components/charts/result-metrics';
	import Chart from 'chart.js/auto';
	import annotationPlugin from 'chartjs-plugin-annotation';

	import { Colors, type ScriptableContext } from 'chart.js';
	Chart.register(Colors);
	Chart.register(annotationPlugin);

	import { onDestroy, onMount } from 'svelte';
	import { getCSSVar } from '$lib/utils';
	import * as m from '$lib/paraglide/messages.js';
	import type { NumericStroopResult } from './types';

	let {
		testType,
		results
	}: {
		testType: 'numericStroop';
		results: NumericStroopResult[];
	} = $props();

	type ChartPoint = {
		x: number;
		y: number;
		isCorrect: boolean;
		raw: NumericStroopResult;
	};

	const evalFunc = (ctx: ScriptableContext<'line'>) => {
		const result = ctx.raw as ChartPoint;
		return result.isCorrect ? getCSSVar('--color-green-500') : getCSSVar('--color-red-400');
	};

	Chart.defaults.color = 'var(--main-text-color)';

	let canvas: HTMLCanvasElement = $state(Object());

	let chart: Chart | undefined;

	let avg = $state(0);
	let stroopEffect = $state<number | null>(null);

	function average(numbers: number[]): number {
		if (numbers.length === 0) return 0;
		return Math.round(numbers.reduce((a, b) => a + b, 0) / numbers.length);
	}

	function getResults(testType: 'numericStroop', results: NumericStroopResult[]): ChartPoint[] {
		return results.map((result) => {
			return {
				x: result.attempt + 1,
				y: result.time,
				isCorrect: result.isCorrect,
				raw: result
			};
		});
	}

	onMount(() => {
		const parsedResults: ChartPoint[] = getResults(testType, results);

		avg = average(parsedResults.map((el) => el.y));
		const congruentTimes = parsedResults.filter((el) => el.raw.congruent).map((el) => el.y);
		const incongruentTimes = parsedResults.filter((el) => !el.raw.congruent).map((el) => el.y);
		stroopEffect =
			congruentTimes.length > 0 && incongruentTimes.length > 0
				? average(incongruentTimes) - average(congruentTimes)
				: null;

		chart = new Chart(canvas, {
			type: 'line',
			data: {
				labels: parsedResults.map((el) => el.x),
				datasets: [
					{
						label: m.nst_reaction_time(),
						data: parsedResults,
						borderWidth: 1,
						pointBackgroundColor: evalFunc,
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
							title: (context) => {
								const value = context[0].raw as ChartPoint;
								return m.chart_attempt_n({ n: String(value.x) });
							},
							label: function (context) {
								const value = context.raw as ChartPoint;
								const status = value.isCorrect ? m.rc_correct() : m.rc_incorrect();
								const rule =
									value.raw.background === 'yellow'
										? m.nst_by_size()
										: m.nst_by_value();
								return [
									m.rc_reaction({
										value: value.y + ' ' + m.chart_unit_ms(),
										status
									}),
									m.nst_rule({ rule })
								];
							}
						}
					},
					legend: {
						labels: {
							usePointStyle: true,
							generateLabels: (chart) => {
								const original =
									Chart.defaults.plugins.legend.labels.generateLabels(chart);
								const fontColor = original[0]['fontColor'];
								const strokeStyle = original[0]['strokeStyle'];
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
										text: m.rc_incorrect(),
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
							text: m.chart_attempts()
						},
						ticks: {
							maxRotation: 0,
							minRotation: 0,
							callback: (index) => {
								const pair = parsedResults[Number(index)]?.raw;
								return pair ? `${pair.leftValue} · ${pair.rightValue}` : '';
							},
							color: (ctx) => {
								const point = parsedResults[ctx.index];
								if (!point) return getCSSVar('--main-text-color');
								return getCSSVar(
									point.raw.congruent ? '--color-blue-500' : '--color-red-500'
								);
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
		chart?.destroy();
	});
</script>

<ResultMetrics
	metrics={[
		accuracyMetric(results.filter((row) => row.isCorrect).length, results.length),
		timeMetric(results.length ? avg : null)
	]}
/>
<canvas bind:this={canvas}></canvas>
