<script lang="ts">
	import { onMount, type Component, type Snippet } from 'svelte';
	// Registries provide components with heterogeneous props; the caller supplies their props.
	type View = Component<Record<string, unknown>>;
	let {
		loader,
		children
	}: {
		loader: () => Promise<{ default: unknown }> | undefined;
		children: Snippet<[View | null]>;
	} = $props();
	let view = $state<View | null>(null);
	onMount(() => {
		let active = true;
		void loader()
			?.then((module) => {
				if (active) view = module.default as View;
			})
			.catch(() => {});
		return () => {
			active = false;
		};
	});
</script>

{@render children(view)}
