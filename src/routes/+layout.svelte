<script lang="ts">
	import '../app.css';
	import '@fontsource/roboto';
	import localforage from 'localforage';
	import { onMount } from 'svelte';
	import { dev } from '$app/environment';
	import ScrollCue from '$lib/components/ui/ScrollCue.svelte';
	let { children } = $props();

	function checkPushSupport() {
		const diagnostics = {
			serviceWorker: 'serviceWorker' in navigator,
			pushManager: 'PushManager' in window,
			userAgent: navigator.userAgent,
			https: window.location.protocol === 'https:',
			permissions: 'permissions' in navigator
		};

		console.log('Push Support Diagnostics:', diagnostics);
		// sendDebugInfo('Push Diagnostics', diagnostics);

		return diagnostics;
	}

	onMount(async () => {
		if (!('serviceWorker' in navigator)) {
			throw new Error('Service workers not supported');
		}

		if (dev) {
			// DEV: service worker ломает HMR — его кэш (cache-<version>) подсунул
			// устаревшие модули поверх свежих, симптомы: «мёртвые» onclick-и,
			// нативный POST форм вместо use:enhance (гидратация старым JS).
			// Лечим браузер сразу: снимаем регистрации и сносим кэши SW.
			const stale = await navigator.serviceWorker.getRegistrations();
			await Promise.all(stale.map((r) => r.unregister()));
			if (window.caches) {
				const keys = await caches.keys();
				await Promise.all(keys.map((k) => caches.delete(k)));
			}
		} else {
			navigator.serviceWorker.register('/service-worker.js', { type: 'classic' });
		}

		// Run this on page load
		checkPushSupport();

		try {
			await localforage.setItem('TG_GROUP_LINK', 'https://t.me/+Q08ShGg2nSRhYTEy');
		} catch (err) {
			// This code runs if there were any errors.
			console.log(err);
		}
	});
</script>

<!-- 
<div class="fixed top-1 left-1 text-sm text-gray-500">{dev ? "dev" : "prod"}</div> -->

{@render children()}
<ScrollCue side="down" />
<ScrollCue side="up" />
