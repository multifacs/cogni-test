<script lang="ts">
	import ResultMetrics from '$lib/components/charts/ResultMetrics.svelte';
	import { accuracyMetric, timeMetric } from '$lib/components/charts/result-metrics';
	import Chart from 'chart.js/auto';
	import annotationPlugin from 'chartjs-plugin-annotation';

	import { Colors, type ScriptableContext } from 'chart.js';
	Chart.register(Colors);
	Chart.register(annotationPlugin);

	import { translate } from '../../utils/common';
	import { onDestroy, onMount } from 'svelte';
	import { getCSSVar } from '$lib/utils';
	import * as m from '$lib/paraglide/messages.js';
	import type { MathResult } from './types';
	import type { Result } from '$lib/components/charts/types';

	import '@fontsource/fira-code';

	let {
		testType,
		results
	}: {
		testType: 'math';
		results: MathResult[];
	} = $props();

	const evalFunc = (ctx: ScriptableContext<'line'>) => {
		const result = ctx.raw as Result;
		return result.isCorrect ? getCSSVar('--color-green-500') : getCSSVar('--color-red-400');
	};

	Chart.defaults.color = 'var(--main-text-color)';

	let canvas: HTMLCanvasElement = $state(Object());

	let stageNums: number[] = [0];

	function compareNumbers(a: number, b: number) {
		return a - b;
	}

	function getResults(testType: 'math', results: MathResult[]): Result[] {
		console.log(results);
		return results.map((result) => {
			return {
				x: result.attempt + 1,
				y: result.time,
				stage: 0,
				isCorrect: result.isCorrect,
				raw: result
			};
		});
	}

	let avg = $state(0);

	onMount(() => {
		const parsedResults = getResults(testType, results);
		console.log(parsedResults);
		avg = Math.round(
			parsedResults.reduce((accumulator, currentValue) => accumulator + currentValue.y, 0) /
				parsedResults.length
		);
		console.log(avg);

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
					// title: {
					// 	text: 'Результаты',
					// 	display: true
					// },
					tooltip: {
						callbacks: {
							title: (context) => {
								const value = context[0].raw as Result;
								const raw = value.raw as MathResult;
								return `${raw.left} ${raw.sign} ${raw.right}`;
							},
							afterTitle: (context) => {
								const value = context[0].raw as Result;
								const raw = value.raw as MathResult;
								return raw.userAnswer ? m.rc_answer_yes() : m.rc_answer_no();
							},
							label: function (context) {
								const value = context.raw as Result;
								const isCorrect = value.isCorrect;
								const status = isCorrect ? m.rc_correct() : m.rc_incorrect();
								return m.rc_reaction({
									value: value.y + ' ' + m.chart_unit_ms(),
									status
								});
							}
						},
						titleFont: {
							family: 'Fira Code'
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
										index: -1
									},
									{
										text: m.rc_incorrect(),
										fontColor,
										fillStyle: getCSSVar('--color-red-400'),
										strokeStyle,
										pointStyle: 'circle' as const,
										hidden: false,
										index: -2
									}
								);

								return newLabels;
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
								// label: {
								// 	display: true,
								// 	content: avg,
								// 	position: 'end'
								// }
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
							maxRotation: 45,
							minRotation: 0,
							callback: (idx) =>
								`${(parsedResults[idx as number].raw as MathResult).left}\uFEFF${(parsedResults[idx as number].raw as MathResult).sign}\uFEFF${(parsedResults[idx as number].raw as MathResult).right}`.replace(
									/-/g,
									'\u2043'
								),
							color: (ctx) => {
								const color = (parsedResults[ctx.index].raw as MathResult)
									.correctAnswer
									? '--color-green-500'
									: '--color-red-400';
								return getCSSVar(color);
							},
							font: {
								weight: 'bold',
								family: 'Fira Code'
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
		// console.log('destroy');
		// chart.destroy();
	});
</script>

<ResultMetrics
	metrics={[
		accuracyMetric(results.filter((row) => row.isCorrect).length, results.length),
		timeMetric(results.length ? avg : null)
	]}
/>
<canvas bind:this={canvas}></canvas>
