<script lang="ts">
	import Button from '$lib/components/ui/Button.svelte';
	import TextInput from '$lib/components/ui/login-form/TextInput.svelte';
	import * as m from '$lib/paraglide/messages.js';

	let {
		category,
		input1 = $bindable(),
		input2 = $bindable(),
		input3 = $bindable(),
		onFinishRecall
	} = $props();
</script>

<h2 class="text-center">{m.wm_recall_title()}</h2>
<div class="flex w-full flex-col gap-2">
	{#if category === 'words'}
		<TextInput
			plain
			name="input1"
			bind:value={input1}
			placeholder={m.wm_recall_ph_original_words()}
		/>

		<TextInput
			plain
			name="input2"
			bind:value={input2}
			placeholder={m.wm_recall_ph_adj_words()}
		/>

		<TextInput
			plain
			name="input3"
			bind:value={input3}
			placeholder={m.wm_recall_ph_adj_noun_words()}
		/>
	{:else}
		<TextInput
			plain
			name="input1"
			bind:value={input1}
			placeholder={m.wm_recall_ph_original_shapes()}
		/>

		<TextInput plain name="input2" bind:value={input2} placeholder={m.wm_recall_ph_shapes()} />

		<TextInput
			plain
			name="input3"
			bind:value={input3}
			placeholder={m.wm_recall_ph_shapes_colors()}
		/>
	{/if}
</div>

<Button color="blue" onclick={onFinishRecall}>{m.wm_show_result()}</Button>
