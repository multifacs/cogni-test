<script lang="ts">
	import Chart from 'chart.js/auto';
	import annotationPlugin from 'chartjs-plugin-annotation';

	import { Colors, type ScriptableContext } from 'chart.js';
	Chart.register(Colors);
	Chart.register(annotationPlugin);

	import { onDestroy, onMount } from 'svelte';
	import { getCSSVar } from '$lib/utils';
	import * as m from '$lib/paraglide/messages.js';
	import { formatMs, summary, type PicturesTrialRow } from './results-adapter';

	type PicturesResult = {
		x: number;
		y: number;
		questionKind: string;
		answer: string | null;
		isCorrect: boolean | null;
		scored: boolean;
		raw: PicturesTrialRow;
	};

	let { questions }: { questions: PicturesTrialRow[] } = $props();

	const kindText = (kind: string) =>
		kind === 'binary'
			? m.pic_kind_binary()
			: kind === 'choice'
				? m.pic_kind_choice()
				: kind === 'observe'
					? m.pic_kind_observe()
					: kind;

	const pointColor = (ctx: ScriptableContext<'line'>) => {
		const result = ctx.raw as PicturesResult | undefined;
		if (!result) return 'var(--main-text-color)';
		if (result.isCorrect === null) return getCSSVar('--color-gray-400');
		return result.isCorrect ? getCSSVar('--color-green-500') : getCSSVar('--color-red-400');
	};

	Chart.defaults.color = 'var(--main-text-color)';

	let canvas: HTMLCanvasElement = $state(Object());
	let chart = $state(Object());

	let avg = $state(0);

	function getResults(trials: PicturesTrialRow[]): PicturesResult[] {
		return trials.map((t, i) => ({
			x: i + 1,
			y: t.reactionTimeMs,
			questionKind: t.questionKind,
			answer: t.answer,
			isCorrect: t.isCorrect,
			scored: t.scored,
			raw: t
		}));
	}

	onMount(() => {
		const parsed = getResults(questions);
		const s = summary(questions);

		avg = s.averageResponseTimeMs;

		chart = new Chart(canvas, {
			type: 'line',
			data: {
				labels: parsed.map((r) => r.x),
				datasets: [
					{
						label: m.pic_chart_reaction_time(),
						data: parsed,
						borderWidth: 1,
						pointBackgroundColor: pointColor,
						pointRadius: 5,
						tension: 0.4
					}
				]
			},
			options: {
				onHover(event, chartElements) {
					const target = event.native?.target as HTMLElement | null;
					if (target) {
						target.style.cursor = chartElements.length ? 'pointer' : 'default';
					}
				},
				responsive: true,
				plugins: {
					tooltip: {
						callbacks: {
							title(context) {
								const value = context[0].raw as PicturesResult;
								return m.pic_chart_question_kind({
									n: String(value.x),
									kind: kindText(value.questionKind)
								});
							},
							afterTitle(context) {
								const value = context[0].raw as PicturesResult;
								return value.scored
									? value.isCorrect
										? m.rc_correct()
										: m.status_error()
									: m.pic_not_scored();
							},
							beforeBody(context) {
								const value = context[0].raw as PicturesResult;
								return [
									m.pic_chart_answer({ value: value.answer ?? m.pic_no_answer() })
								];
							},
							label(context) {
								const value = context.raw as PicturesResult;
								return m.pic_chart_reaction({ value: formatMs(value.y) });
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
										pointStyle: 'line',
										lineDash: [6, 6],
										hidden: false,
										index: -1
									},
									{
										text: m.rc_correct(),
										fontColor,
										fillStyle: getCSSVar('--color-green-500'),
										strokeStyle,
										pointStyle: 'circle',
										hidden: false,
										index: -2
									},
									{
										text: m.status_error(),
										fontColor,
										fillStyle: getCSSVar('--color-red-400'),
										strokeStyle,
										pointStyle: 'circle',
										hidden: false,
										index: -3
									},
									{
										text: m.pic_not_scored(),
										fontColor,
										fillStyle: getCSSVar('--color-gray-400'),
										strokeStyle,
										pointStyle: 'circle',
										hidden: false,
										index: -4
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
							text: m.pic_chart_question()
						},
						ticks: {
							color: (ctx) => {
								const r = parsed[ctx.index];
								if (!r) return 'white';
								if (r.isCorrect === null) return getCSSVar('--color-gray-400');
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
