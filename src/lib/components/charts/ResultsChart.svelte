<script lang="ts">
	import Chart from 'chart.js/auto';
	import annotationPlugin from 'chartjs-plugin-annotation';

	import { Colors, type ScriptableContext } from 'chart.js';
	import * as m from '$lib/paraglide/messages.js';
	Chart.register(Colors);
	Chart.register(annotationPlugin);

	import type { Result } from './types';
	import { translate } from '../../utils/common';
	import { onDestroy, onMount } from 'svelte';
	import { getCSSVar } from '$lib/utils';
	import type { RegularResults, TestResultMap, TestType } from '$lib/tests/types';
	import type { StroopResult } from '$lib/tests/stroop/types';
	import type { MathResult } from '$lib/tests/math/types';
	import type { SwallowResult } from '$lib/tests/swallow/types';
	import type { MemoryResult } from '$lib/tests/memory/types';
	import type { MunsterbergResult } from '$lib/tests/munsterberg/types';
	import type { CampimetryResult } from '$lib/tests/campimetry/types';
	import type { NumericStroopResult } from '$lib/tests/numeric-stroop/types';

	let {
		testType,
		results
	}: {
		testType: keyof TestResultMap;
		results: RegularResults;
	} = $props();

	type EvalType = 'correctness' | 'value';
	type EvalFunction = (ctx: ScriptableContext<'line'>) => string;
	type EvalObject = {
		[key in EvalType]: EvalFunction;
	};
	const evalFuncs: EvalObject = {
		correctness: (ctx: ScriptableContext<'line'>) => {
			const result = ctx.raw as Result;
			return result.isCorrect ? getCSSVar('--color-green-500') : getCSSVar('--color-red-400');
		},
		value: (ctx: ScriptableContext<'line'>) => {
			const result = ctx.raw as Result;
			return result.y == 0
				? getCSSVar('--color-green-500')
				: result.y > 0
					? getCSSVar('--color-red-400')
					: getCSSVar('--color-sky-400');
		}
	};

	Chart.defaults.color = 'white';

	let canvas: HTMLCanvasElement = $state(Object());

	const maxStage = $derived.by(() => {
		const max = Math.max(...results.map((item) => ('stage' in item ? item.stage : 0)), 0);
		if (!max || max === 1) return 0;
		if (testType == 'campimetry') return 0;
		return max;
	});

	const stageNums = $derived.by(() => {
		if (!maxStage) return [0];
		return Array.from({ length: maxStage }, (_, i) => i + 1);
	});

	function compareNumbers(a: number, b: number) {
		return a - b;
	}

	function getResults(testType: TestType, results: RegularResults): Result[] {
		console.log(results);
		if (testType == 'stroop') {
			return (results as StroopResult[]).map((result) => {
				return {
					x: result.attempt + 1,
					y: result.time,
					stage: result.stage,
					isCorrect: result.isCorrect,
					raw: result
				};
			});
		}
		if (
			testType == 'math' ||
			testType == 'swallow' ||
			testType == 'memory' ||
			testType == 'numericStroop'
		) {
			return (
				results as MathResult[] | SwallowResult[] | MemoryResult[] | NumericStroopResult[]
			).map((result) => {
				return {
					x: result.attempt + 1,
					y: result.time,
					stage: 0,
					isCorrect: result.isCorrect,
					raw: result
				};
			});
		}
		if (testType == 'munsterberg') {
			return (results as MunsterbergResult[]).map((result) => {
				return {
					x: result.attempt + 1,
					y: result.time,
					stage: 0,
					isCorrect: result.guessed,
					raw: result
				};
			});
		}

		if (testType == 'campimetry') {
			return (results as CampimetryResult[])
				.filter((x) => x.stage == 2)
				.map((result) => {
					return {
						x: Math.round((result.attempt - 1) / 2) + 1,
						y: result.delta,
						stage: 0,
						isCorrect: false,
						raw: result
					};
				});
		}
		return [];
	}

	let avg = $state(0);
	let allTime = $state(0);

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
					allTime += data.reduce((a, b) => a + b.y, 0);
					return {
						label: translate(`stage ${stage}`),
						data,
						borderWidth: 1,
						pointBackgroundColor:
							testType == 'campimetry'
								? evalFuncs['value']
								: evalFuncs['correctness'],
						pointRadius: 5,
						tension: 0.4
					};
				})
			},
			options: {
				onHover: (event, chartElements) => {
					const target = event.native?.target;
					if (target instanceof HTMLElement) {
						target.style.cursor = chartElements.length ? 'pointer' : 'default';
					}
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
								const raw = value.raw;
								if (testType == 'math') {
									const mathResult = raw as MathResult;
									return `${mathResult.left} ${mathResult.sign} ${mathResult.right}`;
								}
								return m.chart_attempt_n({ n: String(value.x) });
							},
							afterTitle: (context) => {
								const value = context[0].raw as Result;
								const raw = value.raw;
								if (testType == 'math') {
									const mathResult = raw as MathResult;
									return mathResult.userAnswer ? m.rc_answer_yes() : m.rc_answer_no();
								}
								return '';
							},
							label: function (context) {
								const value = context.raw as Result;
								const isCorrect = value.isCorrect;
								const status = isCorrect ? m.rc_correct() : m.rc_incorrect();
								return m.rc_reaction({ value: value.y + ' ' + m.chart_unit_ms(), status });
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

		allTime = Math.round(allTime / 1000);
	});
	onDestroy(() => {
		// console.log('destroy');
		// chart.destroy();
	});
</script>

<p>{m.rc_total_time({ time: allTime })}</p>
<p>{m.rc_avg_time({ avg })}</p>
<canvas bind:this={canvas}></canvas>
