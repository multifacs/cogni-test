// lib/notifications.ts
import localforage from 'localforage';
import * as m from '$lib/paraglide/messages.js';

export async function scheduleTestReminder(testSlug: string, delayMinutes: number = 10) {
	// Request notification permission
	if (Notification.permission === 'default') {
		await Notification.requestPermission();
	}

	if (Notification.permission !== 'granted') {
		return; // User denied
	}

	// Save to IndexedDB/localForage
	const reminder = {
		id: crypto.randomUUID(),
		testSlug,
		scheduledFor: Date.now() + delayMinutes * 1000,
		createdAt: Date.now()
	};

	await localforage.setItem(`reminder-${reminder.id}`, reminder);

	// Register background sync (for when tab is closed)
	if ('serviceWorker' in navigator) {
		const registration = (await navigator.serviceWorker.ready) as ServiceWorkerRegistration & {
			sync?: { register: (tag: string) => Promise<void> };
		};
		if (registration.sync) {
			await registration.sync.register(`reminder-${reminder.id}`);
		}
	}

	// Also set a simple timer (for when tab is open)
	setTimeout(async () => {
		await showNotification(testSlug);
		await localforage.removeItem(`reminder-${reminder.id}`);
	}, delayMinutes * 1000);
}

async function showNotification(testSlug: string) {
	const registration = await navigator.serviceWorker.ready;

	// i18n: тексты в момент показа — локаль Paraglide уже установлена документом.
	registration.showNotification(m.push_test_time_title(), {
		body: m.push_test_time_body({ test: testSlug }),
		tag: `test-${testSlug}`,
		requireInteraction: true
	});
}
