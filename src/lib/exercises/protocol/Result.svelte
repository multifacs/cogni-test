<script lang="ts">
	import type { ProtocolTrial } from './types';
	import { hasOvershoot } from './scoring';
	let {
		results,
		exerciseType,
		meta
	}: { results: ProtocolTrial[]; exerciseType: string; meta?: Record<string, unknown> } =
		$props();
	const correct = $derived(results.filter((t) => t.is_correct));
	const times = $derived(
		correct.flatMap((t) =>
			t.response_time_ms !== null &&
			(exerciseType === 'verbal_classification' || t.response_time_ms >= 300)
				? [t.response_time_ms]
				: []
		)
	);
	const mean = $derived(
		times.length ? Math.round(times.reduce((a, b) => a + b, 0) / times.length) : null
	);
	const maximum = $derived(
		Math.max(1000, ...results.map((t) => t.response_time_ms ?? t.response_deadline_ms))
	);
	const solved = $derived(
		results.flatMap((t) => t.rounds ?? []).filter((r) => r.status === 'solved')
	);
	const found = (t: ProtocolTrial) =>
		t.events.filter((e) => e.is_correct && !e.is_duplicate).length;
	const format = (x: number | null) =>
		x === null ? '—' : `${Math.round(x).toLocaleString('ru-RU')} мс`;
</script>

<div class="w-full space-y-4 p-3">
	{#if meta?.end_reason === 'aborted' || meta?.end_reason === 'technical_error'}<p>
			Прохождение не завершено. Доступная история сохранена.
		</p>{/if}
	{#if meta?.score !== undefined}<p>
			Скор: {meta.score === 'null' ? 'Нет зачётного скора' : String(meta.score)}
		</p>{/if}
	{#if exerciseType === 'motor_button'}
		<p class="text-center text-xl">
			{results[0]?.is_false_start
				? 'Фальстарт'
				: results[0]?.is_timeout
					? 'Время вышло'
					: format(results[0]?.response_time_ms ?? null)}
		</p>
	{:else if exerciseType === 'anti_munsterberg'}
		{#each results as trial (trial.trial_index)}
			<details open>
				<summary
					>Поле {trial.trial_index}: найдено {found(trial)} из {trial.stimulus
						.expected_paths?.length ?? 0} · {Math.round(
						trial.response_elapsed_ms / 1000
					)} с</summary
				>
				<ul>
					{#each trial.stimulus.expected_paths ?? [] as path, i (`${trial.trial_index}:${i}`)}<li
							class={trial.events.some(
								(e) => JSON.stringify(e.selected_path) === JSON.stringify(path)
							)
								? 'text-green-700'
								: 'text-red-700'}
						>
							{trial.stimulus.target_word} · вхождение {i + 1}
						</li>{/each}
				</ul>
			</details>
		{/each}
		<p>
			Всего: {results.reduce((n, t) => n + found(t), 0)} из {results.reduce(
				(n, t) => n + (t.stimulus.expected_paths?.length ?? 0),
				0
			)}
		</p>
	{:else if exerciseType === 'sum_matrix'}
		<p>
			Собрано сумм: {solved.length} · Среднее время: {solved.length
				? format(solved.reduce((n, r) => n + r.response_time_ms!, 0) / solved.length)
				: '—'} · Точность: {solved.length
				? Math.round((100 * solved.filter((r) => !hasOvershoot(r)).length) / solved.length)
				: 0}%
		</p>
		{@const max = Math.max(1000, ...solved.map((r) => r.response_time_ms!))}
		<svg viewBox="0 0 640 210" class="w-full" role="img" aria-label="Время подбора сумм"
			><text x="4" y="14" font-size="12">{max} мс</text>{#each solved as round, i (i)}<circle
					cx={35 + (i * 580) / Math.max(1, solved.length - 1)}
					cy={190 - (170 * round.response_time_ms!) / max}
					r="5"
					fill={hasOvershoot(round) ? '#ea580c' : '#15803d'}
					><title>Цель {round.target_sum} · {format(round.response_time_ms)}</title
					></circle
				>{/each}</svg
		>
	{:else}
		{#if exerciseType === 'memory_matrix'}<p>
				Полностью верных {correct.length} из 10 · Максимальный пройденный уровень {Math.max(
					0,
					...correct.map((t) => t.difficulty_level)
				)} · Общее время воспроизведения {format(
					results.reduce((n, t) => n + t.response_elapsed_ms, 0)
				)}
			</p>
		{:else}<p>
				Верных {correct.length} из {results.length} · Точность {results.length
					? Math.round((100 * correct.length) / results.length)
					: 0}% · Среднее время верных ответов {format(mean)}
			</p>{/if}
		{#if exerciseType !== 'verbal_classification'}
			<svg
				viewBox="0 0 640 210"
				class="w-full"
				role="img"
				aria-label="Время ответов в миллисекундах"
				><text x="4" y="14" font-size="12">{maximum} мс</text><text
					x="4"
					y="198"
					font-size="12">0</text
				><polyline
					fill="none"
					stroke="#94a3b8"
					points={results
						.map(
							(t, i) =>
								`${35 + (i * 580) / Math.max(1, results.length - 1)},${190 - (170 * (t.response_time_ms ?? t.response_deadline_ms)) / maximum}`
						)
						.join(' ')}
				/>
				{#each results as trial, i (trial.trial_index)}<circle
						cx={35 + (i * 580) / Math.max(1, results.length - 1)}
						cy={190 -
							(170 * (trial.response_time_ms ?? trial.response_deadline_ms)) /
								maximum}
						r="5"
						fill={trial.is_correct ? '#15803d' : '#dc2626'}
						><title
							>{trial.stimulus.displayed_token ?? `Уровень ${trial.difficulty_level}`} ·
							{format(trial.response_time_ms ?? trial.response_deadline_ms)}</title
						></circle
					>{/each}</svg
			>
			{#if exerciseType.startsWith('color_')}<ul class="flex flex-wrap gap-3">
					{#each results as trial (trial.trial_index)}<li
							class="flex items-center gap-1 text-xs"
						>
							{trial.trial_index}{#if trial.stimulus.reference_srgb}<span
									class="h-5 w-5 border"
									style:background-color={`rgb(${trial.stimulus.reference_srgb.join(' ')})`}
									title="Эталон"
								></span>{/if}<span
								class="h-5 w-5 border"
								style:background-color={`rgb(${trial.stimulus.option_a_srgb?.join(' ')})`}
								title="Вариант A"
							></span><span
								class="h-5 w-5 border"
								style:background-color={`rgb(${trial.stimulus.option_b_srgb?.join(' ')})`}
								title="Вариант B"
							></span>
						</li>{/each}
				</ul>{/if}
		{/if}
		<div class="overflow-x-auto">
			<table class="w-full text-left text-sm">
				<thead
					><tr
						><th>№</th>{#if exerciseType === 'verbal_classification'}<th>Тройка</th><th
								>Ответ</th
							><th>Эталон</th><th>Принятый синоним</th>{/if}<th>Результат</th><th
							>Время</th
						></tr
					></thead
				><tbody>
					{#each results as trial (trial.trial_index)}<tr class="border-t"
							><td>{trial.trial_index}</td
							>{#if exerciseType === 'verbal_classification'}<td
									>{trial.stimulus.displayed_words?.join(' · ')}</td
								><td>{String(trial.response ?? '')}</td><td
									>{String(
										trial.stimulus.reference_answer ??
											trial.stimulus.accepted_answers_snapshot?.[0] ??
											''
									)}</td
								><td
									>{trial.is_correct
										? String(trial.stimulus.normalized_answer ?? trial.response)
										: '—'}</td
								>{/if}<td>{trial.is_correct ? 'Верно' : 'Ошибка'}</td><td
								class={exerciseType === 'verbal_classification' &&
								trial.response_time_ms !== null &&
								trial.response_time_ms < 2000
									? 'text-red-700'
									: ''}
								>{format(trial.response_time_ms ?? trial.response_deadline_ms)}</td
							></tr
						>{/each}
				</tbody>
			</table>
		</div>
	{/if}
</div>
