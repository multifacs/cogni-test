<script lang="ts">
	import { localeTag } from '$lib/i18n/format';
	import Chart from 'chart.js/auto';
	import * as m from '$lib/paraglide/messages.js';
	let {
		rows,
		preview = false
	}: {
		rows: {
			label: string;
			score: number | null;
			color: string;
			description: string[];
			updatedAt?: string | null;
		}[];
		preview?: boolean;
	} = $props();
	const descriptionId = $props.id();
	let canvas = $state<HTMLCanvasElement>();
	const measuredCount = $derived(rows.filter((row) => row.score !== null).length);
	function formatDate(value: string) {
		const date = new Date(value.includes('T') ? value : value.replace(' ', 'T') + 'Z');
		return date.toLocaleDateString(localeTag());
	}

	$effect(() => {
		if (!canvas || !measuredCount) return;
		const chartRows = rows;
		const chart = new Chart<'radar', (number | null)[]>(canvas, {
			type: 'radar',
			data: {
				labels: chartRows.map((row) => row.label.split(' ')),
				datasets: [
					{
						data: chartRows.map((row) => row.score),
						borderColor: '#355fbe',
						backgroundColor: 'rgba(87, 129, 222, 0.20)',
						borderWidth: 2,
						fill: measuredCount >= 3,
						spanGaps: true,
						pointRadius: 5,
						pointHoverRadius: 7,
						pointHitRadius: 12,
						pointBackgroundColor: chartRows.map((row) => row.color),
						pointBorderColor: '#254784',
						pointBorderWidth: 1.5
					}
				]
			},
			options: {
				maintainAspectRatio: false,
				animation: false,
				interaction: { mode: 'nearest', intersect: true },
				scales: {
					r: {
						min: 0,
						max: 100,
						ticks: {
							stepSize: 25,
							showLabelBackdrop: false,
							color: '#64748b',
							font: { size: 10 },
							callback: (value) => (value === 0 ? '' : value)
						},
						grid: { color: '#d8e2f2' },
						angleLines: { color: '#d8e2f2' },
						pointLabels: {
							color: (context) =>
								chartRows[context.index]?.score === null ? '#64748b' : '#1e3a66',
							font: { size: 11, weight: 600 },
							padding: 8
						}
					}
				},
				plugins: {
					legend: { display: false },
					tooltip: {
						displayColors: false,
						backgroundColor: '#152849',
						padding: 12,
						callbacks: {
							title: ([item]) => chartRows[item.dataIndex].label,
							label: ({ dataIndex }) =>
								m.radar_score({ score: String(chartRows[dataIndex].score ?? '') }),
							afterLabel: ({ dataIndex }) => {
								const row = chartRows[dataIndex];
								return [
									...row.description,
									...(row.updatedAt
										? [m.radar_measured({ date: formatDate(row.updatedAt) })]
										: [])
								];
							}
						}
					}
				}
			}
		});
		return () => chart.destroy();
	});
</script>

<span class="sr-only" id={descriptionId}
	>{rows.map((row) => row.label + ': ' + (row.score ?? m.radar_no_score())).join(', ')}</span
>

<div
	class={preview
		? 'relative h-[clamp(240px,72vw,280px)] min-w-0 rounded-2xl bg-blue-50/50'
		: 'relative h-[clamp(260px,80vw,370px)] min-w-0 rounded-2xl bg-blue-50/50'}
	role="img"
	aria-label={m.radar_aria()}
	aria-describedby={descriptionId}
>
	<canvas bind:this={canvas} aria-hidden="true"></canvas>
</div>
