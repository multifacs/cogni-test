import type { Handle } from '@sveltejs/kit';

import { seedDefaultUserOnStartup } from '$lib/server/db/seed/default-user';

// src/lib/server/notificationScheduler.ts
import { db } from '$lib/server/db';
import { scheduledPushNotifications, pushSubscriptions } from '$lib/server/db/schema';
import { webpush } from '$lib/server/webpush';
import { eq, and, lte } from 'drizzle-orm';
import { formatDateLog } from '$lib/utils';
import { WebPushError } from 'web-push';
import { paraglideMiddleware } from '$lib/paraglide/server';
import { getTextDirection } from '$lib/paraglide/runtime';

declare global {
	var __notification_worker__: NodeJS.Timeout | null;
}

export async function processScheduledNotifications() {
	try {
		const now = new Date();

		// Get all scheduled notifications that are due
		const dueNotifications = await db
			.select()
			.from(scheduledPushNotifications)
			.where(lte(scheduledPushNotifications.scheduledFor, now));

		if (dueNotifications.length === 0) {
			return {
				success: true,
				message: 'No scheduled notifications due',
				processed: 0,
				sent: 0,
				failed: 0
			};
		}

		console.log(`Processing ${dueNotifications.length} scheduled notifications`);

		// Process each notification
		const results = await Promise.all(
			dueNotifications.map(async (notification) => {
				try {
					// Get the subscription for this notification
					const subscriptions = await db
						.select()
						.from(pushSubscriptions)
						.where(
							and(
								eq(pushSubscriptions.endpoint, notification.endpoint),
								eq(pushSubscriptions.isActive, true)
							)
						)
						.limit(1);

					if (subscriptions.length === 0) {
						console.error('No active subscription found for:', notification.endpoint);
						// Delete the notification to avoid retrying
						await db
							.delete(scheduledPushNotifications)
							.where(eq(scheduledPushNotifications.id, notification.id));

						return {
							success: false,
							notificationId: notification.id,
							error: 'Subscription not found or inactive'
						};
					}

					const subscription = subscriptions[0];

					// Parse the payload
					const payload = JSON.parse(notification.payload);

					// Construct the subscription object for web-push
					const pushSubscription = {
						endpoint: subscription.endpoint,
						keys: {
							p256dh: subscription.p256dh,
							auth: subscription.auth
						}
					};

					// Send the notification
					await webpush.sendNotification(pushSubscription, JSON.stringify(payload));

					// Delete the notification after successful send
					await db
						.delete(scheduledPushNotifications)
						.where(eq(scheduledPushNotifications.id, notification.id));

					console.log(
						`Sent scheduled notification ${notification.id} to ${subscription.endpoint}`
					);

					return {
						success: true,
						notificationId: notification.id,
						endpoint: subscription.endpoint
					};
				} catch (error) {
					console.error('Failed to send scheduled notification:', notification.id, error);

					// Handle expired subscriptions
					const status = (error as { statusCode?: number } | null)?.statusCode;
					if (status === 410 || status === 404) {
						await db
							.update(pushSubscriptions)
							.set({ isActive: false })
							.where(eq(pushSubscriptions.endpoint, notification.endpoint));

						// Delete the notification
						await db
							.delete(scheduledPushNotifications)
							.where(eq(scheduledPushNotifications.id, notification.id));
					}

					return {
						success: false,
						notificationId: notification.id,
						error:
							error instanceof WebPushError && [410, 404].includes(error.statusCode)
					};
				}
			})
		);

		const successful = results.filter((r) => r.success).length;
		const failed = results.filter((r) => !r.success).length;

		return {
			success: true,
			processed: dueNotifications.length,
			sent: successful,
			failed: failed,
			results
		};
	} catch (error) {
		console.error('Error processing scheduled notifications:', error);
		return {
			success: false,
			error: 'Failed to process scheduled notifications'
		};
	}
}

// Store the interval ID for cleanup
let workerInterval: NodeJS.Timeout | null = null;
let isProcessing = false;

// Use globalThis to persist across HMR
const WORKER_KEY = '__notification_worker__';

// Worker function that runs every 3 seconds
function startWorker() {
	// Check if worker already exists globally
	if (globalThis[WORKER_KEY]) {
		console.log('Worker already running globally, restarting...');
		stopWorker();
	}

	// Fix for terminal input issues
	if (process.stdin.isTTY) {
		process.stdin.setRawMode(true);
		process.stdin.resume();
		process.stdin.setEncoding('utf8');

		process.stdin.on('data', (key) => {
			// Handle Ctrl+C
			if (key.toString() === '\u0003') {
				console.log('Ctrl+C pressed, shutting down...');
				if (workerInterval) {
					clearInterval(workerInterval);
				}
				process.exit(0);
			}
		});
	}

	if (workerInterval) {
		console.log('Worker already running');
		return;
	}

	console.log('Starting background worker...');

	workerInterval = setInterval(async () => {
		// Skip if previous execution is still running
		if (isProcessing) {
			console.log('[Worker] Previous run still processing, skipping...');
			return;
		}

		isProcessing = true;

		try {
			console.log(`[Worker] Running at ${formatDateLog(new Date())}`);
			await processScheduledNotifications();
		} catch (error) {
			console.error('[Worker] Error:', error);
		} finally {
			isProcessing = false;
		}
	}, 10000);

	// Store globally
	globalThis[WORKER_KEY] = workerInterval;
}

// Cleanup function
function stopWorker() {
	const interval = globalThis[WORKER_KEY] || workerInterval;

	if (interval) {
		clearInterval(interval);
		workerInterval = null;
		globalThis[WORKER_KEY] = null;
		console.log('Worker stopped');
	}
}

// Handle graceful shutdown
process.on('SIGTERM', () => {
	console.log('SIGTERM received, stopping worker...');
	stopWorker();
});

process.on('SIGINT', () => {
	console.log('SIGINT received, stopping worker...');
	stopWorker();
});

// Start the worker when the server starts
if (process.env.NODE_ENV !== 'test') startWorker();
// Idempotent dev seed: creates default USR user with test results when MODE === 'DEV' (see src/lib/server/db/seed/default-user.ts)
// fail-soft by design: must not block or crash server boot
void seedDefaultUserOnStartup();

// SvelteKit handle hook
// i18n (Paraglide): middleware определяет локаль запроса (url → cookie → baseLocale)
// и подставляет lang/dir в html. Прочая логика хуков не меняется — здесь только проходной resolve.
export const handle: Handle = ({ event, resolve }) =>
	paraglideMiddleware(event.request, ({ request: localizedRequest, locale }) => {
		return resolve(
			{ ...event, request: localizedRequest },
			{
				transformPageChunk: ({ html }) => {
					return html.replaceAll('%lang%', locale).replaceAll('%dir%', getTextDirection(locale));
				}
			}
		);
	});
