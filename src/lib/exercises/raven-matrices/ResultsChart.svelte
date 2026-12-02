<script lang="ts">
	import Chart from 'chart.js/auto';
	import annotationPlugin from 'chartjs-plugin-annotation';

	import { Colors, type ScriptableContext } from 'chart.js';
	Chart.register(Colors);
	Chart.register(annotationPlugin);

	import { onDestroy, onMount } from 'svelte';
	import { getCSSVar } from '$lib/utils';
	import { formatMs, summary, taskClassLabel, type RavenAttemptRow } from './results-adapter';
	import * as m from '$lib/paraglide/messages.js';

	import '@fontsource/fira-code';

	type RavenResult = {
		x: number;
		y: number;
		difficultyLevel: number;
		difficultyScore: number;
		taskClassLabel: string;
		isCorrect: boolean;
		raw: RavenAttemptRow;
	};

	let { attempts }: { attempts: RavenAttemptRow[] } = $props();

	const pointColor = (ctx: ScriptableContext<'line'>) => {
		const result = ctx.raw as RavenResult | undefined;
		if (!result) return 'var(--main-text-color)';
		return result.isCorrect ? getCSSVar('--color-green-500') : getCSSVar('--color-red-400');
	};

	Chart.defaults.color = 'var(--main-text-color)';

	let canvas: HTMLCanvasElement = $state(Object());
	let chart = $state(Object());

	let avg = $state(0);
	// let allTime = $state(0);

	function getResults(attempts: RavenAttemptRow[]): RavenResult[] {
		return attempts.map((a, i) => ({
			x: i + 1,
			y: a.responseTimeMs,
			difficultyLevel: a.difficultyLevel,
			difficultyScore: a.difficultyScore,
			taskClassLabel: taskClassLabel(a.taskClass),
			isCorrect: a.isCorrect,
			raw: a
		}));
	}

	onMount(() => {
		const parsed = getResults(attempts);
		const s = summary(attempts);

		avg = s.averageResponseTimeMs;

		chart = new Chart(canvas, {
			type: 'line',
			data: {
				labels: parsed.map((r) => r.x),
				datasets: [
					{
						label: m.rvn_reaction_time(),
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
								const value = context[0].raw as RavenResult;
								return `${m.task_word()} ${value.x}`;
							},
							afterTitle(context) {
								const value = context[0].raw as RavenResult;
								return m.rvn_tooltip_class_level({
									label: value.taskClassLabel,
									level: value.difficultyLevel,
									score: value.difficultyScore.toFixed(2)
								});
							},
							beforeBody(context) {
								const r = context[0].raw as RavenResult;
								const raw = r.raw;
								const selected =
									raw.selectedIndex != null ? `#${raw.selectedIndex + 1}` : '—';
								const correct = `#${raw.correctIndex + 1}`;
								const family = raw.selectedFamily ?? '—';
								return [
									m.rvn_tooltip_answer({ selected, correct }),
									m.rvn_tooltip_error_type({ family })
								];
							},
							label(context) {
								const value = context.raw as RavenResult;
								const status = value.isCorrect ? m.rc_correct() : m.status_error();
								return m.rc_reaction({ value: formatMs(value.y), status });
							},
							afterBody(context) {
								const r = context[0].raw as RavenResult;
								const raw = r.raw;
								const rules = (() => {
									try {
										return JSON.parse(raw.rules);
									} catch {
										return [];
									}
								})();
								const tags = (() => {
									try {
										return JSON.parse(raw.skillTags);
									} catch {
										return [];
									}
								})();
								const lines: string[] = [];
								if (rules.length)
									lines.push(m.rvn_tooltip_rules({ rules: rules.join(', ') }));
								if (tags.length)
									lines.push(m.rvn_tooltip_skills({ tags: tags.join(', ') }));
								return lines;
							}
						},
						titleFont: { family: 'Fira Code' }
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
							text: m.task_word()
						},
						ticks: {
							color: (ctx) => {
								const r = parsed[ctx.index];
								if (!r) return 'white';
								const color = r.isCorrect ? '--color-green-500' : '--color-red-400';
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
		chart?.destroy?.();
	});
</script>

<div class="grid w-full gap-2 sm:w-4/5">
	<canvas bind:this={canvas}></canvas>
</div>
