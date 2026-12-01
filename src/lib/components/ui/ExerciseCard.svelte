<script lang="ts">
	import { measuresSpeed } from '$lib/cognitive/speed';
	import * as m from '$lib/paraglide/messages.js';
	const tipId = $props.id();
	let {
		name,
		title,
		path,
		label,
		img,
		skillLabel = '',
		standaloneOnly = false,
		showSpeedBadge = true,
		testSessionCounts = {}
	} = $props();
	const hasSpeedBadge = $derived(showSpeedBadge && measuresSpeed(name));
</script>

<div class="relative w-full">
	<a href={path} class="card">
		<div
			class="line"
			class:speed={hasSpeedBadge}
			class:labeled={skillLabel}
			class:standalone={standaloneOnly}
		>
			{skillLabel}
			{#if standaloneOnly}<span class="sr-only">
					{m.exercise_standalone_only()}</span
				>{/if}
		</div>
		<div
			class="flex h-[80%] flex-col items-center justify-between p-[5%]"
			class:grow={skillLabel}
		>
			<div>
				<h2
					class="text-center"
					style="font-weight: var(--font-weight-bold); --tw-font-weight: var(--font-weight-bold)"
				>
					{title}
				</h2>
				<h3 class="text-center">
					{label}
				</h3>
			</div>

			<img src={img} alt={name} class="img" />
			{#if testSessionCounts[name] && testSessionCounts[name] > 0}
				<h3 class="text-center">
					{m.exercise_completed()}: {testSessionCounts[name]}
				</h3>
			{:else}
				<h3 class="text-center">{m.exercise_not_completed()}</h3>
			{/if}
		</div>
	</a>
	{#if hasSpeedBadge}
		<button
			class="absolute top-1 left-1 rounded-full bg-white px-1.5 py-1 text-xs font-semibold text-blue-900"
			aria-label={m.exercise_reaction_aria()}
			aria-describedby={tipId}
			onfocus={(e) => {
				if (e.currentTarget.matches(':focus-visible'))
					document.getElementById(tipId)?.showPopover();
			}}
			popovertarget={tipId}>{m.exercise_reaction_sr()}</button
		>
		<div
			id={tipId}
			popover="auto"
			class="fixed inset-0 m-auto h-fit w-64 max-w-full rounded-xl bg-slate-900 p-4 text-sm text-white shadow-lg"
		>
			{m.exercise_reaction_tip()}
		</div>
	{/if}
</div>

<style>
	.card {
		overflow: hidden;
		background: rgba(255, 255, 255, 0.72);
		backdrop-filter: blur(12px);
		-webkit-backdrop-filter: blur(12px);
		border-radius: 1rem;
		display: flex;
		flex-direction: column;
		align-items: center;
		width: 100%;
		aspect-ratio: 1;
		justify-content: space-between;
		padding-bottom: 2vw;
		box-shadow:
			0 1px 2px rgba(0, 0, 0, 0.04),
			0 8px 24px rgba(0, 0, 0, 0.08),
			0 24px 64px rgba(30, 60, 114, 0.12);
	}

	@supports not ((backdrop-filter: blur(1px)) or (-webkit-backdrop-filter: blur(1px))) {
		.card {
			background: #ffffff;
		}
	}
	.img {
		width: clamp(2rem, 8vw, 6rem);
		height: clamp(2rem, 8vw, 6rem);
		object-fit: contain;
	}

	.line.labeled {
		display: grid;
		place-items: center;
		box-sizing: border-box;
		height: auto;
		min-height: 2.5rem;
		flex-shrink: 0;
		padding: 0.25rem 0.4rem;
		color: white;
		font-size: clamp(0.7rem, 2.4vw, 0.875rem);
		font-weight: 600;
		line-height: 1.15;
		text-align: center;
		overflow-wrap: anywhere;
	}

	.line {
		background-color: var(--main-accent-color);
		height: clamp(1rem, 3.5vw, 2rem);
		width: 100%;
	}
	.line.speed {
		padding-inline: 2.1rem;
	}
	.line.standalone {
		background-color: #781c3a;
	}
</style>
