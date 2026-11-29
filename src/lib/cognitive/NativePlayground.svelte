<script lang="ts">
	import { type Component } from 'svelte';
	import { nativePayload, type NativeType } from './native';
	import type { StreamPayload } from './stream';
	let {
		data,
		gameEnd,
		sendResults,
		section = 'exercises',
		onWaitingChange,
		allowLeaveDuringWait
	}: {
		data: { slug: string; [key: string]: unknown };
		gameEnd: () => void;
		sendResults: (p: StreamPayload) => void | Promise<void>;
		section?: string;
		onWaitingChange?: (waiting: boolean) => void;
		allowLeaveDuringWait?: boolean;
	} = $props();
	const type = $derived(
		(data.slug === 'campimetry'
			? section === 'tests'
				? 'campimetry-test'
				: 'campimetry-exercise'
			: data.slug) as NativeType
	);
	// Components expose heterogeneous legacy callback types; adapters preserve their raw snapshots.
	type NativeView = Component<Record<string, unknown>>;
	const loaders: Record<string, () => Promise<{ default: unknown }>> = {
		'campimetry-test': () => import('$lib/tests/campimetry/Playground.svelte'),
		'campimetry-exercise': () => import('$lib/exercises/campimetry/Playground.svelte'),
		'memory-match': () => import('$lib/exercises/memory-match/Playground.svelte'),
		pictures: () => import('$lib/exercises/pictures/Playground.svelte'),
		rhythm: () => import('$lib/exercises/rhythm/Playground.svelte'),
		'dot-position': () => import('$lib/exercises/dot-position/Playground.svelte'),
		'word-morphing': () => import('$lib/exercises/word-morphing/Playground.svelte'),
		'syllable-formation': () => import('$lib/exercises/syllable-formation/Playground.svelte')
	};
	const component = $derived(
		loaders[type]?.().then((module) => ({ default: module.default as NativeView }))
	);
	function save(input: unknown) {
		return sendResults(nativePayload(type, input));
	}
</script>

{#await component then module}{#if module}{@const Game = module.default}<Game
			{data}
			{gameEnd}
			{onWaitingChange}
			{allowLeaveDuringWait}
			sendResults={save}
			revised={type === 'campimetry-test' ? true : undefined}
		/>{/if}{/await}
