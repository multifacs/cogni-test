<script lang="ts">
	import ResultMetrics from '$lib/components/charts/ResultMetrics.svelte';
	import { timeMetric } from '$lib/components/charts/result-metrics';
	import Chart from 'chart.js/auto';
	import annotationPlugin from 'chartjs-plugin-annotation';

	import { Colors, type ScriptableContext } from 'chart.js';
	Chart.register(Colors);
	Chart.register(annotationPlugin);

	import { translate } from '$lib/utils';
	import { onDestroy, onMount } from 'svelte';
	import { getCSSVar } from '$lib/utils';

	import type { CampimetryResult } from './types';
	import type { Result } from '$lib/components/charts/types';

	let {
		testType,
		results
	}: {
		testType: 'campimetry';
		results: CampimetryResult[];
	} = $props();

	const evalFunc = (ctx: ScriptableContext<'line'>) => {
		const result = ctx.raw as Result;
		return result.y == 0
			? getCSSVar('--color-green-500')
			: result.y > 0
				? getCSSVar('--color-red-400')
				: getCSSVar('--color-sky-400');
	};

	Chart.defaults.color = 'var(--main-text-color)';

	let canvas: HTMLCanvasElement = $state(Object());

	const stageNums: number[] = [2];

	function compareNumbers(a: number, b: number) {
		return a - b;
	}

	function getResults(testType: 'campimetry', results: CampimetryResult[]): Result[] {
		return results
			.filter((x) => x.stage == 2)
			.map((result) => {
				return {
					x: Math.round((result.attempt - 1) / 2) + 1,
					y: result.delta,
					stage: 2,
					isCorrect: false,
					raw: result
				};
			});
	}

	const avg = $derived(
		Math.round(((results.reduce((a, b) => a + b.time, 0) / results.length) * 2) / 1000)
	);

	const conceal = $derived(results.filter((row) => row.stage === 2));
	let parsedResults: Result[];

	onMount(() => {
		parsedResults = getResults(testType, results);
		console.log(parsedResults);

		new Chart(canvas, {
			type: 'line',
			data: {
				labels: parsedResults.map((el) => el.x).sort(compareNumbers),
				datasets: stageNums.map((stage) => {
					const data = parsedResults.filter((el) => el.stage == stage);
					return {
						label: translate(`stage ${stage}`),
						data,
						borderWidth: 1,
						pointBackgroundColor: evalFunc,
						pointRadius: 5,
						tension: 0.4
					};
				})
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
								const value = context[0].raw as Result;
								return `Цвет ${value.x}`;
							},
							label: function (context) {
								const value = context.raw as Result;
								return `Отклонение: ${value.y}`;
							}
						}
					},

					legend: {
						labels: {
							usePointStyle: true,
							generateLabels: (chart) => {
								const original =
									Chart.defaults.plugins.legend.labels.generateLabels(chart);
								console.log(
									Chart.defaults.plugins.legend.labels.generateLabels(chart)
								);
								const fontColor = original[0]['fontColor'];
								const strokeStyle = original[0]['strokeStyle'];
								const newLabels = [];
								// Добавляем вручную легенду для средней линии
								newLabels.push(
									{
										text: 'Недостаточно нажатий',
										fontColor,
										fillStyle: getCSSVar('--color-red-400'),
										strokeStyle,
										pointStyle: 'circle' as const,
										hidden: false,
										index: -1
									},
									{
										text: 'Точное совпадение',
										fontColor,
										fillStyle: getCSSVar('--color-green-500'),
										strokeStyle,
										pointStyle: 'circle' as const,
										hidden: false,
										index: -1
									},
									{
										text: 'Слишком много нажатий',
										fontColor,
										fillStyle: getCSSVar('--color-sky-400'),
										strokeStyle,
										pointStyle: 'circle' as const,
										hidden: false,
										index: -2
									}
								);

								return newLabels;
							}
						}
					}
				},
				scales: {
					x: {
						title: {
							display: true,
							text: 'Цвета'
						},
						ticks: {
							maxRotation: 0,
							callback: () => '■',
							color: (ctx) => {
								const color = (parsedResults[ctx.index].raw as CampimetryResult)
									.color;
								return getCSSVar(`--camp-${color}`);
							},
							font: {
								weight: 'bold'
							}
						}
					},
					y: {
						title: {
							display: true,
							text: 'Отклонение'
						}
					}
				}
			}
		});
	});
	onDestroy(() => {
		// console.log('destroy');
		// chart.destroy();
	});
</script>

<ResultMetrics
	metrics={[
		{
			label: 'Точные совпадения',
			value: `${conceal.filter((row) => row.delta === 0).length} из ${conceal.length}`
		},
		timeMetric(results.length ? avg : null, 'Среднее время на цвет', 'с')
	]}
/>
<canvas bind:this={canvas}></canvas>
