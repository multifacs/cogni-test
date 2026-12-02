<script lang="ts">
	import Button from '$lib/components/ui/Button.svelte';
	import TextInput from '$lib/components/ui/login-form/TextInput.svelte';
	import * as m from '$lib/paraglide/messages.js';

	import { formatTime } from '../logic';

	let {
		timeOptions,
		selectedTimeOption,
		selectTime,
		customTimeInput = $bindable(),
		handleCustomTimeChange,
		customTimeInSeconds,
		confirmCustomTime
	} = $props();

	const secondsLabel = $derived.by(() => {
		const n = Number(customTimeInSeconds);
		const mod10 = n % 10;
		const mod100 = n % 100;
		if (mod10 === 1 && mod100 !== 11) return m.wm_seconds_one({ n });
		if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14))
			return m.wm_seconds_few({ n });
		return m.wm_seconds_many({ n });
	});
</script>

<h2 class="text-center">{m.wm_select_memorize_time()}</h2>
<div class="grid max-w-lg grid-cols-2 gap-4">
	{#each timeOptions as timeOption (timeOption.name)}
		<Button
			color={selectedTimeOption === timeOption ? 'blue' : 'gray'}
			onclick={() => selectTime(timeOption)}
		>
			{timeOption.name}
		</Button>
	{/each}
</div>

{#if selectedTimeOption.seconds === 0}
	<div class="mt-4 flex flex-col items-center gap-2 rounded-lg p-4">
		<label for="customTime">{m.wm_enter_time_minutes()}</label>
		<div class="flex items-center gap-2">
			<TextInput
				plain
				name="customTime"
				bind:value={customTimeInput}
				type="number"
				min="0.5"
				step="0.5"
				onchange={handleCustomTimeChange}
			/>
			<span>{m.wm_unit_minutes_dot()}</span>
		</div>
		<p class="mt-1 text-sm text-gray-500">
			{secondsLabel} ({formatTime(customTimeInSeconds)})
		</p>
		<Button color="green" onclick={confirmCustomTime}>{m.wm_confirm()}</Button>
	</div>
{/if}
