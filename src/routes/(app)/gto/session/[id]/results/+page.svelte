<script lang="ts">
	import Button from '$lib/components/ui/Button.svelte';
	import type { PageProps } from './$types';
	import { getContext, onMount } from 'svelte';
	import { buildCertificateData } from '$lib/certificate/certificate-data';
	import { downloadCertificatePdf } from '$lib/certificate/generate';
	import { certificateReadiness } from '$lib/certificate/readiness';
	import type { SimpleTestMetrics } from '$lib/server/db/controllers/gto';

	type TimingMetrics = Pick<SimpleTestMetrics, 'meanTime' | 'stdDevTime'>;

	let { data }: PageProps = $props();

	type Tab = 'results' | 'certificate';
	let tab = $state<Tab>('results');
	let generatingCertificate = $state(false);
	let certificateError = $state<string | null>(null);

	const decimal = new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 2 });
	const percent = new Intl.NumberFormat('ru-RU', { style: 'percent', maximumFractionDigits: 1 });
	const m = $derived(data.metrics);
	const ravenDifficulty = $derived([
		{ label: 'Лёгкие', result: m.raven.byDifficulty.level1 },
		{ label: 'Средние', result: m.raven.byDifficulty.level2 },
		{ label: 'Сложные', result: m.raven.byDifficulty.level3 }
	]);
	const simpleTests = $derived([
		{ title: 'Арифметика', result: m.math },
		{ title: 'Память', result: m.memory },
		{ title: 'Ласточка', result: m.swallow }
	]);
	const additional = $derived(
		[
			{ label: 'Тест на баланс', value: m.editableMetrics.balanceTest },
			{ label: 'Лабиринт · вопрос 1', value: m.editableMetrics.mazeQ1 },
			{ label: 'Лабиринт · вопрос 2', value: m.editableMetrics.mazeQ2 },
			{ label: 'Лабиринт · вопрос 3', value: m.editableMetrics.mazeQ3 },
			{ label: 'Лабиринт VR · номер', value: m.editableMetrics.mazeVRNumber },
			{ label: 'Лабиринт VR · файл', value: m.editableMetrics.mazeVRFileName },
			{ label: 'Тест «Кнопочки» · номер', value: m.editableMetrics.buttonTestNumber },
			{ label: 'Тест «Кнопочки» · файл', value: m.editableMetrics.buttonTestFileName },
			{ label: 'Логика', value: m.editableMetrics.logic }
		].filter(({ value }) => value !== null && value !== '')
	);

	function seconds(value: number | null): string {
		return value === null ? '—' : `${decimal.format(value)} с`;
	}

	const readiness = $derived(certificateReadiness(m.editableMetrics));

	async function handleDownloadCertificate() {
		const verdict = m.editableMetrics.verdict;
		if (!readiness.ready || !verdict) return;
		generatingCertificate = true;
		certificateError = null;
		try {
			const certificateData = buildCertificateData({
				gtoId: data.gtoId,
				firstname: m.firstname,
				verdict
			});
			await downloadCertificatePdf(certificateData);
		} catch {
			certificateError = 'Не удалось сформировать сертификат';
		} finally {
			generatingCertificate = false;
		}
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
		{@render metric('Среднее время', seconds(result.meanTime))}
		{@render metric('Разброс времени', seconds(result.stdDevTime))}
	</dl>
{/snippet}

{#snippet empty()}
	<p class="text-sm text-(--main-text-color)/75">Результат пока недоступен</p>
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
				Результаты
			</button>
			{#if data.session.status === 'completed'}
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
					Сертификат
				</button>
			{/if}
		</div>

		{#if tab === 'certificate' && data.session.status === 'completed'}
			<div class="flex flex-col items-center gap-3">
				{#if readiness.ready}
					<p class="text-center text-sm text-gray-700">
						Статус: <span class="font-semibold">{m.editableMetrics.verdict}</span>
					</p>
					<Button
						color="purple"
						disabled={generatingCertificate}
						onclick={handleDownloadCertificate}
					>
						{#if generatingCertificate}Готовим PDF…{:else}Скачать сертификат{/if}
					</Button>
					{#if certificateError}
						<p role="alert" class="text-sm text-red-700">{certificateError}</p>
					{/if}
				{:else}
					<div
						role="status"
						class="w-full max-w-xl rounded-xl border border-amber-300 bg-amber-50 p-4 text-center"
					>
						<p class="font-medium text-amber-900">Сертификат ещё готовится</p>
						<p class="mt-1 text-sm text-amber-800">
							Администратор должен выставить итоговый вердикт и заполнить
							дополнительные поля.
						</p>
						<p class="mt-2 text-sm text-amber-800">
							Не заполнено: {readiness.missing.join(', ')}
						</p>
					</div>
					<Button color="purple" disabled>Скачать сертификат</Button>
				{/if}
			</div>
		{:else}
			<section class="glass-card result-card" aria-labelledby="words-heading">
				<h2 id="words-heading">Последовательность слов</h2>
				{#if m.wordScore !== null}
					<p class="flex flex-wrap items-baseline gap-x-2">
						<strong
							class="text-4xl leading-none text-(--main-accent-color) tabular-nums"
							>{m.wordScore}</strong
						>
						<span class="font-medium">из 5 слов на своих местах</span>
					</p>
				{:else if m.submittedWords?.length}
					<p>Слова отправлены. Оценка пока недоступна.</p>
				{:else}
					<p>Слова ещё не отправлены.</p>
				{/if}
				{#if m.submittedWords?.length}
					<ol aria-label="Отправленные слова" class="flex flex-wrap gap-2">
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
				<h2 id="tests-heading" class="section-heading">Электронные тесты</h2>
				<div class="grid grid-cols-1 gap-4 sm:grid-cols-3">
					{#each simpleTests as test (test.title)}
						<article class="glass-card result-card">
							<h3>{test.title}</h3>
							{#if test.result.meanTime !== null}
								{@render accuracy('Точность', test.result.accuracy)}
								{@render timings(test.result)}
							{:else}
								{@render empty()}
							{/if}
						</article>
					{/each}
				</div>
				<div class="grid grid-cols-1 gap-4 md:grid-cols-2">
					<article class="glass-card result-card">
						<h3>Тест Мюнстерберга</h3>
						{#if m.munsterberg.totalWordsHidden > 0}
							{@render accuracy('Найдено слов', m.munsterberg.fractionGuessed)}
							<dl class="metrics">
								{@render metric('Всего слов', m.munsterberg.totalWordsHidden)}
							</dl>
							{@render timings(m.munsterberg)}
						{:else}
							{@render empty()}
						{/if}
					</article>

					<article class="glass-card result-card">
						<h3>Матрицы Равена</h3>
						{#if m.raven.totalQuestions > 0}
							{@render accuracy('Точность', m.raven.accuracy)}
							<dl class="metrics">
								{@render metric(
									'Верные ответы',
									`${m.raven.correctCount} из ${m.raven.totalQuestions}`
								)}
								{@render metric(
									'Среднее время',
									seconds(m.raven.averageResponseTimeMs / 1000)
								)}
							</dl>
							<details class="stage">
								<summary>По сложности и типам задач</summary>
								<dl class="metrics mt-2">
									{#each ravenDifficulty as entry (entry.label)}
										{@render metric(
											entry.label,
											`${entry.result.correct} из ${entry.result.total}`
										)}
									{/each}
									{#each Object.entries(m.raven.byTaskClass) as [key, result] (key)}
										{@render metric(
											result.label,
											`${result.correct} из ${result.total}`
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
						<h3>Струп</h3>
						{#each [m.stroop.stage1, m.stroop.stage2, m.stroop.stage3] as stage, index (index)}
							<div class="stage">
								<h4>Этап {index + 1}</h4>
								{#if stage.meanTime !== null}
									{@render accuracy('Точность', stage.accuracy)}
									{@render timings(stage)}
								{:else}
									{@render empty()}
								{/if}
							</div>
						{/each}
					</article>

					<article class="glass-card result-card">
						<h3>Кампиметрия</h3>
						{#each [m.campimetry.stage1, m.campimetry.stage2] as stage, index (index)}
							<div class="stage">
								<h4>Этап {index + 1}</h4>
								{#if stage.meanTime !== null}
									{@render timings(stage)}
									<dl class="metrics">
										{@render metric(
											'Среднее отклонение',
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
								<summary>Ответы второго этапа</summary>
								<dl class="metrics mt-2">
									{@render metric(
										'Недостаточное нажатие',
										m.campimetry.stage2Breakdown.underPress
									)}
									{@render metric(
										'Точное нажатие',
										m.campimetry.stage2Breakdown.exact
									)}
									{@render metric(
										'Избыточное нажатие',
										m.campimetry.stage2Breakdown.overPress
									)}
								</dl>
							</details>
						{/if}
					</article>
				</div>
			</section>

			{#if additional.length}
				<details class="glass-card result-card">
					<summary>Дополнительные данные</summary>
					<dl class="metrics mt-3 grid-cols-1 gap-x-6 sm:grid-cols-2">
						{#each additional as entry (entry.label)}
							{@render metric(entry.label, entry.value ?? '—')}
						{/each}
					</dl>
				</details>
			{/if}
		{/if}
	</div>
</main>

<section class="low-content flex items-center justify-center">
	<Button color="blue" goto="/gto">Назад к списку сессий</Button>
</section>

<style>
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
