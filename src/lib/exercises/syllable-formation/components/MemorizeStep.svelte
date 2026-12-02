<script lang="ts">
	import Button from '$lib/components/ui/Button.svelte';
	import { stimulusFeedback } from '$lib/cognitive/interaction-feedback';
	import StepTimer from './StepTimer.svelte';
	import * as m from '$lib/paraglide/messages.js';

	let {
		pairIndex,
		total,
		phrase,
		deadline,
		now,
		limitMs,
		error = null,
		value = '',
		onInput,
		onSubmit
	}: {
		pairIndex: number;
		total: number;
		phrase: string;
		deadline: number;
		now: number;
		limitMs: number;
		error?: string | null;
		value?: string;
		onInput: (value: string) => void;
		onSubmit: () => void;
	} = $props();
</script>

<div class="w-full space-y-4 sm:space-y-5">
	<StepTimer {deadline} {now} {limitMs} />

	<h2 class="text-center text-sm font-medium text-slate-600">
		{m.sf_associations_title()} · {m.x_of_y({ x: pairIndex, y: total })}
	</h2>

	<p
		data-testid="memorize-phrase"
		use:stimulusFeedback={pairIndex}
		class="flex min-h-24 items-center justify-center rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-center text-2xl font-semibold wrap-anywhere text-slate-900 sm:text-3xl"
	>
		{phrase}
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
			for="association-input"
		>
			{m.sf_memorize_label()}
		</label>
		<!-- Ввод фокусируется при смене шага упражнения с ограниченным временем. -->
		<!-- svelte-ignore a11y_autofocus -->
		<input
			id="association-input"
			class="w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-center text-lg text-slate-900 placeholder:text-slate-500 focus-visible:outline-2 focus-visible:outline-blue-600 sm:text-xl"
			type="text"
			autocomplete="off"
			autofocus
			placeholder={m.sf_memorize_placeholder()}
			{value}
			oninput={(e) => onInput(e.currentTarget.value)}
		/>
		{#if error}
			<p role="alert" class="text-center text-sm text-rose-700">{error}</p>
		{/if}
		<Button color="green" type="submit">{m.sf_next()}</Button>
	</form>
</div>
