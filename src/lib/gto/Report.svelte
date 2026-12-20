<script lang="ts">
	import { buildCertificateData } from '$lib/certificate/certificate-data';
	import { buildCertificateSvg, downloadCertificatePdf } from '$lib/certificate/generate';
	import type { Report } from './scoring';
	let { report }: { report: Report } = $props();
	const certificate = $derived(buildCertificateData(report));
</script>

<img
	alt="Сертификат участника ГТО-М"
	style="width:min(100%,720px)"
	src={'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(buildCertificateSvg(certificate))}
/>
<button type="button" onclick={() => downloadCertificatePdf(certificate)}
	>Скачать сертификат PDF</button
>
<h3>Выполнение нормативов · сумма баллов {report.points}</h3>
{#if report.ageGroup}<p>
		Возрастная группа {report.ageGroup} лет · пол {report.sex?.toLowerCase()}.
	</p>{/if}
<p>
	В каждом нормативе учитывается высшая достигнутая медаль. Если указаны время и точность, оба
	условия должны выполняться одновременно. Золото даёт 3 балла, серебро — 2, бронза — 1. Итоговый
	знак зависит от места по сумме баллов среди участников с выполненными нормативами.
</p>
<div style="overflow:auto">
	<table>
		<thead
			><tr
				>{#each ['Норматив', 'Показатель', 'Результат', 'Золото', 'Серебро', 'Бронза', 'Итог'] as h}<th
						>{h}</th
					>{/each}</tr
			></thead
		><tbody>
			{#each report.details as row}{#each row.metrics as m, i}<tr
						><td>{i === 0 ? row.name : ''}</td><td>{m.source} ({m.unit})</td><td
							>{m.value?.toLocaleString('ru') ?? '—'}</td
						>{#each m.limits as limit}<td
								>{limit === null
									? '—'
									: m.sign + ' ' + limit.toLocaleString('ru')}</td
							>{/each}<td>{i === 0 ? row.status : ''}</td></tr
					>{/each}{/each}
		</tbody>
	</table>
</div>

<style>
	th,
	td {
		padding: 0.45rem;
		border-bottom: 1px solid #ccc;
		text-align: left;
	}
	h3,
	button {
		margin: 1rem 0;
		font-weight: 600;
	}
	button {
		text-decoration: underline;
	}
</style>
