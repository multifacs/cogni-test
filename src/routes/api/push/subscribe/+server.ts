// src/routes/api/push/subscribe/+server.js
import { json } from '@sveltejs/kit';
import * as m from '$lib/paraglide/messages.js';
import { webpush } from '$lib/server/webpush.js';
import { PushSubscriptionService } from '$lib/server/pushSubscriptionService.js';
import type { RequestHandler } from './$types';

const subscriptionService = new PushSubscriptionService();

export const POST: RequestHandler = async ({ request, cookies }) => {
	try {
		const subscription = await request.json();
		const userAgent = request.headers.get('user-agent');
		const userId = cookies.get('user_id'); // Get user_id from cookies

		// Save subscription to database
		const subscriptionId = await subscriptionService.saveSubscription(
			subscription,
			userId, // userId
			userAgent
		);

		// Send welcome notification (i18n: title/body локализуются по локали запроса)
		const payload = JSON.stringify({
			title: m.push_welcome_title(),
			body: m.push_welcome_body(),
			data: {
				subscriptionId
			}
		});

		await webpush.sendNotification(subscription, payload);

		return json({ success: true, subscriptionId });
	} catch (error) {
		console.error('Error handling subscription:', error);
		return json({ error: 'Failed to subscribe' }, { status: 500 });
	}
};
