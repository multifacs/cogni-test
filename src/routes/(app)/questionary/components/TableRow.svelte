<!-- src/routes/questionary/components/TableRow.svelte -->
<script lang="ts">
	import * as msg from '$lib/paraglide/messages.js';
	import type { Snippet } from 'svelte';
	type CustomChoiceRow = { text: string; choice: string };

	let {
		label,
		value = $bindable(),
		type = 'value',
		options = [], // для select
		isBoolean = false, // для checkbox (да/нет)
		min,
		max,
		form,
		span,
		omit,
		children
	}: {
		label: string;
		value?: string | number | boolean | CustomChoiceRow[] | null;
		type?: 'input' | 'value' | 'choice' | 'range' | 'custom-choice' | 'custom';
		options?: { label: string; value: string }[];
		isBoolean?: boolean;
		min?: number;
		max?: number;
		form?: string;
		span?: boolean;
		omit?: boolean;
		children?: Snippet;
	} = $props();

	// Парсинг входной строки в массив объектов
	function parseInputToRows(
		input: string | number | boolean | CustomChoiceRow[] | null | undefined
	): CustomChoiceRow[] {
		if (type !== 'custom-choice') return [];

		if (Array.isArray(input)) {
			if (input.length === 0) return [{ text: '', choice: options[0]?.value ?? '' }];
			return input;
		}

		if (typeof input !== 'string' || !input.trim()) {
			return [{ text: '', choice: options[0]?.value ?? '' }];
		}

		const parts = input
			.split(',')
			.map((p) => p.trim())
			.filter((p) => p);
		const hasChoices = parts.some((part) => part.includes(':'));

		if (hasChoices) {
			return parts.map((part) => {
				const [text, choice] = part.split(':').map((s) => s.trim());
				return { text: text || '', choice: choice || options[0]?.value || '' };
			});
		} else {
			return parts.map((text) => ({
				text: text,
				choice: ''
			}));
		}
	}

	function rowsToString(rows: { text: string; choice: string }[]): string {
		if (type !== 'custom-choice') return '';

		const filledRows = rows.filter((row) => row.text.trim());

		if (filledRows.length === 0) return '';

		const hasAnyChoice = filledRows.some((row) => row.choice);

		if (hasAnyChoice) {
			return filledRows.map((row) => `${row.text}: ${row.choice}`).join(', ');
		} else {
			return filledRows.map((row) => row.text).join(', ');
		}
	}

	// Флаг для предотвращения циклических обновлений
	let isInternalUpdate = $state(false);

	// Инициализация rows из value
	let rows = $state(ensureTrailingEmptyRow(parseInputToRows(value)));

	// Синхронизация с внешним value (только если обновление не изнутри)
	$effect(() => {
		if (type !== 'custom-choice') return;

		if (isInternalUpdate) return;

		const parsed = ensureTrailingEmptyRow(parseInputToRows(value));

		if (JSON.stringify(parsed) !== JSON.stringify(rows)) {
			rows = parsed;
		}
	});

	function ensureTrailingEmptyRow(rows: { text: string; choice: string }[]) {
		if (type !== 'custom-choice') return rows;

		const last = rows[rows.length - 1];

		if (!last || last.text.trim() !== '') {
			return [...rows, { text: '', choice: options[0]?.value ?? '' }];
		}

		return rows;
	}

	function updateText(index: number, newText: string) {
		if (type !== 'custom-choice') return;

		isInternalUpdate = true;
		let newRows = rows.map((row, i) => (i === index ? { ...row, text: newText } : row));

		rows = ensureTrailingEmptyRow(newRows);
		queueMicrotask(() => {
			isInternalUpdate = false;
		});
	}

	function updateChoice(index: number, newChoice: string) {
		if (type !== 'custom-choice') return;

		isInternalUpdate = true;
		let newRows = rows.map((row, i) => (i === index ? { ...row, choice: newChoice } : row));

		rows = ensureTrailingEmptyRow(newRows);
		queueMicrotask(() => {
			isInternalUpdate = false;
		});
	}

	function removeRow(index: number) {
		if (type !== 'custom-choice') return;

		isInternalUpdate = true;
		rows = rows.filter((_, i) => i !== index);

		if (rows.length === 0) {
			rows = [{ text: '', choice: options[0]?.value ?? '' }];
		}
		queueMicrotask(() => {
			isInternalUpdate = false;
		});
	}

	// Обновляем value при изменении rows
	$effect(() => {
		if (type !== 'custom-choice') return;
		const stringValue = rowsToString(rows);

		if (value !== stringValue) {
			isInternalUpdate = true;
			value = stringValue;

			queueMicrotask(() => {
				isInternalUpdate = false;
			});
		}
	});

	const showSelect = $derived(options.length > 0);
</script>

<tr
	class="grid grid-cols-2 items-center border-b border-b-blue-400 p-3 transition-colors last:border-b-0"
	class:gap-2={!span}
	class:max-md:grid-cols-1={!omit}
>
	<td
		class="text-sm whitespace-break-spaces text-black"
		class:col-span-2={span}
		class:font-semibold={span}
	>
		{label}
	</td>

	<td class="flex items-center gap-2 text-sm text-black" class:collapse={span}>
		{#if type === 'input'}
			<input
				type="text"
				bind:value
				class="w-full rounded-sm border px-3 py-2 text-black
				placeholder-blue-400
				transition outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-400"
				class:border-blue-300={value != null}
				class:border-red-500={value == null}
				class:border-2={value == null}
				class:shadow-[0px_0px_5px_2px_rgba(239,_68,_68,_0.5)]={value == null}
				placeholder={msg.qtype_enter()}
				{form}
			/>
		{:else if type === 'value'}
			{value}
		{:else if type === 'choice'}
			{#if isBoolean}
				<select
					bind:value
					class="w-full cursor-pointer rounded-sm border p-2
					text-black transition outline-none open:cursor-pointer open:text-gray-900 focus:border-blue-500 focus:ring-2 focus:ring-blue-400"
					class:border-blue-300={value != null}
					class:border-orange-400={value == null}
					class:border-2={value == null}
					class:shadow-[0px_0px_5px_2px_rgba(249,_115,_22,_0.5)]={value == null}
				>
					<option class="text-gray-700" value={null} disabled selected hidden
						>{msg.qtype_select_variant()}</option
					>
					<option value={false}>{msg.qtype_no()}</option>
					<option value={true}>{msg.qtype_yes()}</option>
				</select>
			{:else}
				<select
					bind:value
					class="w-full cursor-pointer truncate rounded-sm border p-2
					text-black transition outline-none open:cursor-pointer open:text-gray-900 invalid:text-gray-600 focus:border-blue-500 focus:ring-2 focus:ring-blue-400"
					placeholder={msg.qtype_select()}
					class:border-blue-300={value != null}
					class:border-orange-400={value == null}
					class:border-2={value == null}
					class:shadow-[0px_0px_5px_2px_rgba(249,_115,_22,_0.5)]={value == null}
				>
					<option class="text-gray-700" value={null} disabled selected hidden
						>{msg.qtype_select_variant()}</option
					>
					{#each options as opt (opt.label)}
						<option value={opt.value}>{opt.label}</option>
					{/each}
				</select>
			{/if}
		{:else if type === 'range'}
			<div class="flex w-full items-center gap-2">
				<input
					type="number"
					bind:value
					{min}
					{max}
					class="flex-1 rounded-sm border p-2 text-black
					outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-400"
					placeholder={msg.qtype_enter()}
					class:border-blue-300={value != null}
					class:border-orange-400={value == null}
					class:border-2={value == null}
					class:shadow-[0px_0px_5px_2px_rgba(249,_115,_22,_0.5)]={value == null}
				/>
				<span class="text-xs text-blue-500">
					{min} – {max}
				</span>
			</div>
		{:else if type === 'custom-choice'}
			<div class="flex w-full flex-col gap-2">
				{#each rows as row, i (i)}
					<div class="flex items-center gap-2">
						<input
							type="text"
							value={row.text}
							oninput={(e) => updateText(i, e.currentTarget.value)}
							class="rounded-sm border border-blue-300 p-2 text-ellipsis
							text-black outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-400"
							class:flex-1={showSelect}
							class:w-full={!showSelect}
							placeholder={msg.qtype_enter_text()}
						/>

						{#if showSelect}
							<select
								value={row.choice}
								onchange={(e) => updateChoice(i, e.currentTarget.value)}
								class="flex-1 rounded-sm border border-blue-300 p-2 text-ellipsis
									text-black outline-none open:text-gray-800 focus:border-blue-500 focus:ring-1 focus:ring-blue-400"
							>
								<option value="">{msg.qtype_no_choice()}</option>
								{#each options as opt (opt.label)}
									<option value={opt.value}>{opt.label}</option>
								{/each}
							</select>
						{/if}

						{#if row.text.trim() !== ''}
							<button
								type="button"
								onclick={() => removeRow(i)}
								class="cursor-pointer font-bold text-red-500 hover:text-red-600"
							>
								✕
							</button>
						{/if}
					</div>
				{/each}
			</div>
		{:else if type === 'custom'}
			{#if children}
				{@render children()}
			{:else}
				{value}
			{/if}
		{/if}
	</td>
</tr>
