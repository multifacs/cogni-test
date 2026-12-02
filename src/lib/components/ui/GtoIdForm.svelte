<script lang="ts">
	import { enhance } from '$app/forms';
	import { onDestroy } from 'svelte';
	import { m } from '$lib/paraglide/messages.js';
	import Button from './Button.svelte';

	let {
		currentId = null,
		currentEmail = null,
		savedIds = [],
		hideLabel = false,
		error = undefined,
		onSaved = undefined
	}: {
		currentId?: string | null;
		currentEmail?: string | null;
		savedIds?: string[] | null;
		hideLabel?: boolean;
		error?: string;
		onSaved?: () => void;
	} = $props();

	const inputId = $props.id();
	const options = $derived([
		...new Set([...(savedIds ?? []), ...(currentId ? [currentId] : [])])
	]);

	let saved = $state(false);
	let feedbackTimer: ReturnType<typeof setTimeout>;
	onDestroy(() => clearTimeout(feedbackTimer));
</script>

<form
	method="POST"
	action="?/saveGtoId"
	use:enhance={() => {
		clearTimeout(feedbackTimer);
		saved = false;

		return async ({ result, update }) => {
			await update({ reset: false });
			if (result.type !== 'success') return;

			saved = true;
			clearTimeout(feedbackTimer);
			feedbackTimer = setTimeout(() => (saved = false), 3000);
			onSaved?.();
		};
	}}
	class="flex flex-col gap-3"
>
	<label for={inputId} class={hideLabel ? 'sr-only' : 'text-sm font-medium'}
		>{m.gto_id_label()}</label
	>
	<input
		id={inputId}
		name="gtoId"
		type="text"
		list={options.length ? `${inputId}-options` : undefined}
		value={currentId ?? ''}
		placeholder={m.gto_id_placeholder()}
		required
		class="rounded-lg border border-(--main-accent-color)/20 px-3 py-2 text-sm text-(--main-accent-color) placeholder-gray-400 focus:border-(--main-accent-color) focus:ring-1 focus:ring-(--main-accent-color) focus:outline-hidden"
	/>
	{#if options.length}
		<datalist id={`${inputId}-options`}>
			{#each options as id (id)}
				<option value={id}></option>
			{/each}
		</datalist>
	{/if}
	<label class="flex flex-col gap-3 text-sm font-medium">
		{m.gto_email_label()}
		<input
			name="email"
			type="email"
			autocomplete="email"
			value={currentEmail ?? ''}
			class="rounded-lg border border-(--main-accent-color)/20 px-3 py-2 text-sm font-normal text-(--main-accent-color) placeholder-gray-400 focus:border-(--main-accent-color) focus:ring-1 focus:ring-(--main-accent-color) focus:outline-hidden"
		/>
	</label>
	{#if error}
		<p role="alert" class="text-sm text-(--error-color)">{error}</p>
	{/if}
	<Button color="green" type="submit" class="w-full">
		<span aria-live="polite">{saved ? m.gto_id_saved() : m.action_save()}</span>
	</Button>
</form>
