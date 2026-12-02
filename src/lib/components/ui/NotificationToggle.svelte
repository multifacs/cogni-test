<script lang="ts">
	import { onMount } from 'svelte';
	import { notifStore } from '$lib/stores/notif.js';
	import * as m from '$lib/paraglide/messages.js';

	let permission: NotificationPermission = 'default';
	let enabled = false;

	// Проверим текущее состояние разрешения при загрузке
	onMount(() => {
		if ('Notification' in window) {
			permission = Notification.permission;
			enabled = permission === 'granted';
		}
	});

	async function toggleNotifications() {
		if (!('Notification' in window)) {
			alert(m.notif_unsupported());
			return;
		}

		if (!$notifStore) {
			enabled = true;
			notifStore.set(true);
			return;
		}

		if (permission === 'default') {
			// Запрашиваем разрешение
			const result = await Notification.requestPermission();
			permission = result;
			enabled = result === 'granted';

			if (enabled) {
				new Notification(m.notif_enabled());
				notifStore.set(true);
			}
		} else if (permission === 'granted') {
			// Отключаем (в приложении, но браузер не позволяет запрограммированно отозвать разрешение)
			enabled = false;
			alert(
				m.notif_disabled_session()
			);
			notifStore.set(false);
		} else {
			alert(m.notif_blocked());
		}
	}
</script>

<button onclick={toggleNotifications} aria-label="Toggle notifications" type="button"
	>{enabled ? '🔔' : '🔕'}</button
>

<style>
	button {
		width: 40px;
		height: 40px;
		background-size: contain;
		background-repeat: no-repeat;
		background-position: center;
		border: none;
		cursor: pointer;
		filter: invert(90%);
	}
</style>
