<script lang="ts">
	import { page } from '$app/state';
	import { getPageLocale } from '$lib/i18n/page-locale';

	let { children } = $props();
</script>

{#if getPageLocale(page.url) === 'en'}
	<main class="main flex w-full flex-col items-center justify-center-safe">
		<div class="glass-card w-full max-w-2xl p-6 text-center">
			<h1 class="text-2xl font-bold">Work in progress</h1>
		</div>
	</main>
{:else}
	{@render children()}
{/if}
