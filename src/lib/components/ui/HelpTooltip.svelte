<script lang="ts">
	let { label, text }: { label: string; text: string } = $props();
	let helpOpen = $state(false);
	let helpHovered = $state(false);
	let helpFocused = $state(false);
	const tooltipId = $props.id();
</script>

<button
	type="button"
	class="grid size-5 shrink-0 place-items-center rounded-full border border-blue-200 bg-blue-50 text-xs leading-none font-bold text-blue-800 hover:bg-blue-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700"
	aria-label={label}
	aria-describedby={tooltipId}
	onclick={() => (helpOpen = !helpOpen)}
	onpointerenter={(event) => (helpHovered = event.pointerType === 'mouse')}
	onpointerleave={() => (helpHovered = false)}
	onfocus={(event) => (helpFocused = event.currentTarget.matches(':focus-visible'))}
	onblur={() => {
		helpOpen = false;
		helpFocused = false;
	}}
	onkeydown={(event) => {
		if (event.key === 'Escape') {
			helpOpen = false;
			helpHovered = false;
			event.currentTarget.blur();
		}
	}}
>
	<span aria-hidden="true">?</span>
</button>
<div
	id={tooltipId}
	role="tooltip"
	class="absolute top-full left-0 z-10 mt-1 box-border w-[min(19rem,75vw)] rounded-[1.75rem] bg-slate-900 px-7 py-4 text-center text-xs leading-relaxed break-words whitespace-normal text-white shadow-lg"
	class:invisible={!helpOpen && !helpHovered && !helpFocused}
>
	{text}
</div>
