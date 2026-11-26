<script lang="ts">
	type LegacyView = import('svelte').Component<Record<string, unknown>>;
	import type { StreamTrial } from './stream';
	import { rhythmPenalty, rhythmAlignment } from './native';
	let { results, meta }: { results: StreamTrial[]; meta?: Record<string, unknown> } = $props();
	const type = $derived(String(meta?.task ?? ''));
	const rows = $derived(results.map((t) => t.stimulus.nativeRow as Record<string, unknown>));
	const conceal = $derived(rows.filter((r) => r.stage === 2));
	const maxDelta = $derived(Math.max(1, ...conceal.map((r) => Math.abs(Number(r.delta)))));
	const dotRows = $derived(rows.filter((r) => r.distance !== null));
	const repetitions = $derived.by(() => {
		try {
			return JSON.parse(String(meta?.rhythm_repetitions ?? '[]')) as {
				notes: number[];
				taps: number[];
			}[];
		} catch {
			return [];
		}
	});
	const guided = $derived.by(() => {
		try {
			return JSON.parse(String(meta?.rhythm_guided ?? '[]')) as {
				notes: number[];
				taps: number[];
			}[];
		} catch {
			return [];
		}
	});
	const legacy = $derived(
		type === 'pictures'
			? import('$lib/exercises/pictures/Result.svelte')
			: type === 'rhythm'
				? import('$lib/exercises/rhythm/Result.svelte')
				: null
	);
	const format = (x: unknown) =>
		x === null || x === undefined
			? '—'
			: typeof x === 'number'
				? Math.round(x).toLocaleString('ru-RU')
				: String(x);
</script>

<div class="w-full space-y-4 p-3">
	<p>
		Скор: {meta?.score === 'null' || meta?.score === undefined
			? 'Нет зачётного скора'
			: String(meta.score)}
	</p>
	{#if type === 'pictures' || type === 'rhythm'}
		{#await legacy then module}{#if module}{@const Legacy =
					module.default as unknown as LegacyView}<Legacy
					results={rows}
					{meta}
				/>{/if}{/await}
		{#if type === 'rhythm'}<p>Сложность: {String(meta?.difficulty ?? '—')}</p>
			{#each [{ label: 'С подсказками', values: guided }, { label: 'Без подсказок', values: repetitions }] as group (group.label)}
				{@const alignment = group.values.map((r) => rhythmAlignment(r.notes, r.taps))}
				<p>
					{group.label}: пропусков {alignment.reduce((n, r) => n + r.missing, 0)}, лишних
					нажатий {alignment.reduce((n, r) => n + r.extra, 0)} · {group.values.reduce(
						(n, r) => n + r.taps.length,
						0
					)} нажатий на {group.values.reduce((n, r) => n + r.notes.length, 0)} нот · штраф {Math.round(
						group.values.reduce((n, r) => n + rhythmPenalty(r.notes, r.taps), 0)
					)} мс
				</p>{/each}{/if}
	{:else if type.startsWith('campimetry')}
		<p>Отклонение при исчезновении силуэта</p>
		<svg
			viewBox="0 0 640 240"
			class="w-full"
			role="img"
			aria-label="Дельта второго этапа; пунктиром отмечен ноль"
		>
			<line x1="35" x2="625" y1="110" y2="110" stroke="#475569" stroke-dasharray="6 4" /><text
				x="5"
				y="114"
				font-size="12">0</text
			>
			{#each conceal as row, i (`${row.color}:${i}`)}{@const x =
					55 + (i * 540) / Math.max(1, conceal.length - 1)}<circle
					cx={x}
					cy={110 - (90 * Number(row.delta)) / maxDelta}
					r="5"
					fill="#2563eb"
					><title>{String(row.color)} · {row.delta} · {row.time} мс</title></circle
				><rect
					x={x - 10}
					y="215"
					width="20"
					height="14"
					fill={`var(--camp-${row.color},#94a3b8)`}
				/>{/each}
		</svg>
	{:else if type === 'memory-match'}
		<table class="w-full text-left">
			<thead><tr><th>Поле</th><th>Пары</th><th>Несовпадения</th><th>Время</th></tr></thead
			><tbody
				>{#each rows as row, i (i)}<tr
						><td>{['3 × 4', '4 × 4', '4 × 5'][i]}</td><td
							>{Number(row.cardsCount) / 2}</td
						><td>{format(row.mistakes)}</td><td
							>{format(Number(row.durationMs) / 1000)} с</td
						></tr
					>{/each}</tbody
			>
		</table>
		<p>
			Всего: 24 пары · {rows.reduce((n, r) => n + Number(r.mistakes), 0)} несовпадений · {format(
				rows.reduce((n, r) => n + Number(r.durationMs), 0) / 1000
			)} с
		</p>
	{:else if type === 'dot-position'}
		<p>
			Среднее отклонение: {dotRows.length
				? (dotRows.reduce((n, r) => n + Number(r.distance), 0) / dotRows.length).toFixed(3)
				: '—'} стороны поля · Среднее время клика: {dotRows.length
				? format(
						dotRows.reduce((n, r) => n + Number(r.actualTimeMs ?? r.reactionMs), 0) /
							dotRows.length
					)
				: '—'} мс
		</p>
		<svg
			viewBox="0 0 640 230"
			class="w-full"
			role="img"
			aria-label="Пространственное отклонение по девяти пробам"
			>{#each rows as row, i (i)}{#if row.distance !== null}<circle
						cx={35 + i * 70}
						cy={190 - Math.min(1.42, Number(row.distance)) * 120}
						r="5"
						fill="#2563eb"
						><title>Проба {i + 1}: {Number(row.distance).toFixed(3)}</title></circle
					>{:else}<text x={15 + i * 70} y="212" font-size="10">Нет ответа</text
					>{/if}{/each}</svg
		>
	{:else}
		{@const correct = rows.filter((r) => r.isCorrect === true).length}
		<p>
			{type === 'syllable-formation' ? 'Полностью восстановлено' : 'Верных позиций'}: {correct}
			из {rows.length}
		</p>
		<div class="overflow-x-auto">
			<table class="w-full text-left text-sm">
				<thead
					><tr><th>Исходный вариант</th><th>Ответ</th><th>Результат</th><th>Время</th></tr
					></thead
				><tbody
					>{#each rows as row, i (i)}<tr
							><td>{String(row.phrase ?? row.expectedCombo ?? '')}</td><td
								>{String(row.recalledPhrase ?? row.recalledCombo ?? '')}</td
							><td>{row.isCorrect ? 'Верно' : 'Ошибка'}</td><td
								>{type === 'syllable-formation'
									? `Ассоциация ${format(row.associationMs)} мс · Восстановление ${format(row.reactionTimeMs)} мс`
									: `Задержка ${format((Number(row.recallOpenedAt) - Number(row.createdAtMs)) / 1000)} с`}</td
							></tr
						>{/each}</tbody
				>
			</table>
		</div>
	{/if}
</div>
