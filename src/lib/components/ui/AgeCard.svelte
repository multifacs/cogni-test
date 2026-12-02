<script lang="ts">
	import * as m from '$lib/paraglide/messages.js';
	let { age, realAge } = $props();
	let displayAge = $derived(age === null || age === undefined ? null : Math.round(age));

	let trackerStatus = $derived.by(() => {
		if (displayAge === null || realAge === null || realAge === undefined) {
			return 'unknown';
		}
		if (displayAge < realAge) return 'better';
		if (displayAge === realAge) return 'equal';
		return 'worse';
	});

	let statusText = $derived.by(() => {
		if (trackerStatus === 'unknown') {
			return m.age_take_tests();
		}
		if (trackerStatus === 'better') {
			return m.age_younger();
		}
		if (trackerStatus === 'equal') {
			return m.age_match();
		}
		return m.age_improve();
	});

	let trackerImage = $derived.by(() => {
		switch (trackerStatus) {
			case 'better':
				return '/tracker/tracker_better.svg';
			case 'equal':
				return '/tracker/tracker_equal.svg';
			case 'worse':
				return '/tracker/tracker_worse.svg';
			default:
				return null;
		}
	});
</script>

<div class="card">
	<div>
		<p class="text-center text-base font-medium">{m.age_caption()}</p>
		<p class="text-center text-3xl font-bold">{m.age_years({ age: displayAge ?? '??' })}</p>
	</div>

	<p class="text-center text-sm">{statusText}</p>
	{#if trackerImage}<img class="img" src={trackerImage} alt="Tracker" />{/if}
</div>

<style>
	.card {
		background-color: #fff;
		border-radius: 1rem;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		padding: 2.5rem;
		gap: 1rem;

		/* width: min(90%, 30rem); */
	}

	.img {
		width: 60%;
	}
</style>
