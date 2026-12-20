<script lang="ts">
 import PdfDownload from "$lib/gto/PdfDownload.svelte";
 import DocumentPreview from "$lib/gto/DocumentPreview.svelte";
 let view=$state<"certificate"|"norms"|null>(null);
 import {missingFieldLabels} from '$lib/survey-field-labels';
	import Button from '$lib/components/ui/Button.svelte';
	import type { PageProps } from './$types';
	import { getContext, onMount } from 'svelte';
	import { localeTag } from '$lib/i18n/format';
	import * as msg from '$lib/paraglide/messages.js';
	import type { SimpleTestMetrics } from '$lib/server/db/controllers/gto';

	type TimingMetrics = Pick<SimpleTestMetrics, 'meanTime' | 'stdDevTime'>;

	let { data }: PageProps = $props();

	type Tab = 'results' | 'certificate';
	let tab = $state<Tab>('results');



	const decimal = new Intl.NumberFormat(localeTag(), { maximumFractionDigits: 2 });
	const percent = new Intl.NumberFormat(localeTag(), { style: 'percent', maximumFractionDigits: 1 });
	const m = $derived(data.metrics);
	const ravenDifficulty = $derived([
		{ label: msg.gres_difficulty_easy(), result: m.raven.byDifficulty.level1 },
		{ label: msg.gres_difficulty_medium(), result: m.raven.byDifficulty.level2 },
		{ label: msg.gres_difficulty_hard(), result: m.raven.byDifficulty.level3 }
	]);
	const simpleTests = $derived([
		{ title: msg.gres_test_arithmetic(), result: m.math },
		{ title: msg.gres_test_memory(), result: m.memory },
		{ title: msg.gres_test_swallow(), result: m.swallow }
	]);
	const additional = $derived(
		[
			{ label: msg.gres_balance_test(), value: m.editableMetrics.balanceTest ? m.editableMetrics.balanceTest+' '+msg.chart_unit_sec() : null },
			{ label: msg.gres_maze_question({ n: '1' }), value: m.editableMetrics.mazeQ1 },
			{ label: msg.gres_maze_question({ n: '2' }), value: m.editableMetrics.mazeQ2 },
			{ label: msg.gres_maze_question({ n: '3' }), value: m.editableMetrics.mazeQ3 },
			{ label: msg.gres_logic(), value: m.editableMetrics.logic }
		].filter(({ value }) => value !== null && value !== '')
	);

	function formatSeconds(milliseconds: number | null): string {
		return milliseconds === null
			? '—'
			: `${decimal.format(milliseconds / 1000)} ${msg.chart_unit_sec()}`;
	}

	const headerContext = getContext<{ value: string }>('headerText');
	onMount(() => {
		if (headerContext) headerContext.value = data.session.name;
	});
</script>

{#snippet metric(label: string, value: string | number)}
	<div class="metric">
		<dt>{label}</dt>
		<dd>{value}</dd>
	</div>
{/snippet}

{#snippet accuracy(label: string, value: number)}
	<div class="accuracy">
		<div class="flex flex-wrap items-baseline justify-between gap-x-3">
			<span>{label}</span>
			<strong class="text-lg text-(--button-green-text) tabular-nums"
				>{percent.format(value)}</strong
			>
		</div>
		<meter class="accuracy-meter" min="0" max="1" {value} aria-label={label}></meter>
	</div>
{/snippet}

{#snippet timings(result: TimingMetrics)}
	<dl class="metrics">
		{@render metric(msg.res_avg_time(), formatSeconds(result.meanTime))}
		{@render metric(msg.gres_std_time(), formatSeconds(result.stdDevTime))}
	</dl>
{/snippet}

{#snippet empty()}
	<p class="text-sm text-(--main-text-color)/75">{msg.gres_result_unavailable()}</p>
{/snippet}

<main class="main flex flex-col overflow-auto">
	<div class="mx-auto my-auto flex w-full max-w-6xl shrink-0 flex-col gap-6 sm:gap-8">
		<div class="flex gap-1 border-b border-gray-300" role="tablist">
			<button
				type="button"
				role="tab"
				aria-selected={tab === 'results'}
				class="rounded-t-lg px-4 py-2 text-sm font-medium transition-colors {tab ===
				'results'
					? 'bg-white text-gray-900 shadow-sm'
					: 'text-gray-500 hover:bg-white/50 hover:text-gray-700'}"
				onclick={() => (tab = 'results')}
			>
				{msg.gres_tab_results()}
			</button>
			{#if (data.report || data.session.status === 'completed')}
				<button
					type="button"
					role="tab"
					aria-selected={tab === 'certificate'}
					class="rounded-t-lg px-4 py-2 text-sm font-medium transition-colors {tab ===
					'certificate'
						? 'bg-white text-gray-900 shadow-sm'
						: 'text-gray-500 hover:bg-white/50 hover:text-gray-700'}"
					onclick={() => (tab = 'certificate')}
				>
					{msg.gres_tab_certificate()}
				</button>
			{/if}
		</div>

		{#if tab === 'certificate' && (data.report || data.session.status === 'completed')}
			<div class="flex flex-col items-center gap-3">
				{#if data.missing.length}
<p>Чтобы скачать документы, заполните анкету. Остались поля: {missingFieldLabels(data.missing)}.</p>
<a href="/questionary">Перейти к анкете</a>
{:else if data.report}
<p><strong>{data.report.verdict}</strong> · Сумма баллов {data.report.points} · Место {data.report.position??'—'} из {data.report.total??'—'}</p>
<PdfDownload url={'/gto/session/'+data.session.id+'/results/document?kind=certificate'} label="сертификат"/>
<PdfDownload url={'/gto/session/'+data.session.id+'/results/document?kind=norms'} label="индивидуальные нормативы"/>
<div><button type="button" class="underline" onclick={()=>view='certificate'}>Посмотреть сертификат</button> · <button type="button" class="underline" onclick={()=>view='norms'}>Посмотреть нормативы</button></div>
{#if view}<div style="width:100%"><DocumentPreview url={'/gto/session/'+data.session.id+'/results/document?kind='+view} label={view==='norms'?'Нормативы':'Сертификат'}/></div>{/if}
{:else}
					<div
						role="status"
						class="w-full max-w-xl rounded-xl border border-amber-300 bg-amber-50 p-4 text-center"
					>
						<p class="font-medium text-amber-900">{msg.gres_certificate_pending()}</p>
						<p class="mt-1 text-sm text-amber-800">
							{msg.gres_certificate_pending_text()}
						</p>
						<p class="mt-2 text-sm text-amber-800">
							
						</p>
					</div>
					<Button color="purple" disabled>{msg.gres_download_certificate()}</Button>
				{/if}
			</div>
		{:else}
			<section class="glass-card result-card" aria-labelledby="words-heading">
				<h2 id="words-heading">{msg.gto_words_sequence()}</h2>
				{#if m.wordScore !== null}
					<p class="flex flex-wrap items-baseline gap-x-2">
						<strong
							class="text-4xl leading-none text-(--main-accent-color) tabular-nums"
							>{m.wordScore}</strong
						>
						<span class="font-medium">{msg.gres_words_on_places()}</span>
					</p>
				{:else if m.submittedWords?.length}
					<p>{msg.gres_words_submitted_no_score()}</p>
				{:else}
					<p>{msg.gres_words_not_sent()}</p>
				{/if}
				{#if m.submittedWords?.length}
					<ol aria-label={msg.gres_words_sent_aria()} class="flex flex-wrap gap-2">
						{#each m.submittedWords as word, index (index)}
							<li
								class="min-w-0 rounded-lg bg-(--main-bg-color) px-3 py-1.5 text-sm wrap-anywhere"
							>
								{index + 1}. {word}
							</li>
						{/each}
					</ol>
				{/if}
			</section>

			<section class="flex flex-col gap-3 sm:gap-4" aria-labelledby="tests-heading">
				<h2 id="tests-heading" class="section-heading">{msg.gres_electronic_tests()}</h2>
				<div class="grid grid-cols-1 gap-4 sm:grid-cols-3">
					{#each simpleTests as test (test.title)}
						<article class="glass-card result-card">
							<h3>{test.title}</h3>
							{#if test.result.meanTime !== null}
								{@render accuracy(msg.metric_accuracy(), test.result.accuracy)}
								{@render timings(test.result)}
							{:else}
								{@render empty()}
							{/if}
						</article>
					{/each}
				</div>
				<div class="grid grid-cols-1 gap-4 md:grid-cols-2">
					<article class="glass-card result-card">
						<h3>{msg.gres_munsterberg()} · таблица {m.munsterberg.table ?? 1}</h3>
<p>Найдено слов: {m.munsterberg.totalWordsHidden ? Math.round(m.munsterberg.fractionGuessed * m.munsterberg.totalWordsHidden) + " из " + m.munsterberg.totalWordsHidden : "—"}</p>
</article>

					<article class="glass-card result-card">
						<h3>{msg.gres_raven()}</h3>
						{#if m.raven.totalQuestions > 0}
							{@render accuracy(msg.metric_accuracy(), m.raven.accuracy)}
							<dl class="metrics">
								{@render metric(
									msg.gres_correct_answers(),
									msg.x_of_y({ x: String(m.raven.correctCount), y: String(m.raven.totalQuestions) })
								)}
								{@render metric(
									msg.res_avg_time(),
									formatSeconds(m.raven.averageResponseTimeMs)
								)}
							</dl>
							<details class="stage">
								<summary>{msg.gres_by_difficulty()}</summary>
								<dl class="metrics mt-2">
									{#each ravenDifficulty as entry (entry.label)}
										{@render metric(
											entry.label,
											msg.x_of_y({ x: String(entry.result.correct), y: String(entry.result.total) })
										)}
									{/each}
									{#each Object.entries(m.raven.byTaskClass).filter(([key]) => key !== "progression") as [key, result] (key)}
										{@render metric(
											result.label,
											msg.x_of_y({ x: String(result.correct), y: String(result.total) })
										)}
									{/each}
								</dl>
							</details>
						{:else}
							{@render empty()}
						{/if}
					</article>
				</div>
				<div class="grid grid-cols-1 gap-4 md:grid-cols-2">
					<article class="glass-card result-card">
						<h3>{msg.gres_stroop()}</h3>
						{#each [m.stroop.stage1, m.stroop.stage2, m.stroop.stage3] as stage, index (index)}
							<div class="stage">
								<h4>{msg.gres_stage_n({ n: String(index + 1) })}</h4>
								{#if stage.meanTime !== null}
									{@render accuracy(msg.metric_accuracy(), stage.accuracy)}
									{@render timings(stage)}
								{:else}
									{@render empty()}
								{/if}
							</div>
						{/each}
					</article>

					<article class="glass-card result-card">
						<h3>{msg.gres_campimetry()}</h3>
						{#each [m.campimetry.stage1, m.campimetry.stage2] as stage, index (index)}
							<div class="stage">
								<h4>{msg.gres_stage_n({ n: String(index + 1) })}</h4>
								{#if stage.meanTime !== null}
									{@render timings(stage)}
									<dl class="metrics">
										{@render metric(
											msg.nr_avg_deviation(),
											stage.meanDelta === null
												? '—'
												: decimal.format(stage.meanDelta)
										)}
									</dl>
								{:else}
									{@render empty()}
								{/if}
							</div>
						{/each}
						{#if m.campimetry.stage2.meanTime !== null}
							<details class="stage">
								<summary>{msg.gres_stage2_answers()}</summary>
								<dl class="metrics mt-2">
									{@render metric(
										msg.gres_press_under(),
										m.campimetry.stage2Breakdown.underPress
									)}
									{@render metric(
										msg.gres_press_exact(),
										m.campimetry.stage2Breakdown.exact
									)}
									{@render metric(
										msg.gres_press_over(),
										m.campimetry.stage2Breakdown.overPress
									)}
								</dl>
							</details>
						{/if}
					</article>
				</div>
			</section>

			<section class="glass-card result-card">
 <h2 class="section-heading">{msg.gres_extra_data()}</h2>
 <h3>{msg.rc_avg_reaction()}</h3>
 <dl class="extra-tiles hand-results">
 {#each [{label:msg.gres_left_hand(),value:data.motor.left},{label:msg.gres_right_hand(),value:data.motor.right}] as hand}
 <div><dt>{hand.label}</dt><dd>{hand.value === null ? '—' : decimal.format(hand.value)+' '+msg.chart_unit_ms()}</dd></div>
 {/each}
 </dl>
 {#if additional.length}<dl class="extra-tiles extra-results">
 {#each additional as entry (entry.label)}<div><dt>{entry.label}</dt><dd>{entry.value ?? '—'}</dd></div>{/each}
 </dl>{/if}
 </section>
			
		{/if}
	</div>
</main>

<section class="low-content flex items-center justify-center">
	<Button color="blue" goto="/gto">{msg.gres_back_to_sessions()}</Button>
</section>

<style>
 .extra-tiles{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,9rem),1fr));gap:.75rem}
 .extra-tiles div{padding:.75rem 1rem;border-radius:.75rem;background:color-mix(in srgb,var(--main-accent-color) 7%,transparent)}
 .extra-tiles dt{font-size:.875rem}
 .extra-tiles dd{font-size:1.35rem;font-weight:650;font-variant-numeric:tabular-nums}
 .extra-results{border-top:1px solid color-mix(in srgb,var(--main-accent-color) 18%,transparent);padding-top:.875rem}

	.result-card {
		display: grid;
		align-content: start;
		gap: 0.875rem;
		min-width: 0;
		padding: clamp(1rem, 3vw, 1.5rem);
		border: 1px solid color-mix(in srgb, var(--main-accent-color) 15%, transparent);
	}

	.result-card :is(h2, h3, h4, summary),
	.result-card > summary,
	.section-heading {
		color: var(--main-accent-color);
		font-weight: 600;
	}

	.result-card h3 {
		font-size: 1.125rem;
	}

	.stage {
		display: grid;
		gap: 0.5rem;
		border-top: 1px solid color-mix(in srgb, var(--main-accent-color) 15%, transparent);
		padding-top: 0.75rem;
	}

	summary {
		cursor: pointer;
		padding-block: 0.25rem;
	}

	.metrics {
		display: grid;
		gap: 0.5rem;
	}

	.metric {
		display: flex;
		flex-wrap: wrap;
		justify-content: space-between;
		gap: 0.125rem 0.75rem;
		font-size: 0.875rem;
	}

	.metric dd {
		font-weight: 600;
		font-variant-numeric: tabular-nums;
		overflow-wrap: anywhere;
	}

	.accuracy {
		display: grid;
		gap: 0.25rem;
		font-size: 0.875rem;
	}

	.accuracy-meter {
		width: 100%;
		height: 0.7rem;
		accent-color: var(--button-green-hover);
	}

	.accuracy-meter::-webkit-meter-bar {
		border: 0;
		background: var(--main-bg-color);
	}

	.accuracy-meter::-webkit-meter-optimum-value {
		border-radius: 1rem;
		background: var(--button-green-hover);
	}

	.accuracy-meter::-moz-meter-bar {
		border-radius: 1rem;
		background: var(--button-green-hover);
	}
</style>
