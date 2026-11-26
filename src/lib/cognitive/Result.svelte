<script lang="ts">
	import NativeResult from './NativeResult.svelte';
	import { isNativeType } from './native';
	import { isAdaptiveType } from './adaptive';
	import { isSearchType, type SearchBoard } from './search';
	import type { StreamTrial } from './stream';
	let { results, meta }: { results: StreamTrial[]; meta?: Record<string, unknown> } = $props();
	const correct = $derived(results.filter((t) => t.correct));
	const times = $derived(correct.flatMap((t) => (t.rt !== null && t.rt >= 300 ? [t.rt] : [])));
	const average = $derived(
		times.length ? Math.round(times.reduce((a, b) => a + b, 0) / times.length) : null
	);
	const parts = $derived([...new Set(results.map((t) => t.part))]);
	const maximum = $derived(Math.max(1000, ...results.map((t) => t.rt ?? t.deadline)));
</script>

{#if isNativeType(String(meta?.task))}<NativeResult {results} {meta} />
{:else if isSearchType(String(meta?.task))}
	<div class="w-full space-y-4 p-3">
		<p>Скор: {meta?.score === 'null' ? 'Нет зачётного скора' : String(meta?.score ?? '—')}</p>
		{#each results as trial (trial.trial)}
			{@const board = trial.stimulus.board as SearchBoard}
			{@const found = JSON.parse(trial.response ?? '[]') as {
				target: number;
				time: number;
			}[]}
			<details open>
				<summary
					>Поле {trial.trial}: {found.length} из {board.targets.length} · {Math.round(
						(trial.rt ?? 0) / 1000
					)} с</summary
				>
				<ul>
					{#each board.targets as target, i (`${trial.trial}:${i}`)}<li
							class={found.some((f) => f.target === i)
								? 'text-green-700'
								: 'text-red-700'}
						>
							{target.value}
						</li>{/each}
				</ul>
			</details>
		{/each}
		<p>
			Всего найдено {results.reduce(
				(n, t) => n + (JSON.parse(t.response ?? '[]') as unknown[]).length,
				0
			)} из {results.reduce(
				(n, t) => n + (t.stimulus.board as SearchBoard).targets.length,
				0
			)}
		</p>
	</div>
{:else if isAdaptiveType(String(meta?.task))}
	<div class="w-full space-y-4 p-3">
		<p>
			Полностью верных: {correct.length} из 10 · Max span: {Math.max(
				0,
				...correct.map((t) => Number(t.stimulus.length))
			)}
		</p>
		<p>Скор: {meta?.score === 'null' ? 'Нет зачётного скора' : String(meta?.score ?? '—')}</p>
		{#if meta?.task === 'corsi-block'}<p>
				Общее время воспроизведения: {Math.round(
					results.reduce((n, t) => n + (t.rt ?? t.deadline), 0)
				)} мс
			</p>{/if}
		{#if meta?.task === 'corsi-block'}
			<svg
				viewBox="0 0 640 210"
				class="w-full"
				role="img"
				aria-label="Длительность воспроизведения по пробам"
			>
				<text x="4" y="14" font-size="12">15000 мс</text><text x="4" y="198" font-size="12"
					>0</text
				>
				<polyline
					fill="none"
					stroke="#94a3b8"
					points={results
						.map(
							(t, i) =>
								`${35 + (i * 580) / 9},${190 - (170 * (t.rt ?? 15000)) / 15000}`
						)
						.join(' ')}
				/>
				{#each results as trial, i (trial.trial)}<circle
						cx={35 + (i * 580) / 9}
						cy={190 - (170 * (trial.rt ?? 15000)) / 15000}
						r="5"
						fill={trial.correct ? '#15803d' : '#dc2626'}
						><title
							>Длина {String(trial.stimulus.length)} · {trial.rt ?? 15000} мс</title
						></circle
					>{/each}
			</svg>{/if}
		<div class="overflow-x-auto">
			<table class="w-full text-left text-sm">
				<thead
					><tr
						><th>№</th><th>Длина</th><th>Ряд</th><th>Ответ по позициям</th><th>Исход</th
						></tr
					></thead
				><tbody
					>{#each results as trial (trial.trial)}<tr
							><td>{trial.trial}</td><td>{String(trial.stimulus.length)}</td><td
								>{trial.stimulus.text}</td
							><td
								>{(JSON.parse(trial.response ?? '[]') as string[])
									.map((v) => v || '□')
									.join(' · ')}</td
							><td
								>{trial.timeout
									? 'Время вышло'
									: trial.correct
										? 'Верно'
										: 'Ошибка'}</td
							></tr
						>{/each}</tbody
				>
			</table>
		</div>
	</div>
{:else}
	<div class="w-full space-y-4 p-3">
		<p>
			Верных {correct.length} из {results.length} · Точность {results.length
				? Math.round((100 * correct.length) / results.length)
				: 0}% · Среднее ВР {average === null ? '—' : `${average} мс`}
		</p>
		{#if meta?.score !== undefined}<p>
				Скор: {meta.score === 'null' ? 'Нет зачётного скора' : String(meta.score)}
			</p>{/if}
		{#if ['swallow', 'numericStroop', 'flanker'].includes(String(meta?.task))}
			{#each [...new Set(results.map( (t) => (meta?.task === 'flanker' ? (t.stimulus.condition ?? '') : t.stimulus.rule) ))] as condition (condition)}
				{@const group = results.filter(
					(t) =>
						(meta?.task === 'flanker'
							? (t.stimulus.condition ?? '')
							: t.stimulus.rule) === condition
				)}
				{@const rt = group.flatMap((t) =>
					t.correct && t.rt !== null && t.rt >= 300 ? [t.rt] : []
				)}
				<p>
					{condition}: верных {group.filter((t) => t.correct).length} из {group.length} · {group.length
						? Math.round((100 * group.filter((t) => t.correct).length) / group.length)
						: 0}% · Среднее ВР {rt.length
						? `${Math.round(rt.reduce((a, b) => a + b, 0) / rt.length)} мс`
						: '—'}
				</p>
			{/each}{/if}
		{#if meta?.task === 'numericStroop'}<p>
				В согласованной паре один ответ верен по обоим признакам. В конфликтной паре ответ
				зависит от вопроса.
			</p>{/if}
		{#each parts as part (part)}
			{@const trials = results.filter((t) => t.part === part)}
			{@const validTimes = trials
				.filter((t) => t.correct && t.rt !== null && t.rt >= 300)
				.map((t) => t.rt!)}
			<p>
				Часть {part}: верных {trials.filter((t) => t.correct).length} из {trials.length} · {Math.round(
					(100 * trials.filter((t) => t.correct).length) / trials.length
				)}% · Среднее ВР {validTimes.length
					? `${Math.round(validTimes.reduce((a, b) => a + b, 0) / validTimes.length)} мс`
					: '—'}
			</p>
			<svg
				viewBox="0 0 640 210"
				role="img"
				aria-label={`Время ответа в миллисекундах, часть ${part}`}
				class="w-full"
			>
				<text x="4" y="15" font-size="12">{maximum} мс</text><text
					x="4"
					y="198"
					font-size="12">0</text
				>
				<polyline
					fill="none"
					stroke="#94a3b8"
					stroke-width="1"
					points={trials
						.map(
							(t, i) =>
								`${40 + (i * 580) / Math.max(1, trials.length - 1)},${190 - (170 * (t.rt ?? t.deadline)) / maximum}`
						)
						.join(' ')}
				/>
				{#each trials as trial, i (trial.trial)}<circle
						cx={40 + (i * 580) / Math.max(1, trials.length - 1)}
						cy={190 - (170 * (trial.rt ?? trial.deadline)) / maximum}
						r="4"
						fill={trial.correct ? '#15803d' : '#dc2626'}
						><title
							>{trial.stimulus.text} · {trial.stimulus.rule} · {trial.stimulus
								.condition ?? ''} · {trial.rt ?? trial.deadline} мс · {trial.correct
								? 'Верно'
								: 'Ошибка'}</title
						></circle
					>{/each}
			</svg>
		{/each}
		<details>
			<summary>Разбор ответов</summary>
			<div class="overflow-x-auto">
				<table class="w-full text-left text-sm">
					<thead
						><tr
							><th>№</th><th>Стимул и правило</th><th>Ответ</th><th>Результат</th><th
								>ВР, мс</th
							></tr
						></thead
					><tbody
						>{#each results as trial (trial.trial)}<tr
								><td>{trial.trial}</td><td
									>{trial.stimulus.text} · {trial.stimulus.rule}</td
								><td>{trial.response ?? 'Нет ответа'}</td><td
									>{trial.correct ? 'Верно' : 'Ошибка'}</td
								><td>{trial.rt ?? trial.deadline}</td></tr
							>{/each}</tbody
					>
				</table>
			</div>
		</details>
		{#if meta?.task === 'nback-stream'}<p>
				Материал: {(
					{ figures: 'Фигуры', numbers: 'Числа', emoji: 'Эмодзи' } as Record<
						string,
						string
					>
				)[String(meta.material)] ?? String(meta.material)} · N = {String(meta.n)}
			</p>{/if}
	</div>
{/if}
