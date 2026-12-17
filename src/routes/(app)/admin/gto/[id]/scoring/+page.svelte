<script lang="ts">
	import type { PageProps } from './$types';
	import { groups, options, unit, lower } from '$lib/gto/scoring';
	import DocumentPreview from '$lib/gto/DocumentPreview.svelte';
	import { getResultForParticipant } from '$lib/client/gto-button-data';
	import { GTO_VERDICTS, type GtoVerdict } from '$lib/gto/norms';

	import { untrack,tick } from 'svelte';
	import {defaultDistribution} from '$lib/gto/verdict';
 import type { SubmitFunction } from "@sveltejs/kit";
 const indicate:SubmitFunction=({submitter})=>{submitter?.setAttribute("aria-busy","true");return async({update})=>{try{await update()}finally{submitter?.removeAttribute("aria-busy")}}};
 import { enhance } from '$app/forms';
	let { data, form }: PageProps = $props();
 let summary:HTMLElement;
	let preview = $state<'certificate' | 'norms'>('certificate');
	let samplesOpen=$state(false);
 let sample = $state<GtoVerdict>('ЗОЛОТО');
	let config = $state(untrack(() => structuredClone(data.state.config))),
		group = $state(0),
		selected = $state(0),
		busy = $state(false),
		problem = $state('');
	$effect(() => {
		config = structuredClone(data.state.config);
	});
	$effect(()=>{const report=(data.state.draft??data.state.published)?.[selected];
 if(report){const i=data.state.config.rows.findIndex(r=>r.age===report.ageGroup&&r.sex===report.sex);if(i>=0)group=i;}
 });
 const pendingPublication = $derived.by(()=>{
 const published=new Map((data.state.published??[]).map(r=>[r.id,r]));
 return data.state.draft?.some(r=>JSON.stringify(r)!==JSON.stringify(published.get(r.id)));
 });
 let dirty = $derived(JSON.stringify(config) !== JSON.stringify(data.state.config));
	const base = $derived('/admin/gto/' + data.id);
</script>

<main>
	<nav aria-label="Навигация по сессии">
		<a href={base}>← {data.name}</a>
		<a href={base + '/scoring' + (data.global ? '' : '?defaults')}
			>{data.global ? 'Нормативы сессии' : 'Общий шаблон'}</a
		>
	</nav>
	<h1>{data.global ? 'Общий шаблон нормативов' : 'Нормативы сессии'}</h1>
	<p>
		{data.global
			? 'Этот шаблон получают новые сессии.'
			: 'Выберите нормативы и источники результатов для этой сессии.'}
	</p>

	{#if !data.global}
		<form method="POST" use:enhance={indicate}>
			<input type="hidden" name="revision" value={data.state.revision} />
			<label
				>Источник нормативов <select name="source"
					><option value="defaults">Общий шаблон</option
					>{#each data.completed as session}<option value={session.id}
							>{session.name}</option
						>{/each}</select
				></label
			>
			<button name="op" value="copy">Применить нормативы к сессии</button>
		</form>
	{/if}
	<details>
		<summary>Дизайн документов Word</summary>
		<p>
			Скачайте шаблон, измените его оформление в Word и загрузите файл сюда. Поля
			&#123;&#123;USER_NAME&#125;&#125;, &#123;&#123;USER_ID&#125;&#125;,
			&#123;&#123;VERDICT&#125;&#125;, &#123;&#123;POINTS&#125;&#125;,
			&#123;&#123;PLACE&#125;&#125; и &#123;&#123;TOTAL&#125;&#125; заполняются при расчёте.
		</p>
		{#each ['award', 'participant', 'norms'] as kind}
			<form method="POST" enctype="multipart/form-data" use:enhance={indicate}>
				<input type="hidden" name="revision" value={data.state.revision} /><input
					type="hidden"
					name="kind"
					value={kind}
				/><input type="hidden" name="op" value="design" />
				<label
					>{kind === 'award'
						? 'Наградной сертификат'
						: kind === 'participant'
							? 'Сертификат участника'
							: 'Индивидуальные нормативы'}
					<input name="file" type="file" accept=".docx" /></label
				>
				<a
					href={base +
						'/scoring/document?template=' +
						kind +
						(data.global ? '&defaults' : '')}>Скачать шаблон</a
				> <button>Загрузить шаблон</button>
				<button name="builtin" value="yes">Вернуть исходный дизайн</button>
			</form>{/each}
	</details>
	<form method="POST" use:enhance={indicate}>
		<input type="hidden" name="config" value={JSON.stringify(config)} /><input
			type="hidden"
			name="revision"
			value={data.state.revision}
		/>
		<h2>Состав нормативов</h2>
<div class="standards">
{#each groups as g}
<div class="standard" class:active={config.enabled[g.fields[0]]}>
<label class="toggle"><input type="checkbox" aria-label={'Учитывать норматив «'+g.name+'»'} bind:checked={config.enabled[g.fields[0]]}/><span aria-hidden="true">{config.enabled[g.fields[0]]?'✓':'−'}</span></label>
<details><summary>{g.name}</summary>
{#if g.code === "MUNSTER"}<label>Таблица Мюнстерберга для ГТО‑М<select bind:value={config.munsterTable}>{#each [1,2,3] as n}<option value={n}>Таблица {n}</option>{/each}</select></label>{/if}
{#each g.fields as f}<label>Источник ({unit(f)==='доля'?'%':unit(f)}, {lower(f)?'меньше':'больше'} — лучше)<select bind:value={config.sources[f]}>{#each options(f) as opt}<option>{opt}</option>{/each}</select></label>{/each}
</details></div>{/each}</div>
<h2>Процентные границы итоговых знаков</h2>
<p>Укажите, до какого процента мест от начала рейтинга присваивать каждый знак. В расчёт границ входят участники с баллами. Граница округляется вверх до целого места.</p>
<div class="limits">{#each [['gold','Золото'],['silver','Серебро'],['bronze','Бронза']] as item}
{@const key=item[0] as keyof typeof defaultDistribution}
<label>{item[1]} · до, % <input type="number" step="any" min="0" max="100" required value={(config.distribution??defaultDistribution)[key]} oninput={e=>{config.distribution={...(config.distribution??defaultDistribution),[key]:e.currentTarget.valueAsNumber}}}/></label>
{/each}</div>
<p>Оставшиеся места и участники с нулём баллов получают статус «Участник».</p>
<h2>Пороговые значения</h2>
		<label
			>Возраст и пол <select bind:value={group}
				>{#each config.rows as r, i}{#if i === config.rows.findIndex((x) => x.age === r.age && x.sex === r.sex)}<option
							value={i}>{r.age} · {r.sex}</option
						>{/if}{/each}</select
			></label
		>
		<div class="table-wrap"><table>
			<thead
				><tr
					><th>Показатель</th
					>{#each config.rows.filter((r) => r.age === config.rows[group].age && r.sex === config.rows[group].sex) as r}<th
							>{r.medal}</th
						>{/each}</tr
				></thead
			><tbody>
				{#each groups.filter(g=>config.enabled[g.fields[0]]) as g}{#each g.fields as f}<tr
							><td>{g.name} · {config.sources[f]} ({lower(f) ? '≤' : '≥'}, {unit(f)==='доля'?'%':unit(f)})</td
							>{#each config.rows as r, i}{#if r.age === config.rows[group].age && r.sex === config.rows[group].sex}<td
										><input
											aria-label={g.name + ' ' + r.medal + ' ' + unit(f)}
											type="number"
											step="any"
											min="0"
											max={unit(f) === 'доля' ? 100 : undefined}
											value={r[f]===null?'':unit(f)==='доля'?Number((r[f]*100).toFixed(10)):r[f]}
											oninput={(e) =>
												(config.rows[i][f] =
													e.currentTarget.value === ''
														? null
														: e.currentTarget.valueAsNumber/(unit(f)==='доля'?100:1))}
										/></td
									>{/if}{/each}</tr
						>{/each}{/each}</tbody
			>
		</table></div>
		<button name="op" value="save" disabled={!dirty}>Сохранить настройки</button>
	</form>
	{#if !data.global}
		<h2>Вердикты и сертификаты</h2>
<p>При расчёте результаты кнопки сохраняются в сессии. Если файла нет в браузере, используются последние сохранённые значения для каждой руки.</p>
{#if data.state.published && !data.state.draft}<p role="status">Настройки сессии изменены. В кабинетах пока доступна предыдущая публикация. Пересчитайте вердикты, проверьте документы и опубликуйте их.</p>
{:else if data.state.draft && data.state.published && pendingPublication}<p role="status">Часть результатов текущего расчёта ожидает публикации.</p>{/if}
		<form
			method="POST"
			use:enhance={async ({ formData, cancel }) => {
				busy = true;
				problem = '';
				try {
					const motors: Record<string, unknown> = {};
					for (const b of data.buttons) {
						if (
							b.file &&
							b.number !== null
						) {
							const pair = await getResultForParticipant(b.file, b.number).catch(()=>({left:null,right:null}));
							
							motors[b.id] = {...pair,file:b.file,button:b.number};
						}
					}
					formData.set('motors', JSON.stringify(motors));
				} catch {
					cancel();
					busy = false;
					problem =
						'Не удалось прочитать хранилище файлов кнопки. Попробуйте ещё раз.';
				}
				return async ({ update,result }) => {
					try {
						await update();
 if(result.type==="success"){await tick();summary?.scrollIntoView({block:"start"});}
					} finally {
						busy = false;
					}
				};
			}}
		>
			<input type="hidden" name="revision" value={data.state.revision} /><button
				name="op"
				value="calculate"
				aria-busy={busy} disabled={busy || dirty}>{busy ? 'Расчёт…' : 'Посчитать вердикты'}</button
			>
		</form>
		{#if data.state.draft?.length}
			{@const current = data.state.draft[selected] ?? data.state.draft[0]}
			<section bind:this={summary} class="summary" aria-label="Распределение вердиктов">
<h2>Распределение вердиктов</h2>
<p>Завершили электронную часть: {data.state.draft.length}. Набрали баллы: {data.state.draft.filter(r=>r.points>0).length}.</p>
<div class="totals">{#each GTO_VERDICTS as verdict}
{@const count=data.state.draft.filter(r=>r.verdict===verdict).length}
<div><span>{verdict}</span><strong>{count}</strong><small>{(count/data.state.draft.length).toLocaleString('ru',{style:'percent',maximumFractionDigits:1})} от всех</small></div>
{/each}</div></section>
<label
				>Предпросмотр <select bind:value={selected}
					>{#each data.state.draft as p, i}<option value={i}
							>{p.firstname} · {p.gtoId ?? p.id} · {p.verdict}</option
						>{/each}</select
				></label
			>

			<p>
				<strong>{current.verdict}</strong> · Сумма баллов {current.points} · Место {current.position ??
					'—'} из {current.total ?? '—'}
			</p>
			<label
				>Документ <select bind:value={preview}
					><option value="certificate">Сертификат</option><option value="norms"
						>Индивидуальные нормативы</option
					></select
				></label
			>
			<DocumentPreview
				url={base +
					'/scoring/document?member=' +
					encodeURIComponent(current.id) +
					'&kind=' +
					preview +
					'&v=' +
					data.state.revision}
				label={preview === 'norms' ? 'Нормативы' : 'Сертификат'}
			/>
			<details bind:open={samplesOpen}><summary>Образцы сертификатов</summary>
{#if samplesOpen}<label>Вердикт <select bind:value={sample}>{#each GTO_VERDICTS as v}<option>{v}</option>{/each}</select></label>
<DocumentPreview label="Образец сертификата" url={base+'/scoring/document?member='+encodeURIComponent(current.id)+'&sample='+encodeURIComponent(sample)+'&v='+data.state.revision}/>{/if}
</details>
			<form method="POST" use:enhance={indicate}>
				<input type="hidden" name="participantId" value={current.id} />
                <button name="op" value="publishOne" disabled={dirty || busy}>Опубликовать результат · {current.firstname} ({current.gtoId ?? current.id})</button>
                <input type="hidden" name="revision" value={data.state.revision} /><button
					name="op"
					value="publish"
					disabled={dirty || busy}
					>Опубликовать для всех ({data.state.draft.length})</button
				>
			</form>
		{/if}{/if}
	{#if problem || form?.message}<p role="status">{problem || form?.message}</p>{/if}
</main>

<style>
button[aria-busy=true]::after{content:"";display:inline-block;width:1em;height:1em;margin-left:.5em;border:2px solid currentColor;border-right-color:transparent;border-radius:50%;animation:spin .8s linear infinite}@keyframes spin{to{transform:rotate(360deg)}}
main{width:min(1060px,100%);margin:0 auto;padding:clamp(16px,4vw,48px);overflow:auto;background:#fafbfc;color:#202936;font-size:1rem;font-family:inherit;line-height:1.5}
nav{display:flex;justify-content:space-between;align-items:center;gap:12px;font-size:.875rem}
a{color:#344e86;text-underline-offset:3px;text-decoration:underline}
h1{font-size:clamp(1.7rem,3vw,2.25rem);font-weight:720;letter-spacing:-.035em;margin:1.25rem 0 .25rem}
h2{font-size:1.35rem;font-weight:680;letter-spacing:-.02em;margin:2rem 0 .8rem}
p{color:#465164;margin:.4rem 0 .85rem}
main>details,main>form:first-of-type{background:white;border:1px solid #d5dce5;border-radius:12px;padding:14px 18px;margin:12px 0}
summary{cursor:pointer;font-weight:600;line-height:1.4;padding:.4rem 0}
label{display:block;color:#354155;font-size:.9rem;margin:.5rem 0}
select,input:not([type=checkbox]){background:white;color:#243044;font:inherit;border:1px solid #adb8c7;border-radius:7px;padding:.42rem .6rem;max-width:100%}
select{margin:.25rem .4rem}
.standards{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));align-items:start;gap:8px}
.standard{display:flex;align-items:flex-start;gap:.7rem;padding:.7rem .85rem;background:#fff5f4;border:1px solid #dbafa9;border-radius:10px}
.standard.active{background:#f1f8f4;border-color:#aecfba}
.standard details{flex:1;min-width:0}
.standard select{display:block;margin-left:0}
.toggle{position:relative;margin:.35rem 0 0;cursor:pointer}
.toggle input{position:absolute;inset:0;opacity:0;width:100%;height:100%;cursor:pointer}
.toggle span{display:grid;place-items:center;width:22px;height:22px;border-radius:6px;background:#a44339;color:white;font-size:1rem;font-weight:700}
.active .toggle span{background:#28734c}
.toggle input:focus-visible+span{outline:3px solid #254b9c;outline-offset:3px}
.table-wrap{overflow-x:auto;border:1px solid #d5dce5;border-radius:10px;background:white;margin:1rem 0}
table{width:100%;border-collapse:collapse;font-size:.875rem}
th{font-size:.76rem;letter-spacing:.03em;background:#edf1f6;color:#41536a}th,td{text-align:left;padding:.6rem .8rem;border-bottom:1px solid #e3e7ed}td input{width:6.5rem;font-variant-numeric:tabular-nums}
button{color:white;background:#304b73;border-radius:8px;font-size:.9rem;font-weight:600;padding:.58rem 1rem;margin:.35rem .2rem .35rem 0;cursor:pointer}
button:hover:enabled{background:#203957}button:disabled{background:#dce1e8;color:#606a77;cursor:default}
[role=status]{padding:.75rem 1rem;border-left:3px solid #6480a6;background:#edf2f8}
@media(max-width:680px){.standards{grid-template-columns:1fr}td,th{padding:.45rem}td input{width:5rem}nav{align-items:flex-start}}
.limits,.totals{display:flex;flex-wrap:wrap;gap:.8rem}
.limits input{width:5.5rem}.summary{margin-bottom:1.5rem}
.totals>div{flex:1 1 8rem;background:white;border:1px solid #d5dce5;border-radius:10px;padding:.8rem 1rem}
.totals span,.totals small{display:block;color:#465164;font-size:.8rem}.totals strong{font-size:1.5rem;font-variant-numeric:tabular-nums}
</style>