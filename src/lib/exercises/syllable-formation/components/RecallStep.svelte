<script lang="ts">
	import Button from '$lib/components/ui/Button.svelte';
	import { stimulusFeedback } from '$lib/cognitive/interaction-feedback';
	import StepTimer from './StepTimer.svelte';
	import * as m from '$lib/paraglide/messages.js';

	let {
		index,
		total,
		association,
		deadline,
		now,
		limitMs,
		value = '',
		onInput,
		onSubmit
	}: {
		index: number;
		total: number;
		association: string;
		deadline: number;
		now: number;
		limitMs: number;
		value?: string;
		onInput: (value: string) => void;
		onSubmit: () => void;
	} = $props();
</script>

<div class="w-full space-y-4 sm:space-y-5">
	<StepTimer {deadline} {now} {limitMs} />

	<h2 class="text-center text-sm font-medium text-slate-600">
		{m.sf_recall_title()} · {m.x_of_y({ x: index, y: total })}
	</h2>

	<p
		data-testid="recall-association"
		use:stimulusFeedback={index}
		class="flex min-h-24 items-center justify-center rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-center text-2xl font-semibold wrap-anywhere text-slate-900 sm:text-3xl"
	>
		{association.trim() || m.sf_no_association()}
	</p>

	<form
		class="flex w-full flex-col items-center gap-3 sm:gap-4"
		onsubmit={(e) => {
			e.preventDefault();
			onSubmit();
		}}
	>
		<label
			class="text-center text-sm font-medium text-slate-700 sm:text-base"
			for="recall-input"
		>
			{m.sf_recall_label()}
		</label>
		<!-- Ввод фокусируется при смене шага упражнения с ограниченным временем. -->
		<!-- svelte-ignore a11y_autofocus -->
		<input
			id="recall-input"
			class="w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-center text-lg text-slate-900 placeholder:text-slate-500 focus-visible:outline-2 focus-visible:outline-blue-600 sm:text-xl"
			type="text"
			autocomplete="off"
			autofocus
			placeholder={m.sf_recall_placeholder()}
			{value}
			oninput={(e) => onInput(e.currentTarget.value)}
		/>
		<p class="text-xs text-[var(--main-text-color)] opacity-70 sm:text-sm">
			{m.sf_comparison_hint()}
		</p>
		<Button color="green" type="submit">{m.action_answer()}</Button>
	</form>
</div>
